import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { hashHealthDataConsentToken } from "../../app/lib/healthDataConsent.js";

const queryConfig = vi.hoisted(() => ({
  selectFields: "",
  topicConsentValid: false,
  situationConsentValid: false,
  eqId: null,
  eqToken: null,
  mockData: null,
  mockError: null,
}));
const CONSENT_TOKEN = "d".repeat(64);
const TOPIC_TOKEN = "e".repeat(64);

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    rpc: vi.fn(async (name, args) => {
      expect(name).toBe("privacy_read_public_health");
      expect(args).toEqual({ p_request_id: "anfrage-123",
        p_booking_token: "token-uuid-123",
        p_consent_hash: expect.any(String) });
      if (args.p_consent_hash === hashHealthDataConsentToken(TOPIC_TOKEN)) {
        return { data: queryConfig.topicConsentValid
          ? { themen: queryConfig.mockData.themen } : null, error: null };
      }
      if (args.p_consent_hash === hashHealthDataConsentToken(CONSENT_TOKEN)) {
        return { data: queryConfig.situationConsentValid
          ? { anliegen: queryConfig.mockData.anliegen } : null, error: null };
      }
      return { data: null, error: null };
    }),
    from: vi.fn((table) => {
      if (table === "anfrage_health_data_consents") {
        const filters = [];
        const chain = {
          select: vi.fn(() => chain),
          eq: vi.fn((col, val) => {
            filters.push([col, val]);
            return chain;
          }),
          is: vi.fn((col, val) => {
            filters.push([col, val]);
            return chain;
          }),
          maybeSingle: vi.fn(async () => {
            const matches = filters.every(([field, value]) => {
              if (field === "token_hash") {
                return value === hashHealthDataConsentToken(CONSENT_TOKEN);
              }
              if (field === "revoked_at") return value === null;
              return false;
            });
            return {
              data: queryConfig.consentValid && matches
                ? {
                    id: "consent-id",
                    request_id: "anfrage-123",
                    text_version: "2026-10-16-v1",
                    granted_at: "2026-10-16T10:00:00.000Z",
                    revoked_at: null,
                  }
                : null,
              error: null,
            };
          }),
        };
        return chain;
      }
      if (table !== "anfragen") throw new Error(`Unexpected table ${table}`);
      return {
        select: vi.fn((fields) => {
          queryConfig.selectFields = fields;
          const chain = {
            eq: vi.fn((col, val) => {
              if (col === "id") queryConfig.eqId = val;
              if (col === "booking_token") queryConfig.eqToken = val;
              return chain;
            }),
            single: vi.fn(async () => {
              if (queryConfig.mockError) {
                return { data: null, error: queryConfig.mockError };
              }
              if (!queryConfig.mockData) {
                return { data: null, error: { code: "PGRST116" } };
              }
              if (queryConfig.eqId && queryConfig.mockData.id !== queryConfig.eqId) {
                return { data: null, error: { code: "PGRST116" } };
              }
              if (
                queryConfig.eqToken &&
                queryConfig.mockData.booking_token !== queryConfig.eqToken
              ) {
                return { data: null, error: { code: "PGRST116" } };
              }
              const selectedFields = queryConfig.selectFields
                .split(",")
                .map((field) => field.trim());
              return {
                data: Object.fromEntries(
                  selectedFields.map((field) => [
                    field,
                    queryConfig.mockData[field],
                  ])
                ),
                error: null,
              };
            }),
          };
          return chain;
        }),
      };
    }),
  }),
}));

import {
  GET,
  PUBLIC_REQUEST_BASE_SELECT_FIELDS,
  PUBLIC_REQUEST_SELECT_FIELDS,
} from "../../app/api/public-request/route.js";

function getRequestUrl(id, token, topicToken = null, situationToken = null) {
  let url = `https://app.example.invalid/api/public-request`;
  const params = [];
  if (id) params.push(`id=${encodeURIComponent(id)}`);
  if (token) params.push(`token=${encodeURIComponent(token)}`);
  if (params.length) url += `?${params.join("&")}`;
  return new Request(url, {
    method: "GET",
    headers: {
      ...(topicToken ? { "x-topic-consent": topicToken } : {}),
      ...(situationToken ? { "x-situation-consent": situationToken } : {}),
    },
  });
}

