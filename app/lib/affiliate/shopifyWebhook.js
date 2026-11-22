import crypto from "node:crypto";
import { hashEmail } from "./emailHash";

// Unterstützte Themen der Zustandsmaschine. Alle übrigen Themen werden
// angenommen (HTTP 200), aber nur als "skipped" protokolliert.
export const SUPPORTED_TOPICS = new Set([
  "orders/create",
  "orders/updated",
  "orders/paid",
  "orders/cancelled",
  "refunds/create",
]);

// Shopify-Compliance-Themen: werden erfasst, Verarbeitung ist ein separater,
// manueller Prozess (Löschkonzept folgt vor Live-Gang).
export const COMPLIANCE_TOPICS = new Set([
  "customers/data_request",
  "customers/redact",
  "shop/redact",
]);

export function verifyShopifyHmac({ rawBody, hmacHeader, secret }) {
  if (!secret) throw new Error("AFFILIATE_WEBHOOK_SECRET_MISSING");
  if (!hmacHeader) return false;

  const digest = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("base64");

  const expected = Buffer.from(digest);
  const received = Buffer.from(String(hmacHeader));
  if (expected.length !== received.length) return false;
  return crypto.timingSafeEqual(expected, received);
}

// Extrahiert und validiert die Webhook-Metadaten aus den Headern.
export function readWebhookMeta(headers) {
  return {
    webhookId: headers.get("x-shopify-webhook-id") || null,
    eventId: headers.get("x-shopify-event-id") || null,
    topic: (headers.get("x-shopify-topic") || "").toLowerCase(),
    shopDomain: (headers.get("x-shopify-shop-domain") || "").toLowerCase(),
    apiVersion: headers.get("x-shopify-api-version") || null,
    triggeredAt: headers.get("x-shopify-triggered-at") || null,
    hmac: headers.get("x-shopify-hmac-sha256") || null,
  };
}

function parseAmount(value) {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) / 100 : null;
}

function redactNoteAttributes(noteAttributes) {
  if (!Array.isArray(noteAttributes)) return [];
  return noteAttributes
    .filter((attr) => attr && typeof attr.name === "string")
    .map((attr) => ({
      name: attr.name,
      value: typeof attr.value === "string" ? attr.value.slice(0, 128) : null,
    }));
}

function redactDiscountCodes(discountCodes) {
  if (!Array.isArray(discountCodes)) return [];
  return discountCodes
    .filter((entry) => entry && typeof entry.code === "string")
    .map((entry) => ({
      code: entry.code,
      amount: entry.amount ?? null,
      type: entry.type ?? null,
    }));
}

function redactRefunds(refunds) {
  if (!Array.isArray(refunds)) return [];
  return refunds
    .filter((refund) => refund && refund.id !== undefined)
    .map((refund) => ({
      id: String(refund.id),
      created_at: refund.created_at ?? null,
      transactions: Array.isArray(refund.transactions)
        ? refund.transactions.map((tx) => ({
            amount: tx?.amount ?? null,
            kind: tx?.kind ?? null,
            status: tx?.status ?? null,
          }))
        : [],
    }));
}

// Whitelist-Redaktion eines Order-/Refund-Payloads: entfernt sämtliche
// Klartext-PII (Namen, Adressen, Telefonnummern, Line Items); E-Mail wird nur
// als HMAC-Hash übernommen. Das Ergebnis ist der einzige Payload, der
// gespeichert werden darf.
export function redactOrderPayload(payload, pepper) {
  if (!payload || typeof payload !== "object") {
    return { kind: "unknown" };
  }

  const email = payload.email || payload.contact_email || payload.customer?.email || null;

  // refunds/create liefert das Refund-Objekt selbst (order_id, transactions).
  if (payload.order_id !== undefined && payload.refund_line_items !== undefined) {
    return {
      kind: "refund",
      refund_id: String(payload.id),
      order_id: String(payload.order_id),
      created_at: payload.created_at ?? null,
      transactions: Array.isArray(payload.transactions)
        ? payload.transactions.map((tx) => ({
            amount: tx?.amount ?? null,
            kind: tx?.kind ?? null,
            status: tx?.status ?? null,
          }))
        : [],
    };
  }

  return {
    kind: "order",
    order_id: payload.id !== undefined ? String(payload.id) : null,
    order_number: payload.order_number ?? payload.name ?? null,
    created_at: payload.created_at ?? null,
    updated_at: payload.updated_at ?? null,
    processed_at: payload.processed_at ?? null,
    cancelled_at: payload.cancelled_at ?? null,
    cancel_reason: payload.cancel_reason ?? null,
    currency: payload.currency ?? null,
    total_price: parseAmount(payload.total_price),
    subtotal_price: parseAmount(payload.subtotal_price),
    total_discounts: parseAmount(payload.total_discounts),
    financial_status: payload.financial_status ?? null,
    source_name: payload.source_name ?? null,
    landing_site: payload.landing_site ?? null,
    landing_site_ref: payload.landing_site_ref ?? null,
    referring_site: payload.referring_site ?? null,
    note_attributes: redactNoteAttributes(payload.note_attributes),
    discount_codes: redactDiscountCodes(payload.discount_codes),
    refunds: redactRefunds(payload.refunds),
    buyer_email_hash: email ? hashEmail(email, pepper) : null,
    customer_id:
      payload.customer?.id !== undefined ? String(payload.customer.id) : null,
    customer_orders_count: payload.customer?.orders_count ?? null,
  };
}
