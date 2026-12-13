import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hashHealthDataConsentToken } from "../../app/lib/healthDataConsent.js";
import {
  AGB_VERSION,
  HEALTH_DATA_RECIPIENT_NOTICE_VERSION,
  PRIVACY_NOTICE_VERSION,
  SITUATION_CONSENT_VERSION,
  SITUATION_CONSENT_SCOPE,
  TOPIC_CONSENT_SCOPE,
  TOPIC_CONSENT_VERSION,
} from "../../app/lib/healthDataConsentShared.js";
import { MATCHING_TOPIC_LABELS } from "../../app/lib/matchingTopics.js";

const mocks = vi.hoisted(() => ({
  consents: [],
  requests: [{ id: "request-1", booking_token: "booking-token" }],
  beforeLink: null,
  evidenceError: false,
  send: vi.fn(),
  ensure: vi.fn(),
}));

vi.mock("resend", () => ({ Resend: class { emails = { send: mocks.send }; } }));
vi.mock("../../app/lib/teamData.js", () => ({
  teamData: [{ id: "coach-1", name: "Testcoach", calendar_mode: "proposal" }],
}));
vi.mock("../../app/lib/messaging/conversations.js", () => ({ ensureOpenConversation: mocks.ensure }));
vi.mock("../../app/lib/loadPublishedCoachingCosts.js", () => ({
  loadPublishedCoachingCosts: async () => ({ html: "<p>Testkosten</p>" }),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from(table) {
      let operation = "select";
      let payload;
      let selected = "";
      const filters = [];

      const matches = (row) =>
        filters.every(([kind, field, value]) => {
          if (kind === "eq") return row[field] === value;
          if (kind === "neq") return row[field] !== value;
          if (kind === "is") return row[field] === value;
          return true;
        });

      const resolve = () => {
        if (table === "anfragen") {
          if (operation === "insert") {
            const created = { id: `draft-${mocks.requests.length + 1}`, ...payload };
            mocks.requests.push(created);
            return { data: { ...created }, error: null };
          }
          const request = mocks.requests.find(matches);
          if (request && operation === "update") Object.assign(request, payload);
          return { data: request ? { ...request } : null, error: null };
        }

        if (table === "team_members") {
          return { data: null, error: null };
        }

        if (table !== "anfrage_health_data_consents") {
          throw new Error(`Unexpected table ${table}`);
        }

        if (operation === "insert") {
          if (mocks.evidenceError && payload.text_version.startsWith(HEALTH_DATA_RECIPIENT_NOTICE_VERSION)) {
            return { data: null, error: { code: "synthetic-error" } };
          }
          const row = {
            id: `consent-${mocks.consents.length + 1}`,
            granted_at: "2026-10-17T10:00:00.000Z",
            revoked_at: null,
            ...payload,
          };
          mocks.consents.push(row);
          return { data: row, error: null };
        }

        if (operation === "update") {
          if (payload.request_id && mocks.beforeLink) {
            const beforeLink = mocks.beforeLink;
            mocks.beforeLink = null;
            beforeLink();
          }
          const rows = mocks.consents.filter(matches);
          rows.forEach((row) => Object.assign(row, payload));
          return { data: rows[0] ? { ...rows[0] } : null, error: null };
        }

        const row = mocks.consents.find(matches);
        if (!row) return { data: null, error: null };
        const fields = selected.split(",").map((field) => field.trim());
        return {
          data: Object.fromEntries(fields.map((field) => [field, row[field]])),
          error: null,
        };
      };

      const chain = {
        select(fields) {
          selected = fields;
          return chain;
        },
        insert(value) {
          operation = "insert";
          payload = value;
          return chain;
        },
        update(value) {
          operation = "update";
          payload = value;
          return chain;
        },
        eq(field, value) {
          filters.push(["eq", field, value]);
          return chain;
        },
        neq(field, value) {
          filters.push(["neq", field, value]);
          return chain;
        },
        is(field, value) {
          filters.push(["is", field, value]);
          return chain;
        },
        maybeSingle: async () => resolve(),
        single: async () => resolve(),
        then: (resolvePromise, rejectPromise) =>
          Promise.resolve(resolve()).then(resolvePromise, rejectPromise),
      };
      return chain;
    },
  }),
}));

import { POST } from "../../app/api/intake-consent/route.js";
import { POST as createDraft } from "../../app/api/create-request-draft/route.js";
import { POST as submit } from "../../app/api/form-submit/route.js";

