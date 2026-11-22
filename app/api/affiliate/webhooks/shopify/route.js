export const dynamic = "force-dynamic";

import { json } from "../../../_lib/server";
import {
  assertWebhookConfig,
  getAffiliateConfig,
} from "../../../../lib/affiliate/config";
import {
  readWebhookMeta,
  verifyShopifyHmac,
} from "../../../../lib/affiliate/shopifyWebhook";
import { affiliateAdmin } from "../../../../lib/affiliate/supabaseClient";
import { createAffiliateRepo } from "../../../../lib/affiliate/repo";
import { processShopifyWebhook } from "../../../../lib/affiliate/processWebhook";

// Shopify-Webhook-Eingang (Shadow-Modus): verifiziert HMAC über den Raw Body,
// prüft die Shop-Domain, dedupliziert über X-Shopify-Webhook-Id und speichert
// ausschließlich redigierte Payloads. Löst keine Provisionen, Rabattcodes
// oder Shopify-Schreibzugriffe aus.
export async function POST(request) {
  let config;
  try {
    config = getAffiliateConfig();
    assertWebhookConfig(config);
  } catch {
    // Fehlkonfiguration niemals im Detail nach außen geben.
    return json({ error: "WEBHOOK_UNAVAILABLE" }, 503);
  }

  const rawBody = await request.text();
  const meta = readWebhookMeta(request.headers);

  let verified = false;
  try {
    verified = verifyShopifyHmac({
      rawBody,
      hmacHeader: meta.hmac,
      secret: config.shopifyWebhookSecret,
    });
  } catch {
    return json({ error: "WEBHOOK_UNAVAILABLE" }, 503);
  }
  if (!verified) {
    return json({ error: "INVALID_WEBHOOK_SIGNATURE" }, 401);
  }

  if (!config.allowedShopDomains.includes(meta.shopDomain)) {
    return json({ error: "UNKNOWN_SHOP_DOMAIN" }, 401);
  }
  if (!meta.webhookId || !meta.topic) {
    return json({ error: "WEBHOOK_HEADERS_MISSING" }, 400);
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return json({ error: "INVALID_PAYLOAD" }, 400);
  }

  try {
    const result = await processShopifyWebhook({
      repo: createAffiliateRepo(affiliateAdmin()),
      config,
      meta,
      payload,
    });

    // Auch Verarbeitungsfehler quittieren wir mit 200: Das Ereignis ist
    // persistiert und wird nachverarbeitet; ein Shopify-Retry würde nur im
    // Dedup enden. Nur Infrastrukturfehler (z. B. DB nicht erreichbar beim
    // Persistieren) führen in den Catch-Zweig und damit zu einem Retry.
    return json({ ok: true, result: result.result });
  } catch {
    return json({ error: "WEBHOOK_UNAVAILABLE" }, 500);
  }
}
