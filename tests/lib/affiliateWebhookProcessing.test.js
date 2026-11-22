import { describe, expect, it } from "vitest";
import { processShopifyWebhook } from "../../app/lib/affiliate/processWebhook.js";
import { hashEmail } from "../../app/lib/affiliate/emailHash.js";

const PEPPER = "test-pepper";
const CONFIG = { emailHashPepper: PEPPER, shadowMode: true };

function createFakeRepo({ links = [] } = {}) {
  const state = {
    events: [],
    orders: [],
    attributions: [],
    links,
  };

  return {
    state,
    async insertWebhookEvent(event) {
      if (state.events.some((e) => e.webhook_id === event.webhook_id)) {
        return { duplicate: true };
      }
      const row = { id: `event-${state.events.length + 1}`, ...event };
      state.events.push(row);
      return { id: row.id };
    },
    async markEventStatus(id, status, errorCode = null) {
      const event = state.events.find((e) => e.id === id);
      if (!event) throw new Error("WEBHOOK_EVENT_STATUS_FAILED");
      event.status = status;
      event.error_code = errorCode;
    },
    async getOrderByShopifyId(shopifyOrderId) {
      return (
        state.orders.find((o) => o.shopify_order_id === shopifyOrderId) || null
      );
    },
    async insertOrder(row) {
      if (
        state.orders.some((o) => o.shopify_order_id === row.shopify_order_id)
      ) {
        return { conflict: true };
      }
      const created = { id: `order-${state.orders.length + 1}`, ...row };
      state.orders.push(created);
      return { row: created };
    },
    async updateOrder(id, updates) {
      const order = state.orders.find((o) => o.id === id);
      if (!order) throw new Error("ORDER_UPDATE_FAILED");
      Object.assign(order, updates);
    },
    async findActiveLinksByCodes(codes) {
      return state.links.filter((link) => codes.includes(link.code));
    },
    async getAttributionByOrderId(shopifyOrderId) {
      return (
        state.attributions.find(
          (a) => a.shopify_order_id === shopifyOrderId
        ) || null
      );
    },
    async insertAttribution(row) {
      if (
        state.attributions.some(
          (a) => a.shopify_order_id === row.shopify_order_id
        )
      ) {
        return { duplicate: true };
      }
      state.attributions.push(row);
      return { duplicate: false };
    },
  };
}

function meta(overrides = {}) {
  return {
    webhookId: overrides.webhookId || "wh-1",
    eventId: "ev-1",
    topic: overrides.topic || "orders/create",
    shopDomain: "poise-test.myshopify.com",
    apiVersion: "2026-10",
    triggeredAt: "2026-11-22T10:00:00Z",
    ...overrides,
  };
}

function orderPayload(overrides = {}) {
  return {
    id: 1001,
    order_number: 42,
    created_at: "2026-11-22T09:59:00Z",
    updated_at: "2026-11-22T10:00:00Z",
    currency: "EUR",
    total_price: "100.00",
    financial_status: "pending",
    email: "kundin@example.invalid",
    note_attributes: [],
    discount_codes: [],
    ...overrides,
  };
}

const partnerLink = {
  id: "link-1",
  code: "coach-anna",
  program: "affiliate",
  partner_id: "partner-1",
  referral_customer_id: null,
  active: true,
  referral_customer_email_hash: null,
};