function request(body) {
  return new Request("https://app.example.invalid/api/intake-consent", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/intake-consent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.consents = [];
    mocks.requests = [{ id: "request-1", booking_token: "booking-token" }];
    mocks.beforeLink = null;
    mocks.evidenceError = false;
    mocks.send.mockResolvedValue({ data: { id: "synthetic-mail" }, error: null });
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://supabase.example.invalid");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "synthetic-key");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  const authorize = (consentToken, overrides = {}) => POST(request({
    action: "authorize-recipient",
    requestId: "request-1",
    booking_token: "booking-token",
    coachId: "coach-1",
    consentToken,
    accepted: true,
    ...overrides,
  }));

  const grantTopic = async () => {
    const response = await POST(request({ action: "grant", scope: TOPIC_CONSENT_SCOPE }));
    expect(response.status).toBe(200);
    return (await response.json()).consentToken;
  };

  it("records a versioned grant without storing or returning client-entered fields", async () => {
    const response = await POST(request({ action: "grant" }));
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result.version).toBe("2026-10-16-v1");
    expect(result.consentToken).toMatch(/^[a-f0-9]{64}$/);
    expect(mocks.consents).toHaveLength(1);
    expect(mocks.consents[0]).toMatchObject({
      request_id: null,
      token_hash: hashHealthDataConsentToken(result.consentToken),
      text_version: result.version,
      granted_at: expect.any(String),
      revoked_at: null,
    });
    expect(JSON.stringify(mocks.consents[0])).not.toContain(result.consentToken);
  });

  it("requires the existing request booking token before recording a grant", async () => {
    const response = await POST(
      request({
        action: "grant",
        requestId: "request-1",
        booking_token: "wrong-token",
      })
    );

    expect(response.status).toBe(404);
    expect(mocks.consents).toHaveLength(0);
  });

  it("records a grant for an existing request and revokes it without deleting its audit row", async () => {
    const grantResponse = await POST(
      request({
        action: "grant",
        requestId: "request-1",
        booking_token: "booking-token",
      })
    );
    const { consentToken } = await grantResponse.json();

    const revokeResponse = await POST(
      request({
        action: "revoke",
        requestId: "request-1",
        booking_token: "booking-token",
        consentToken,
      })
    );

    expect(revokeResponse.status).toBe(200);
    expect(mocks.consents).toHaveLength(1);
    expect(mocks.consents[0].request_id).toBe("request-1");
    expect(mocks.consents[0].revoked_at).toEqual(expect.any(String));
  });

  it("does not revoke an existing request consent without its booking token", async () => {
    const grantResponse = await POST(
      request({
        action: "grant",
        requestId: "request-1",
        booking_token: "booking-token",
      })
    );
    const { consentToken } = await grantResponse.json();

    const revokeResponse = await POST(
      request({ action: "revoke", consentToken })
    );

    expect(revokeResponse.status).toBe(404);
    expect(mocks.consents[0].revoked_at).toBeNull();
  });

  it.each(["topics", "situation", "both"])("links consent before draft creation and finalizes the same request (%s)", async (scope) => {
    const consentToken = scope === "situation"
      ? (await (await POST(request({ action: "grant", scope: SITUATION_CONSENT_SCOPE }))).json()).consentToken
      : await grantTopic();
    const situationToken = scope === "both"
      ? (await (await POST(request({ action: "grant", scope: SITUATION_CONSENT_SCOPE }))).json()).consentToken
      : scope === "situation" ? consentToken : null;
    expect(mocks.consents[0].request_id).toBeNull();
    const draftResponse = await createDraft(request({
      assigned_therapist_id: "coach-1", wunschtherapeut: "Testcoach",
      vorname: "Synthetic", email: "test@example.invalid",
    }));
    expect(draftResponse.status).toBe(200);
    const draft = await draftResponse.json();
    expect(mocks.requests.find(row => row.id === draft.id).status).toBe("draft");
    const authorized = await authorize(consentToken, { requestId: draft.id, booking_token: draft.booking_token });
    expect(authorized.status).toBe(200);
    expect(mocks.consents[0].request_id).toBe(draft.id);
    if (scope === "both") {
      expect((await authorize(situationToken, { requestId: draft.id, booking_token: draft.booking_token })).status).toBe(200);
    }
    const finalBody = {
      anfrageId: draft.id, booking_token: draft.booking_token,
      email: "test@example.invalid", wunschtherapeut: "Testcoach", assigned_therapist_id: "coach-1",
      themen: scope === "situation" ? [] : [Object.keys(MATCHING_TOPIC_LABELS)[0]],
      topicConsentToken: scope === "situation" ? null : consentToken,
      anliegen: situationToken ? "Synthetic situation" : null, situationConsentToken: situationToken,
      agbAccepted: true, agbVersion: AGB_VERSION,
      privacyNoticeAcknowledged: true, privacyNoticeVersion: PRIVACY_NOTICE_VERSION,
    };
    const finalized = await submit(request(finalBody));
    expect(finalized.status).toBe(200);
    expect(await finalized.json()).toEqual({ ok: true, id: draft.id });
    expect(mocks.requests.find(row => row.id === draft.id).status).toBe("neu");
    expect(mocks.ensure).toHaveBeenCalledWith(expect.objectContaining({ anfrageId: draft.id }));
    expect(mocks.send).toHaveBeenCalled();
    const repeated = await Promise.all([submit(request(finalBody)), submit(request(finalBody))]);
    expect(repeated.map(response => response.status)).toEqual([200, 200]);
    expect(mocks.requests.filter(row => row.id === draft.id)).toHaveLength(1);
    expect(mocks.consents[0].request_id).toBe(draft.id);
  });

  it.each([TOPIC_CONSENT_VERSION, SITUATION_CONSENT_VERSION, "2026-10-16-v1"])(
    "accepts an active consent with supported version %s", async (version) => {
      const consentToken = await grantTopic();
      mocks.consents[0].text_version = version;
      expect((await authorize(consentToken)).status).toBe(200);
      expect(mocks.consents[0].request_id).toBe("request-1");
    }
  );

  it.each([null, "", "wrong-token"])("rejects an invalid booking credential %s before linking", async (booking_token) => {
    const consentToken = await grantTopic();
    const response = await authorize(consentToken, { booking_token });
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "REQUEST_NOT_FOUND" });
    expect(mocks.consents[0].request_id).toBeNull();
    expect(mocks.consents).toHaveLength(1);
  });

  it.each([null, "missing-request"])("rejects an invalid request ID %s", async (requestId) => {
    const consentToken = await grantTopic();
    expect((await authorize(consentToken, { requestId })).status).toBe(404);
    expect(mocks.consents[0].request_id).toBeNull();
  });

  it.each([null, "invalid-token", "f".repeat(64)])("rejects an invalid or absent consent token %s", async (consentToken) => {
    expect((await authorize(consentToken)).status).toBe(404);
    expect(mocks.consents).toHaveLength(0);
  });

  it.each([
    { request_id: "another-request" },
    { revoked_at: "2026-12-08T22:00:00.000Z" },
    { text_version: "unsupported-version" },
  ])("rejects foreign, revoked or obsolete consent (%j)", async (override) => {
    const consentToken = await grantTopic();
    Object.assign(mocks.consents[0], override);
    expect((await authorize(consentToken)).status).toBe(404);
    expect(mocks.consents[0]).toMatchObject(override);
    expect(mocks.consents).toHaveLength(1);
  });

  it.each([false, true])("preserves assignment on parallel authorization (already linked: %s)", async (alreadyLinked) => {
    const consentToken = await grantTopic();
    if (alreadyLinked) mocks.consents[0].request_id = "request-1";
    const responses = await Promise.all([authorize(consentToken), authorize(consentToken)]);
    expect(responses.map(response => response.status)).toEqual([200, 200]);
    expect(mocks.consents[0].request_id).toBe("request-1");
  });

  it("allows only one request to claim the same unlinked consent concurrently", async () => {
    const consentToken = await grantTopic();
    mocks.requests.push({ id: "request-2", booking_token: "booking-token-2" });
    const responses = await Promise.all([
      authorize(consentToken),
      authorize(consentToken, { requestId: "request-2", booking_token: "booking-token-2" }),
    ]);
    expect(responses.map(response => response.status).sort()).toEqual([200, 404]);
    const assignedId = mocks.consents[0].request_id;
    expect(["request-1", "request-2"]).toContain(assignedId);
    expect(mocks.consents.slice(1).every(row => row.request_id === assignedId)).toBe(true);
  });

  it.each([
    { revoked_at: "2026-12-08T22:00:00.000Z" },
    { request_id: "another-request" },
  ])("rejects a concurrent revocation or reassignment before the conditional link (%j)", async (override) => {
    const consentToken = await grantTopic();
    mocks.beforeLink = () => Object.assign(mocks.consents[0], override);
    expect((await authorize(consentToken)).status).toBe(404);
    expect(mocks.consents[0]).toMatchObject(override);
    expect(mocks.consents).toHaveLength(1);
  });

  it("does not return success when recipient evidence cannot be saved; retry retains the assignment", async () => {
    const consentToken = await grantTopic();
    mocks.evidenceError = true;
    expect((await authorize(consentToken)).status).toBe(503);
    expect(mocks.consents[0].request_id).toBe("request-1");
    mocks.evidenceError = false;
    expect((await authorize(consentToken)).status).toBe(200);
  });

  it("requires explicit acceptance before linking", async () => {
    const consentToken = await grantTopic();
    expect((await authorize(consentToken, { accepted: false })).status).toBe(400);
    expect(mocks.consents[0].request_id).toBeNull();
  });
});
