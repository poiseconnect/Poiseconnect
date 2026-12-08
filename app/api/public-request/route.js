export const dynamic = "force-dynamic";

import { createClient } from "@supabase/supabase-js";
import { hasHealthDataConsentToken, hashHealthDataConsentToken } from "../../lib/healthDataConsent.js";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) return null;
  return createClient(url, key);
}

export const PUBLIC_REQUEST_BASE_SELECT_FIELDS = [
  "id",
  "status",
  "vorname",
  "nachname",
  "email",
  "telefon",
  "strasse_hausnr",
  "plz_ort",
  "geburtsdatum",
  "beschaeftigungsgrad",
  "coaching_typ",
  "wunschtherapeut",
  "assigned_therapist_id",
  "care_version",
  "admin_therapeuten",
  "structured_time_preference",
  "bevorzugte_zeit",
].join(", ");

export const PUBLIC_REQUEST_HEALTH_DATA_SELECT_FIELDS = [
  "themen",
  "anliegen",
  "leidensdruck",
  "verlauf",
  "diagnose",
  "ziel",
  "check_suizid",
  "terminwunsch_text",
].join(", ");

export const PUBLIC_REQUEST_SELECT_FIELDS = [
  PUBLIC_REQUEST_BASE_SELECT_FIELDS,
  PUBLIC_REQUEST_HEALTH_DATA_SELECT_FIELDS,
].join(", ");

export async function GET(req) {
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    const token = url.searchParams.get("token");

    if (!id) {
      return json({ error: "MISSING_ID" }, 400);
    }
    if (!token) {
      return json({ error: "RECOVERY_REQUIRED" }, 401);
    }

    const supabase = getSupabase();
    if (!supabase) {
      return json({ error: "SUPABASE_NOT_CONFIGURED" }, 500);
    }

    const { data, error } = await supabase
      .from("anfragen")
      .select(PUBLIC_REQUEST_BASE_SELECT_FIELDS)
      .eq("id", id)
      .eq("booking_token", token)
      .single();

    if (error || !data) {
      return json({ error: "REQUEST_NOT_FOUND" }, 404);
    }

    const topicToken = req.headers.get("x-topic-consent");
    const situationToken = req.headers.get("x-situation-consent");
    const readScope = async (consentToken) => {
      if (!hasHealthDataConsentToken(consentToken)) return null;
      const { data: result, error: healthError } = await supabase.rpc(
        "privacy_read_public_health", {
          p_request_id: id,
          p_booking_token: token,
          p_consent_hash: hashHealthDataConsentToken(consentToken),
        }
      );
      if (healthError) throw new Error("HEALTH_DATA_ACCESS_UNAVAILABLE");
      return result;
    };
    const [topics, situation] = await Promise.all([
      readScope(topicToken),
      readScope(situationToken),
    ]).catch(() => {
      throw new Error("HEALTH_DATA_ACCESS_UNAVAILABLE");
    });
    return json({
      request: { ...data, ...(topics || {}), ...(situation || {}) },
      topicConsentRequired: !topics,
      situationConsentRequired: !situation,
      sensitiveDataConsentRequired: !topics || !situation,
    });
  } catch (err) {
    console.error("PUBLIC REQUEST ERROR");
    return json(
      { error: "SERVER_ERROR", detail: "INTERNAL_ERROR" },
      500
    );
  }
}
