#!/usr/bin/env node
// Shopify-Webhook-Subscriptions für das Affiliate-System.
//
// Standard: READ-ONLY – listet bestehende Subscriptions der Custom App.
// Erst mit dem expliziten Flag --apply werden fehlende Subscriptions
// angelegt (erfordert vorherige menschliche Freigabe).
//
// Aufruf:
//   node scripts/affiliate-shopify-webhooks.mjs            # nur auflisten
//   node scripts/affiliate-shopify-webhooks.mjs --apply    # fehlende anlegen
//
// Benötigte Umgebungsvariablen (niemals in Chat/Repo/Logs):
//   AFFILIATE_SHOPIFY_ADMIN_TOKEN       Admin-API-Token der Custom App
//   AFFILIATE_SHOPIFY_MYSHOPIFY_DOMAIN  z. B. poise-shop.myshopify.com
//   AFFILIATE_WEBHOOK_CALLBACK_URL      z. B. https://app.mypoise.de/api/affiliate/webhooks/shopify
//   AFFILIATE_SHOPIFY_API_VERSION       optional, Default unten
//
// Hinweis: API-erstellte Subscriptions werden mit dem API-Secret-Key der
// App signiert (AFFILIATE_SHOPIFY_WEBHOOK_SECRET). Webhooks aus dem
// Shopify-Admin-UI verwenden ein ANDERES Signing-Secret und passen nicht
// zur HMAC-Prüfung der Route.

const API_VERSION = process.env.AFFILIATE_SHOPIFY_API_VERSION || "2026-10";

const REQUIRED_TOPICS = [
  "ORDERS_CREATE",
  "ORDERS_UPDATED",
  "ORDERS_PAID",
  "ORDERS_CANCELLED",
  "REFUNDS_CREATE",
];

const token = process.env.AFFILIATE_SHOPIFY_ADMIN_TOKEN;
const shopDomain = process.env.AFFILIATE_SHOPIFY_MYSHOPIFY_DOMAIN;
const callbackUrl = process.env.AFFILIATE_WEBHOOK_CALLBACK_URL;
const apply = process.argv.includes("--apply");

if (!token || !shopDomain) {
  console.error(
    "FEHLT: AFFILIATE_SHOPIFY_ADMIN_TOKEN und/oder AFFILIATE_SHOPIFY_MYSHOPIFY_DOMAIN"
  );
  process.exit(1);
}
if (apply && !callbackUrl) {
  console.error("FEHLT: AFFILIATE_WEBHOOK_CALLBACK_URL (für --apply nötig)");
  process.exit(1);
}
if (apply && !/^https:\/\//.test(callbackUrl)) {
  console.error("AFFILIATE_WEBHOOK_CALLBACK_URL muss https sein");
  process.exit(1);
}

async function graphql(query, variables = {}) {
  const response = await fetch(
    `https://${shopDomain}/admin/api/${API_VERSION}/graphql.json`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": token,
      },
      body: JSON.stringify({ query, variables }),
    }
  );
  if (!response.ok) {
    throw new Error(`HTTP_${response.status}`);
  }
  const body = await response.json();
  if (body.errors?.length) {
    throw new Error(`GRAPHQL_ERROR: ${body.errors[0]?.message || "unbekannt"}`);
  }
  return body.data;
}

const LIST_QUERY = `
  query {
    webhookSubscriptions(first: 50) {
      nodes {
        id
        topic
        endpoint {
          __typename
          ... on WebhookHttpEndpoint { callbackUrl }
        }
      }
    }
  }
`;

const CREATE_MUTATION = `
  mutation Create($topic: WebhookSubscriptionTopic!, $sub: WebhookSubscriptionInput!) {
    webhookSubscriptionCreate(topic: $topic, webhookSubscription: $sub) {
      webhookSubscription { id topic }
      userErrors { field message }
    }
  }
`;

const data = await graphql(LIST_QUERY);
const existing = data.webhookSubscriptions.nodes;

console.log(`Bestehende Subscriptions der App (${shopDomain}):`);
for (const sub of existing) {
  const url =
    sub.endpoint?.__typename === "WebhookHttpEndpoint"
      ? sub.endpoint.callbackUrl
      : sub.endpoint?.__typename;
  console.log(`  ${sub.topic} -> ${url}`);
}
if (!existing.length) console.log("  (keine)");

const missing = REQUIRED_TOPICS.filter(
  (topic) => !existing.some((sub) => sub.topic === topic)
);
console.log(`\nFehlende Affiliate-Themen: ${missing.join(", ") || "keine"}`);

if (!apply) {
  console.log(
    "\nREAD-ONLY-Modus. Zum Anlegen nach Freigabe: --apply anhängen."
  );
  process.exit(0);
}

for (const topic of missing) {
  const result = await graphql(CREATE_MUTATION, {
    topic,
    sub: { callbackUrl, format: "JSON" },
  });
  const errors = result.webhookSubscriptionCreate.userErrors;
  if (errors?.length) {
    console.error(`FEHLER ${topic}: ${errors[0].message}`);
    process.exitCode = 1;
  } else {
    console.log(`ANGELEGT: ${topic} -> ${callbackUrl}`);
  }
}
