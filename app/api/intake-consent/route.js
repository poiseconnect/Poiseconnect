export const dynamic = "force-dynamic";

import { createClient } from "@supabase/supabase-js";
import {
  HEALTH_DATA_CONSENT_VERSION,
  attachHealthDataConsent,
  findActiveHealthDataConsent,
  hashHealthDataConsentToken,
  newHealthDataConsentToken,
  recordServerEvidence,
} from "../../lib/healthDataConsent.js";
import {
  HEALTH_DATA_RECIPIENT_NOTICE_VERSION,
  SITUATION_CONSENT_SCOPE,
  SITUATION_CONSENT_VERSION,
  TOPIC_CONSENT_SCOPE,
  TOPIC_CONSENT_VERSION,
} from "../../lib/healthDataConsentShared.js";

const SCOPE_VERSIONS = {
  [TOPIC_CONSENT_SCOPE]: TOPIC_CONSENT_VERSION,
  [SITUATION_CONSENT_SCOPE]: SITUATION_CONSENT_VERSION,
};

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? createClient(url, key) : null;
}

function resolveVersion(scope) {
  if (scope === undefined || scope === null || scope === "") {
    // Rückwärtskompatibel: ohne Scope gilt die bestehende Legacy-Einwilligung.
    return HEALTH_DATA_CONSENT_VERSION;
  }
  return SCOPE_VERSIONS[scope] || null;
}

async function authorizeRequest(supabase, requestId, bookingToken) {
  if (!requestId || typeof bookingToken !== "string" || !bookingToken.trim()) {
    return false;
  }

  const { data, error } = await supabase
    .from("anfragen")
    .select("id")
    .eq("id", requestId)
    .eq("booking_token", bookingToken)
    .maybeSingle();

  if (error) throw new Error("HEALTH_DATA_CONSENT_REQUEST_LOOKUP_FAILED");
  return Boolean(data);
}

export async function POST(req) {
  try {
    const body = await req.json();
    const supabase = getSupabase();
    if (!supabase) return json({ error: "SUPABASE_NOT_CONFIGURED" }, 500);

    if (body.action === "grant") {
      const version = resolveVersion(body.scope);
      if (!version) return json({ error: "INVALID_SCOPE" }, 400);

      const requestId = body.requestId || null;
      if (
        requestId &&
        !(await authorizeRequest(supabase, requestId, body.booking_token))
      ) {
        return json({ error: "REQUEST_NOT_FOUND" }, 404);
      }

      const token = newHealthDataConsentToken();
      const { data, error } = await supabase
        .from("anfrage_health_data_consents")
        .insert({
          request_id: requestId,
          token_hash: hashHealthDataConsentToken(token),
          text_version: version,
        })
        .select("id")
        .single();

      if (error || !data) {
        console.error("HEALTH_DATA_CONSENT_GRANT_FAILED");
        return json({ error: "CONSENT_UNAVAILABLE" }, 503);
      }

      if (requestId) {
        // Scope-spezifisch: nur frühere Einwilligungen derselben Textversion
        // werden ersetzt; andere Scopes und Nachweise bleiben unberührt.
        const now = new Date().toISOString();
        const { error: revokeError } = await supabase
          .from("anfrage_health_data_consents")
          .update({ revoked_at: now })
          .eq("request_id", requestId)
          .eq("text_version", version)
          .neq("id", data.id)
          .is("revoked_at", null);
        if (revokeError) {
          await supabase
            .from("anfrage_health_data_consents")
            .update({ revoked_at: now })
            .eq("id", data.id)
            .is("revoked_at", null);
          console.error("HEALTH_DATA_CONSENT_SUPERSEDE_FAILED");
          return json({ error: "CONSENT_UNAVAILABLE" }, 503);
        }
      }

      return json({ consentToken: token, version });
    }

    if (body.action === "revoke") {
      const version = resolveVersion(body.scope);
      if (!version) return json({ error: "INVALID_SCOPE" }, 400);

      const consent = await findActiveHealthDataConsent(
        supabase,
        body.consentToken,
        { expectedVersion: version }
      );
      if (!consent) return json({ error: "CONSENT_NOT_FOUND" }, 404);

      if (
        consent.request_id &&
        !(await authorizeRequest(supabase, consent.request_id, body.booking_token))
      ) {
        return json({ error: "REQUEST_NOT_FOUND" }, 404);
      }
      if (body.requestId && body.requestId !== consent.request_id) {
        return json({ error: "CONSENT_NOT_FOUND" }, 404);
      }

      const { error } = await supabase
        .from("anfrage_health_data_consents")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", consent.id)
        .is("revoked_at", null);
      if (error) {
        console.error("HEALTH_DATA_CONSENT_REVOKE_FAILED");
        return json({ error: "CONSENT_UNAVAILABLE" }, 503);
      }

      return json({ ok: true });
    }

    if (body.action === "authorize-recipient") {
      const requestId = body.requestId || null;
      if (body.accepted !== true) return json({ error: "NOT_ACCEPTED" }, 400);
      if (
        !requestId ||
        !(await authorizeRequest(supabase, requestId, body.booking_token))
      ) {
        return json({ error: "REQUEST_NOT_FOUND" }, 404);
      }

      const coachId = String(body.coachId || "").trim();
      if (!coachId || !/^[\w.-]{1,64}$/.test(coachId)) {
        return json({ error: "RECIPIENT_IDENTITY_UNAVAILABLE" }, 400);
      }

      // Die Freigabe setzt eine aktive, der Anfrage zugeordnete Einwilligung
      // voraus (Topics oder Situation), die geteilt werden soll.
      const consent =
        (await findActiveHealthDataConsent(supabase, body.consentToken, {
          requestId,
          allowUnlinked: true,
          expectedVersion: SITUATION_CONSENT_VERSION,
        })) ||
        (await findActiveHealthDataConsent(supabase, body.consentToken, {
          requestId,
          allowUnlinked: true,
          expectedVersion: TOPIC_CONSENT_VERSION,
        })) ||
        (await findActiveHealthDataConsent(supabase, body.consentToken, {
          requestId,
          allowUnlinked: true,
          expectedVersion: HEALTH_DATA_CONSENT_VERSION,
        }));
      if (!consent) return json({ error: "CONSENT_NOT_FOUND" }, 404);

      const linked = await attachHealthDataConsent(supabase, consent, requestId);
      if (
        !linked ||
        !(await findActiveHealthDataConsent(supabase, body.consentToken, {
          requestId,
          expectedVersion: consent.text_version,
        }))
      ) {
        return json({ error: "CONSENT_NOT_FOUND" }, 404);
      }

      await recordServerEvidence(supabase, {
        requestId,
        textVersion: `${HEALTH_DATA_RECIPIENT_NOTICE_VERSION}:coach-${coachId}`,
      });

      return json({ ok: true });
    }

    return json({ error: "INVALID_ACTION" }, 400);
  } catch {
    console.error("HEALTH_DATA_CONSENT_UNAVAILABLE");
    return json({ error: "CONSENT_UNAVAILABLE" }, 503);
  }
}