describe("processShopifyWebhook", () => {
  it("dedupliziert wiederholte Zustellungen über webhook_id", async () => {
    const repo = createFakeRepo();
    const payload = orderPayload();

    const first = await processShopifyWebhook({
      repo,
      config: CONFIG,
      meta: meta(),
      payload,
    });
    const second = await processShopifyWebhook({
      repo,
      config: CONFIG,
      meta: meta(),
      payload,
    });

    expect(first.result).toBe("processed");
    expect(second.result).toBe("duplicate");
    expect(repo.state.events).toHaveLength(1);
    expect(repo.state.orders).toHaveLength(1);
  });

  it("speichert nicht unterstützte Themen nur als skipped", async () => {
    const repo = createFakeRepo();
    const result = await processShopifyWebhook({
      repo,
      config: CONFIG,
      meta: meta({ topic: "products/update" }),
      payload: { id: 1 },
    });

    expect(result).toEqual({ result: "skipped", code: "UNSUPPORTED_TOPIC" });
    expect(repo.state.events[0].status).toBe("skipped");
    expect(repo.state.orders).toHaveLength(0);
  });

  it("redigiert das gespeicherte Payload (kein Klartext-PII)", async () => {
    const repo = createFakeRepo();
    await processShopifyWebhook({
      repo,
      config: CONFIG,
      meta: meta(),
      payload: orderPayload({
        customer: { id: 7, email: "kundin@example.invalid", first_name: "K" },
        billing_address: { address1: "Teststraße 1" },
        line_items: [{ title: "Produkt" }],
      }),
    });

    const stored = JSON.stringify(repo.state.events[0].payload);
    expect(stored).not.toContain("kundin@example.invalid");
    expect(stored).not.toContain("Teststraße");
    expect(stored).not.toContain("first_name");
    expect(repo.state.events[0].payload.buyer_email_hash).toBe(
      hashEmail("kundin@example.invalid", PEPPER)
    );
  });

  it("erzeugt aus einem poise_ref-Cart-Attribut einen Attributionskandidaten", async () => {
    const repo = createFakeRepo({ links: [partnerLink] });
    const result = await processShopifyWebhook({
      repo,
      config: CONFIG,
      meta: meta(),
      payload: orderPayload({
        note_attributes: [{ name: "poise_ref", value: "Coach-Anna" }],
      }),
    });

    expect(result.attribution).toEqual({
      status: "candidate",
      source: "cart_attribute",
    });
    expect(repo.state.attributions[0]).toMatchObject({
      shopify_order_id: "1001",
      link_id: "link-1",
      program: "affiliate",
      status: "candidate",
    });
  });

  it("hat Cart-Attribut-Vorrang vor Rabattcode und fällt sonst auf den Code zurück", async () => {
    const otherLink = { ...partnerLink, id: "link-2", code: "promo-max" };
    const repo = createFakeRepo({ links: [partnerLink, otherLink] });

    await processShopifyWebhook({
      repo,
      config: CONFIG,
      meta: meta(),
      payload: orderPayload({
        note_attributes: [{ name: "poise_ref", value: "coach-anna" }],
        discount_codes: [{ code: "PROMO-MAX", amount: "10.00", type: "percentage" }],
      }),
    });
    expect(repo.state.attributions[0].link_id).toBe("link-1");
    expect(repo.state.attributions[0].attribution_source).toBe("cart_attribute");

    const repo2 = createFakeRepo({ links: [otherLink] });
    await processShopifyWebhook({
      repo: repo2,
      config: CONFIG,
      meta: meta(),
      payload: orderPayload({
        discount_codes: [{ code: "PROMO-MAX", amount: "10.00", type: "percentage" }],
      }),
    });
    expect(repo2.state.attributions[0].link_id).toBe("link-2");
    expect(repo2.state.attributions[0].attribution_source).toBe("discount_code");
  });

  it("lehnt Eigenempfehlungen über den E-Mail-Hash ab", async () => {
    const selfHash = hashEmail("kundin@example.invalid", PEPPER);
    const referralLink = {
      id: "link-3",
      code: "freunde-1234",
      program: "referral",
      partner_id: null,
      referral_customer_id: "customer-1",
      active: true,
      referral_customer_email_hash: selfHash,
    };
    const repo = createFakeRepo({ links: [referralLink] });

    const result = await processShopifyWebhook({
      repo,
      config: CONFIG,
      meta: meta(),
      payload: orderPayload({
        note_attributes: [{ name: "poise_ref", value: "freunde-1234" }],
      }),
    });

    expect(result.attribution.status).toBe("rejected");
    expect(repo.state.attributions[0]).toMatchObject({
      status: "rejected",
      rejection_reason: "SELF_REFERRAL",
    });
  });

  it("verarbeitet verspätete und wiederholte Ereignisse ohne Statusregress", async () => {
    const repo = createFakeRepo();

    await processShopifyWebhook({
      repo,
      config: CONFIG,
      meta: meta({ webhookId: "wh-paid", topic: "orders/paid" }),
      payload: orderPayload({
        financial_status: "paid",
        updated_at: "2026-11-22T12:00:00Z",
      }),
    });
    // Älteres orders/updated trifft danach ein (out-of-order).
    await processShopifyWebhook({
      repo,
      config: CONFIG,
      meta: meta({ webhookId: "wh-old-update", topic: "orders/updated" }),
      payload: orderPayload({
        financial_status: "pending",
        updated_at: "2026-11-22T10:30:00Z",
      }),
    });

    const order = repo.state.orders[0];
    expect(order.financial_status).toBe("paid");
    expect(order.paid_at).toBe("2026-11-22T12:00:00Z");
    expect(order.last_shopify_updated_at).toBe("2026-11-22T12:00:00Z");
  });

  it("legt für einen Refund vor dem Order-Ereignis eine Minimalzeile an und dedupliziert Refund-IDs", async () => {
    const repo = createFakeRepo();
    const refundPayload = {
      id: 555,
      order_id: 1001,
      created_at: "2026-11-23T08:00:00Z",
      refund_line_items: [],
      transactions: [{ amount: "25.00", kind: "refund", status: "success" }],
    };

    const first = await processShopifyWebhook({
      repo,
      config: CONFIG,
      meta: meta({ webhookId: "wh-refund-1", topic: "refunds/create" }),
      payload: refundPayload,
    });
    const retry = await processShopifyWebhook({
      repo,
      config: CONFIG,
      meta: meta({ webhookId: "wh-refund-2", topic: "refunds/create" }),
      payload: refundPayload,
    });

    expect(first.result).toBe("processed");
    expect(retry.result).toBe("processed");
    const order = repo.state.orders[0];
    expect(order.shopify_order_id).toBe("1001");
    expect(order.refunded_amount).toBe(25);
    expect(order.refund_ids).toEqual(["555"]);
  });

  it("bleibt im Shadow-Modus: nur Kandidaten, keine Bestätigungen", async () => {
    const repo = createFakeRepo({ links: [partnerLink] });
    await processShopifyWebhook({
      repo,
      config: { ...CONFIG, shadowMode: false },
      meta: meta({ topic: "orders/paid" }),
      payload: orderPayload({
        financial_status: "paid",
        note_attributes: [{ name: "poise_ref", value: "coach-anna" }],
      }),
    });

    // Auch mit shadowMode=false erzeugt Phase 1 ausschließlich Kandidaten.
    expect(
      repo.state.attributions.every((a) =>
        ["candidate", "rejected"].includes(a.status)
      )
    ).toBe(true);
  });

  it("markiert Verarbeitungsfehler sicher am Ereignis", async () => {
    const repo = createFakeRepo();
    repo.getOrderByShopifyId = async () => {
      throw new Error("ORDER_LOAD_FAILED");
    };

    const result = await processShopifyWebhook({
      repo,
      config: CONFIG,
      meta: meta(),
      payload: orderPayload(),
    });

    expect(result).toEqual({ result: "error", code: "ORDER_LOAD_FAILED" });
    expect(repo.state.events[0].status).toBe("error");
    expect(repo.state.events[0].error_code).toBe("ORDER_LOAD_FAILED");
  });

  it("verbirgt unbekannte Fehlertexte hinter einem generischen Code", async () => {
    const repo = createFakeRepo();
    repo.getOrderByShopifyId = async () => {
      throw new Error("connect ECONNREFUSED 10.0.0.1:5432");
    };

    const result = await processShopifyWebhook({
      repo,
      config: CONFIG,
      meta: meta(),
      payload: orderPayload(),
    });

    expect(result.code).toBe("AFFILIATE_PROCESSING_FAILED");
    expect(repo.state.events[0].error_code).toBe(
      "AFFILIATE_PROCESSING_FAILED"
    );
  });
});
