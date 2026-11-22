// Reine, reihenfolgeunabhängige Zustandslogik für shopify_orders-Zeilen.
// Webhooks können mehrfach, verspätet und unsortiert eintreffen; der Zustand
// wird deshalb monoton zusammengeführt statt blind überschrieben.

function toTime(value) {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function isNewer(incomingUpdatedAt, storedUpdatedAt) {
  const incoming = toTime(incomingUpdatedAt);
  const stored = toTime(storedUpdatedAt);
  if (incoming === null) return false;
  if (stored === null) return true;
  return incoming > stored;
}

export function orderRowFromRedactedOrder(redacted, meta) {
  return {
    shopify_order_id: redacted.order_id,
    shop_domain: meta.shopDomain,
    order_number:
      redacted.order_number !== null ? String(redacted.order_number) : null,
    currency: redacted.currency,
    total_amount: redacted.total_price,
    financial_status: redacted.financial_status,
    cancelled_at: redacted.cancelled_at,
    paid_at: null,
    buyer_email_hash: redacted.buyer_email_hash,
    ref_code: extractRefCode(redacted.note_attributes),
    discount_codes: redacted.discount_codes.map((entry) => entry.code),
    refund_ids: [],
    refunded_amount: 0,
    last_shopify_updated_at: redacted.updated_at ?? redacted.created_at ?? null,
  };
}

export const REF_ATTRIBUTE_NAMES = ["poise_ref", "ref"];

export function extractRefCode(noteAttributes) {
  if (!Array.isArray(noteAttributes)) return null;
  for (const name of REF_ATTRIBUTE_NAMES) {
    const match = noteAttributes.find(
      (attr) =>
        String(attr?.name || "").toLowerCase() === name &&
        typeof attr?.value === "string" &&
        attr.value.trim()
    );
    if (match) return match.value.trim().toLowerCase();
  }
  return null;
}

// Führt ein Order-Ereignis in eine bestehende Zeile ein. Gibt die
// aktualisierten Felder zurück; `null` bedeutet: nichts zu ändern.
export function mergeOrderEvent(existing, incomingRow, topic) {
  if (!existing) {
    const created = { ...incomingRow };
    if (topic === "orders/paid") {
      created.paid_at = incomingRow.last_shopify_updated_at;
      created.financial_status = incomingRow.financial_status || "paid";
    }
    return created;
  }

  const updates = {};
  const newer = isNewer(
    incomingRow.last_shopify_updated_at,
    existing.last_shopify_updated_at
  );

  // Statusfelder nur aus neueren Ereignissen übernehmen (kein Regress durch
  // verspätete Duplikate älterer Zustände).
  if (newer) {
    updates.last_shopify_updated_at = incomingRow.last_shopify_updated_at;
    if (incomingRow.financial_status) {
      updates.financial_status = incomingRow.financial_status;
    }
    if (incomingRow.total_amount !== null) {
      updates.total_amount = incomingRow.total_amount;
    }
  }

  // Additive Fakten gelten unabhängig von der Reihenfolge.
  if (topic === "orders/paid" && !existing.paid_at) {
    updates.paid_at = incomingRow.last_shopify_updated_at;
    if (!newer && !existing.financial_status) {
      updates.financial_status = incomingRow.financial_status || "paid";
    }
  }
  if (incomingRow.cancelled_at && !existing.cancelled_at) {
    updates.cancelled_at = incomingRow.cancelled_at;
  }
  if (!existing.buyer_email_hash && incomingRow.buyer_email_hash) {
    updates.buyer_email_hash = incomingRow.buyer_email_hash;
  }
  if (!existing.ref_code && incomingRow.ref_code) {
    updates.ref_code = incomingRow.ref_code;
  }
  if (
    Array.isArray(incomingRow.discount_codes) &&
    incomingRow.discount_codes.length
  ) {
    const mergedCodes = Array.from(
      new Set([...(existing.discount_codes || []), ...incomingRow.discount_codes])
    );
    if (mergedCodes.length !== (existing.discount_codes || []).length) {
      updates.discount_codes = mergedCodes;
    }
  }

  return Object.keys(updates).length ? updates : null;
}

// Wendet ein Refund-Ereignis idempotent an (Dedup über refund_id).
export function mergeRefundEvent(existing, redactedRefund) {
  const refundId = String(redactedRefund.refund_id);
  const knownIds = Array.isArray(existing?.refund_ids)
    ? existing.refund_ids.map(String)
    : [];
  if (knownIds.includes(refundId)) return null;

  const refundAmount = redactedRefund.transactions.reduce((sum, tx) => {
    const amount = Number(tx?.amount);
    return Number.isFinite(amount) ? sum + amount : sum;
  }, 0);

  return {
    refund_ids: [...knownIds, refundId],
    refunded_amount:
      Math.round(((existing?.refunded_amount || 0) + refundAmount) * 100) / 100,
  };
}
