// Dünne Datenzugriffsschicht auf das Affiliate-Supabase-Projekt.
// Wird in Tests durch ein In-Memory-Fake ersetzt; enthält keine Fachlogik.

export function createAffiliateRepo(supabase) {
  return {
    // Idempotenzanker: schlägt bei doppelter webhook_id mit Unique-Konflikt
    // fehl (Code 23505) → Aufrufer behandelt das als Duplikat.
    async insertWebhookEvent(event) {
      const { data, error } = await supabase
        .from("shopify_webhook_events")
        .insert(event)
        .select("id")
        .single();
      if (error) {
        if (error.code === "23505") return { duplicate: true };
        throw new Error(`WEBHOOK_EVENT_INSERT_FAILED:${error.code || ""}`);
      }
      return { id: data.id };
    },

    async markEventStatus(id, status, errorCode = null) {
      const { error } = await supabase
        .from("shopify_webhook_events")
        .update({
          status,
          error_code: errorCode,
          processed_at: new Date().toISOString(),
        })
        .eq("id", id);
      if (error) throw new Error("WEBHOOK_EVENT_STATUS_FAILED");
    },

    async getOrderByShopifyId(shopifyOrderId) {
      const { data, error } = await supabase
        .from("shopify_orders")
        .select("*")
        .eq("shopify_order_id", shopifyOrderId)
        .maybeSingle();
      if (error) throw new Error("ORDER_LOAD_FAILED");
      return data || null;
    },

    async insertOrder(row) {
      const { data, error } = await supabase
        .from("shopify_orders")
        .insert(row)
        .select("*")
        .single();
      if (error) {
        if (error.code === "23505") return { conflict: true };
        throw new Error("ORDER_INSERT_FAILED");
      }
      return { row: data };
    },

    async updateOrder(id, updates) {
      const { error } = await supabase
        .from("shopify_orders")
        .update(updates)
        .eq("id", id);
      if (error) throw new Error("ORDER_UPDATE_FAILED");
    },

    async findActiveLinksByCodes(codes) {
      if (!codes.length) return [];
      const { data, error } = await supabase
        .from("referral_links")
        .select(
          "id, code, program, partner_id, referral_customer_id, active," +
            " referral_customers ( email_hash )"
        )
        .in("code", codes);
      if (error) throw new Error("LINK_LOOKUP_FAILED");
      return (data || []).map((link) => ({
        id: link.id,
        code: link.code,
        program: link.program,
        partner_id: link.partner_id,
        referral_customer_id: link.referral_customer_id,
        active: link.active,
        referral_customer_email_hash:
          link.referral_customers?.email_hash || null,
      }));
    },

    async getAttributionByOrderId(shopifyOrderId) {
      const { data, error } = await supabase
        .from("order_attributions")
        .select("id, status")
        .eq("shopify_order_id", shopifyOrderId)
        .maybeSingle();
      if (error) throw new Error("ATTRIBUTION_LOAD_FAILED");
      return data || null;
    },

    async insertAttribution(row) {
      const { error } = await supabase.from("order_attributions").insert(row);
      if (error && error.code !== "23505") {
        throw new Error("ATTRIBUTION_INSERT_FAILED");
      }
      return { duplicate: error?.code === "23505" };
    },
  };
}
