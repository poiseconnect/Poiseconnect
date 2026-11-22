import crypto from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  processShopifyWebhook: vi.fn(),
}));

vi.mock("../../app/lib/affiliate/supabaseClient.js", () => ({
  affiliateAdmin: () => ({}),
}));

vi.mock("../../app/lib/affiliate/processWebhook.js", () => ({
  processShopifyWebhook: (...args) => mocks.processShopifyWebhook(...args),
}));

import { POST } from "../../app/api/affiliate/webhooks/shopify/route.js";

const SECRET = "test-webhook-secret";
const SHOP = "poise-test.myshopify.com";

function sign(rawBody, secret = SECRET) {
  return crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("base64");
}

function buildRequest(rawBody, headerOverrides = {}) {
  const headers = {
    "content-type": "application/json",
    "x-shopify-hmac-sha256": sign(rawBody),
    "x-shopify-webhook-id": "wh-1",
    "x-shopify-event-id": "ev-1",
    "x-shopify-topic": "orders/create",
    "x-shopify-shop-domain": SHOP,
    "x-shopify-api-version": "2026-10",
    ...headerOverrides,
  };
  for (const [key, value] of Object.entries(headerOverrides)) {
    if (value === null) delete headers[key];
  }
  return new Request("https://app.mypoise.de/api/affiliate/webhooks/shopify", {
    method: "POST",
    headers,
    body: rawBody,
  });
}

const VALID_BODY = JSON.stringify({ id: 1001, total_price: "100.00" });

describe("POST /api/affiliate/webhooks/shopify", () => {
  beforeEach(() => {
    mocks.processShopifyWebhook.mockReset();
    mocks.processShopifyWebhook.mockResolvedValue({ result: "processed" });
    process.env.AFFILIATE_SHOPIFY_WEBHOOK_SECRET = SECRET;
    process.env.AFFILIATE_SHOPIFY_SHOP_DOMAINS = SHOP;
    process.env.AFFILIATE_EMAIL_HASH_PEPPER = "test-pepper";
  });

  it("verarbeitet eine gültig signierte Zustellung", async () => {
    const response = await POST(buildRequest(VALID_BODY));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, result: "processed" });
    expect(mocks.processShopifyWebhook).toHaveBeenCalledTimes(1);
    const callArgs = mocks.processShopifyWebhook.mock.calls[0][0];
    expect(callArgs.meta.webhookId).toBe("wh-1");
    expect(callArgs.payload).toEqual({ id: 1001, total_price: "100.00" });
  });

  it("weist ungültige oder fehlende Signaturen mit 401 ab", async () => {
    const tampered = await POST(
      buildRequest(VALID_BODY, {
        "x-shopify-hmac-sha256": sign(VALID_BODY, "wrong-secret"),
      })
    );
    const missing = await POST(
      buildRequest(VALID_BODY, { "x-shopify-hmac-sha256": null })
    );

    expect(tampered.status).toBe(401);
    expect(missing.status).toBe(401);
    expect(mocks.processShopifyWebhook).not.toHaveBeenCalled();
  });

  it("weist unbekannte Shop-Domains mit 401 ab", async () => {
    const response = await POST(
      buildRequest(VALID_BODY, {
        "x-shopify-shop-domain": "fremder-shop.myshopify.com",
      })
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "UNKNOWN_SHOP_DOMAIN" });
    expect(mocks.processShopifyWebhook).not.toHaveBeenCalled();
  });

  it("verlangt Webhook-Id-Header und gültiges JSON", async () => {
    const noId = await POST(
      buildRequest(VALID_BODY, { "x-shopify-webhook-id": null })
    );
    expect(noId.status).toBe(400);

    const invalidJson = "nicht-json";
    const badBody = await POST(buildRequest(invalidJson));
    expect(badBody.status).toBe(400);
    expect(await badBody.json()).toEqual({ error: "INVALID_PAYLOAD" });
    expect(mocks.processShopifyWebhook).not.toHaveBeenCalled();
  });

  it("antwortet bei fehlender Konfiguration mit 503 ohne Details", async () => {
    delete process.env.AFFILIATE_SHOPIFY_WEBHOOK_SECRET;

    const response = await POST(buildRequest(VALID_BODY));

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "WEBHOOK_UNAVAILABLE" });
    expect(mocks.processShopifyWebhook).not.toHaveBeenCalled();
  });

  it("quittiert persistierte Verarbeitungsfehler mit 200 (Retry endet im Dedup)", async () => {
    mocks.processShopifyWebhook.mockResolvedValue({
      result: "error",
      code: "ORDER_LOAD_FAILED",
    });

    const response = await POST(buildRequest(VALID_BODY));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, result: "error" });
  });

  it("liefert 500 bei Infrastrukturfehlern vor der Persistierung", async () => {
    mocks.processShopifyWebhook.mockRejectedValue(new Error("db down"));

    const response = await POST(buildRequest(VALID_BODY));

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "WEBHOOK_UNAVAILABLE" });
  });
});
