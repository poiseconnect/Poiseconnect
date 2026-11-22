// Serverseitige Konfiguration des Affiliate-Moduls.
// Niemals in Client-Komponenten importieren.

const TRUE_VALUES = new Set(["true", "1", "yes"]);

function readBoolean(value, defaultValue) {
  if (value === undefined || value === null || value === "") {
    return defaultValue;
  }
  return TRUE_VALUES.has(String(value).trim().toLowerCase());
}

export function getAffiliateConfig(env = process.env) {
  return {
    supabaseUrl: env.AFFILIATE_SUPABASE_URL || "",
    supabaseServiceRoleKey: env.AFFILIATE_SUPABASE_SERVICE_ROLE_KEY || "",
    shopifyWebhookSecret: env.AFFILIATE_SHOPIFY_WEBHOOK_SECRET || "",
    // Erwartete X-Shopify-Shop-Domain (i. d. R. die *.myshopify.com-Domain,
    // nicht shop.mypoise.de). Kommagetrennt für Dev-/Test-Shop.
    allowedShopDomains: String(env.AFFILIATE_SHOPIFY_SHOP_DOMAINS || "")
      .split(",")
      .map((d) => d.trim().toLowerCase())
      .filter(Boolean),
    emailHashPepper: env.AFFILIATE_EMAIL_HASH_PEPPER || "",
    // Shadow-Modus ist der sichere Default: Ereignisse werden nur erfasst,
    // es entstehen keine bestätigten Provisionen und keine Rabattcodes.
    shadowMode: readBoolean(env.AFFILIATE_SHADOW_MODE, true),
  };
}

export function assertWebhookConfig(config) {
  if (!config.shopifyWebhookSecret) {
    throw new Error("AFFILIATE_WEBHOOK_SECRET_MISSING");
  }
  if (!config.allowedShopDomains.length) {
    throw new Error("AFFILIATE_SHOP_DOMAINS_MISSING");
  }
  if (!config.emailHashPepper) {
    throw new Error("AFFILIATE_EMAIL_PEPPER_MISSING");
  }
}
