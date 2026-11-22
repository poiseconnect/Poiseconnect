import {
  COMPLIANCE_TOPICS,
  SUPPORTED_TOPICS,
  redactOrderPayload,
} from "./shopifyWebhook";
import {
  mergeOrderEvent,
  mergeRefundEvent,
  orderRowFromRedactedOrder,
} from "./orderState";
import { collectLookupCodes, resolveAttribution } from "./attribution";

// Nur bekannte, statische Fehlerklassen werden gespeichert (kein Durchreichen
// beliebiger Fehlertexte in die Datenbank).
const KNOWN_ERROR_PREFIXES = [
  "WEBHOOK_EVENT_",
  "ORDER_",
  "LINK_",
  "ATTRIBUTION_",
  "AFFILIATE_",
];

function safeErrorCode(err) {
  const message = String(err?.message || "");
  const known = KNOWN_ERROR_PREFIXES.some((prefix) =>
    message.startsWith(prefix)
  );
  return known ? message.slice(0, 80) : "AFFILIATE_PROCESSING_FAILED";
}

async function upsertOrderFromEvent(repo, redacted, meta, topic) {
  if (!redacted.order_id) throw new Error("ORDER_ID_MISSING");

  const existing = await repo.getOrderByShopifyId(redacted.order_id);
  const incomingRow = orderRowFromRedactedOrder(redacted, meta);

  if (!existing) {
    const created = mergeOrderEvent(null, incomingRow, topic);
    const inserted = await repo.insertOrder(created);
    if (!inserted.conflict) return inserted.row;
    // Paralleler Insert (Race zweier Zustellungen): nachladen und mergen.
    const raced = await repo.getOrderByShopifyId(redacted.order_id);
    if (!raced) throw new Error("ORDER_LOAD_FAILED");
    const updates = mergeOrderEvent(raced, incomingRow, topic);
    if (updates) await repo.updateOrder(raced.id, updates);
    return { ...raced, ...(updates || {}) };
  }

  const updates = mergeOrderEvent(existing, incomingRow, topic);
  if (updates) await repo.updateOrder(existing.id, updates);
  return { ...existing, ...(updates || {}) };
}

async function applyRefundEvent(repo, redacted, meta) {
  if (!redacted.order_id) throw new Error("ORDER_ID_MISSING");

  let order = await repo.getOrderByShopifyId(redacted.order_id);
  if (!order) {
    // Refund traf vor dem Order-Ereignis ein: minimale Zeile anlegen, damit
    // der Refund nicht verloren geht.
    const inserted = await repo.insertOrder({
      shopify_order_id: redacted.order_id,
      shop_domain: meta.shopDomain,
      discount_codes: [],
      refund_ids: [],
      refunded_amount: 0,
    });
    order = inserted.conflict
      ? await repo.getOrderByShopifyId(redacted.order_id)
      : inserted.row;
    if (!order) throw new Error("ORDER_LOAD_FAILED");
  }

  const updates = mergeRefundEvent(order, redacted);
  if (updates) await repo.updateOrder(order.id, updates);
  return { ...order, ...(updates || {}) };
}

async function ensureAttributionCandidate(repo, orderRow) {
  if (!orderRow?.shopify_order_id) return null;

  const existing = await repo.getAttributionByOrderId(orderRow.shopify_order_id);
  if (existing) return null;

  const codes = collectLookupCodes(orderRow);
  if (!codes.length) return null;

  const links = await repo.findActiveLinksByCodes(codes);
  const linksByCode = new Map(links.map((link) => [link.code, link]));
  const attribution = resolveAttribution({ orderRow, linksByCode });
  if (!attribution) return null;

  await repo.insertAttribution({
    shopify_order_id: orderRow.shopify_order_id,
    order_row_id: orderRow.id,
    link_id: attribution.linkId,
    program: attribution.program,
    attribution_source: attribution.source,
    status: attribution.status,
    rejection_reason: attribution.rejectionReason,
    occurred_at: orderRow.last_shopify_updated_at || null,
  });
  return attribution;
}

// Verarbeitet ein verifiziertes Shopify-Webhook-Ereignis.
//
// SHADOW-MODUS (Phase 1, fest verdrahtet): Es werden ausschließlich
// Ereignisse, Bestellzustände und Attributions-KANDIDATEN gespeichert.
// Es entstehen niemals Provisionsbuchungen, Rabattcodes, Auszahlungen oder
// Shopify-Schreibzugriffe – unabhängig vom Wert von AFFILIATE_SHADOW_MODE.
export async function processShopifyWebhook({ repo, config, meta, payload }) {
  const redacted = redactOrderPayload(payload, config.emailHashPepper);

  const inserted = await repo.insertWebhookEvent({
    webhook_id: meta.webhookId,
    event_id: meta.eventId,
    topic: meta.topic,
    shop_domain: meta.shopDomain,
    api_version: meta.apiVersion,
    triggered_at: meta.triggeredAt,
    payload: redacted,
  });
  if (inserted.duplicate) return { result: "duplicate" };

  if (!SUPPORTED_TOPICS.has(meta.topic)) {
    const code = COMPLIANCE_TOPICS.has(meta.topic)
      ? "COMPLIANCE_RECORDED"
      : "UNSUPPORTED_TOPIC";
    await repo.markEventStatus(inserted.id, "skipped", code);
    return { result: "skipped", code };
  }

  try {
    let orderRow;
    if (meta.topic === "refunds/create") {
      orderRow = await applyRefundEvent(repo, redacted, meta);
    } else {
      orderRow = await upsertOrderFromEvent(repo, redacted, meta, meta.topic);
    }

    const attribution = await ensureAttributionCandidate(repo, orderRow);

    await repo.markEventStatus(inserted.id, "processed");
    return {
      result: "processed",
      attribution: attribution
        ? { status: attribution.status, source: attribution.source }
        : null,
    };
  } catch (err) {
    const code = safeErrorCode(err);
    try {
      await repo.markEventStatus(inserted.id, "error", code);
    } catch {
      // Ereignis bleibt mit status 'received' für spätere Nachverarbeitung.
    }
    return { result: "error", code };
  }
}