describe("public request route security fix", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";
    queryConfig.selectFields = "";
    queryConfig.topicConsentValid = false;
    queryConfig.situationConsentValid = false;
    queryConfig.eqId = null;
    queryConfig.eqToken = null;
    queryConfig.mockError = null;
    queryConfig.mockData = {
      id: "anfrage-123",
      booking_token: "token-uuid-123",
      vorname: "Maria",
      nachname: "Muster",
      email: "maria@example.invalid",
      telefon: "0664123456",
      strasse_hausnr: "Hauptstraße 1",
      plz_ort: "1010 Wien",
      geburtsdatum: "1990-01-01",
      beschaeftigungsgrad: "berufstaetig",
      themen: ["stress"],
      anliegen: "Mehr Ruhe finden",
      leidensdruck: "mittel",
      verlauf: "seit 3 Monaten",
      diagnose: "Nein",
      ziel: "Gelassenheit",
      coaching_typ: "einzel",
      wunschtherapeut: "Anna Coach",
      assigned_therapist_id: "coach-uuid-1",
      admin_therapeuten: ["coach-uuid-1"],
      structured_time_preference: ["abend"],
      bevorzugte_zeit: "2026-10-01T10:00:00.000Z",
    };
  });

  it("returns personal situation fields only with a matching situation consent", async () => {
    queryConfig.situationConsentValid = true;
    const res = await GET(
      getRequestUrl("anfrage-123", "token-uuid-123", null, CONSENT_TOKEN)
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.request).toMatchObject({
      id: "anfrage-123",
      vorname: "Maria",
      email: "maria@example.invalid",
    });
    expect(json.request.booking_token).toBeUndefined();
    expect(queryConfig.selectFields).toBe(PUBLIC_REQUEST_BASE_SELECT_FIELDS);
    expect(json.request.anliegen).toBe("Mehr Ruhe finden");
    expect(json.request.themen).toBeUndefined();
    expect(json.situationConsentRequired).toBe(false);
    expect(json.topicConsentRequired).toBe(true);
    expect(queryConfig.selectFields).not.toContain("*");
    expect(queryConfig.selectFields).not.toContain("booking_token");
    expect(queryConfig.eqId).toBe("anfrage-123");
    expect(queryConfig.eqToken).toBe("token-uuid-123");
  });

  it("returns selected topics without disclosing personal situation fields", async () => {
    queryConfig.topicConsentValid = true;
    const res = await GET(
      getRequestUrl("anfrage-123", "token-uuid-123", TOPIC_TOKEN)
    );
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.request.themen).toEqual(["stress"]);
    expect(json.request.anliegen).toBeUndefined();
    expect(json.topicConsentRequired).toBe(false);
    expect(json.situationConsentRequired).toBe(true);
  });

  it("does not disclose existing health data until the user grants again", async () => {
    const res = await GET(getRequestUrl("anfrage-123", "token-uuid-123"));

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.sensitiveDataConsentRequired).toBe(true);
    expect(json.request.anliegen).toBeUndefined();
    expect(json.request.themen).toBeUndefined();
    expect(queryConfig.selectFields).toBe(PUBLIC_REQUEST_BASE_SELECT_FIELDS);
  });

  it("returns 404 when an invalid or mismatched token is supplied", async () => {
    const res = await GET(getRequestUrl("anfrage-123", "wrong-token-999"));

    expect(res.status).toBe(404);
    const json = await res.json();
    expect(json.error).toBe("REQUEST_NOT_FOUND");
    expect(json.request).toBeUndefined();
  });

  it("requires recovery for legacy requests without querying or disclosing request data", async () => {
    const res = await GET(getRequestUrl("anfrage-123"));

    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json).toEqual({ error: "RECOVERY_REQUIRED" });
    expect(queryConfig.selectFields).toBe("");
    expect(queryConfig.eqId).toBeNull();
    expect(queryConfig.eqToken).toBeNull();
  });

  it("excludes health data from the default public request selection", () => {
    const fields = PUBLIC_REQUEST_BASE_SELECT_FIELDS.split(", ").map((f) => f.trim());

    expect(fields).toContain("status");
    expect(fields).toContain("care_version");
    expect(fields).not.toContain("match_state");
    expect(fields).not.toContain("created_at");
    expect(fields).not.toContain("meeting_link_override");
    expect(fields).not.toContain("honorar_klient");
    expect(fields).not.toContain("invoice_with_vat");
    expect(fields).not.toContain("check_suizid");
    expect(fields).not.toContain("anliegen");
    expect(fields).not.toContain("themen");
    expect(fields).not.toContain("reminder_24h_sent");
    expect(fields).not.toContain("reminder_2h_sent");
  });

  it("passes token in page-client when present in searchParams", () => {
    const clientCode = readFileSync("app/page-client.jsx", "utf8");

    expect(clientCode).toContain("tokenFromUrl");
    expect(clientCode).toContain("&token=");
    expect(clientCode).toContain("public-request?id=");
    expect(clientCode).toContain("x-topic-consent");
    expect(clientCode).toContain("x-situation-consent");
  });

  it("includes token parameter in link generators admin-forward and forward-request", () => {
    const adminForwardCode = readFileSync("app/api/admin-forward/route.js", "utf8");
    const forwardRequestCode = readFileSync("app/api/forward-request/route.js", "utf8");

    expect(adminForwardCode).toContain("booking_token");
    expect(adminForwardCode).toContain("&token=");
    expect(forwardRequestCode).toContain("booking_token");
    expect(forwardRequestCode).toContain("&token=");
  });
});
