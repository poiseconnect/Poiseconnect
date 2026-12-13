import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useSearchParams } from "next/navigation";
import PageClient from "../../app/page-client.jsx";
import {
  AGB_VERSION,
  HEALTH_DATA_RECIPIENT_NOTICE_VERSION,
  PRIVACY_NOTICE_VERSION,
  SITUATION_CONSENT_SCOPE,
  SITUATION_CONSENT_TEXT,
  SITUATION_CONSENT_VERSION,
  TOPIC_CONSENT_SCOPE,
  TOPIC_CONSENT_TEXT,
  TOPIC_CONSENT_VERSION,
} from "../../app/lib/healthDataConsentShared.js";

vi.mock("next/navigation", () => ({
  useSearchParams: vi.fn(),
}));

vi.mock("next/image", () => ({
  default: ({ priority, ...props }) => React.createElement("img", props),
}));

describe("intake welcome screen", () => {
  beforeEach(() => {
    vi.stubGlobal("React", React);
    vi.mocked(useSearchParams).mockReturnValue(new URLSearchParams());
    vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("renders the existing Poise logo above the complete welcome copy", () => {
    const markup = renderToStaticMarkup(React.createElement(PageClient));

    expect(markup).toContain('src="/IMG_7599.png"');
    expect(markup).toContain('alt="Poise Logo"');
    expect(markup.indexOf('alt="Poise Logo"')).toBeLessThan(markup.indexOf("Willkommen bei Poise"));
    expect(markup).toContain("Schön, dass du da bist.");
    expect(markup).toContain("Manchmal ist es gar nicht so einfach, den ersten Schritt zu machen.");
    expect(markup).toContain("aktuellen Situation, deinen Wünschen und deinen Bedürfnissen.");
    expect(markup).toContain("Es gibt keine richtigen oder falschen Antworten.");
    expect(markup).toContain("Dauer: ungefähr 5–10 Minuten");
    expect(markup).toContain("Fragebogen starten");
    expect(markup).toContain("Im nächsten Schritt erklären wir dir, wie wir deine Angaben vertraulich");
    expect(markup).toContain("Schritt 1 von 14");
    expect(markup).not.toMatch(/<input|<textarea|<select/);
    expect(markup).not.toContain(TOPIC_CONSENT_TEXT);
    expect(markup).not.toContain(SITUATION_CONSENT_TEXT);
    expect(markup).not.toContain("Anfrage senden");
  });

  it.each(["5", "8", "10", "11", "admin"])(
    "keeps the welcome and consent gates ahead of resume=%s",
    (resume) => {
      vi.mocked(useSearchParams).mockReturnValue(new URLSearchParams({ resume }));
      const markup = renderToStaticMarkup(React.createElement(PageClient));

      expect(markup).toContain("Willkommen bei Poise");
      expect(markup).not.toMatch(/<input|<textarea|<select/);
      expect(markup).not.toContain("Zusammenfassung");
    }
  );

  it("advances only the welcome state and offers a return from consent", () => {
    const source = readFileSync("app/page-client.jsx", "utf8");
    const welcomeIndex = source.indexOf("{!welcomeCompleted ? (");
    const consentIndex = source.indexOf("{!consentGateComplete ? (");
    const welcome = source.slice(welcomeIndex, consentIndex);

    expect(welcomeIndex).toBeGreaterThan(-1);
    expect(welcomeIndex).toBeLessThan(consentIndex);
    expect(welcome).toContain("onClick={() => setWelcomeCompleted(true)}");
    expect(welcome).not.toMatch(/fetch\(|setStep\(|setHealthDataConsent/);
    expect(source).toContain("onClick={() => setWelcomeCompleted(false)}");
    expect(source).toContain("[welcomeCompleted, setWelcomeCompleted] = useState(false)");
  });

  it("offsets visible progress without renumbering persisted or resumed questionnaire steps", () => {
    const source = readFileSync("app/page-client.jsx", "utf8");

    expect(source).toContain("!welcomeCompleted ? 0 : !consentGateComplete ? 1 : step + 2");
    expect(source).toContain("<StepIndicator step={displayStep} total={totalSteps} />");
    expect(source).toContain("aria-valuenow={displayStep + 1}");
    expect(source).toContain("draft_current_step: step");
    expect(source).toContain("setStep(coachSelectionStep)");
    expect(source).toContain("setStep(targetStep)");
    expect(source).toContain("{step === 11 && (");
    expect(source).not.toMatch(/localStorage|sessionStorage/);
  });
});

describe("health-data consent form gate", () => {
  it("keeps topic, personal-situation, AGB and privacy versions distinct", () => {
    expect(TOPIC_CONSENT_SCOPE).toBe("topics");
    expect(SITUATION_CONSENT_SCOPE).toBe("situation");
    expect(TOPIC_CONSENT_VERSION).not.toBe(SITUATION_CONSENT_VERSION);
    expect(AGB_VERSION).toBeTruthy();
    expect(PRIVACY_NOTICE_VERSION).toBeTruthy();
    expect(TOPIC_CONSENT_TEXT).toContain("Themen");
    expect(SITUATION_CONSENT_TEXT).toContain("freiwilligen Angaben");
  });

  it("renders separate consent controls and a privacy-policy link", () => {
    const source = readFileSync("app/page-client.jsx", "utf8");

    expect(source).toContain("checked={topicConsentGranted}");
    expect(source).toContain("checked={situationConsentGranted}");
    expect(source).toContain("TOPIC_CONSENT_TEXT");
    expect(source).toContain("SITUATION_CONSENT_TEXT");
    expect(source).toContain("https://mypoise.de/privacy-policy/");
    expect(source).toContain('fetch("/api/intake-consent"');
    expect(source).toContain("Ohne Themen direkt auswählen");
  });

  it("gates topic and personal fields before their respective consent scopes", () => {
    const source = readFileSync("app/page-client.jsx", "utf8");
    const gateIndex = source.indexOf("{!consentGateComplete ? (");
    const topicGateIndex = source.indexOf("{step === 0 && topicConsentGranted");
    const personalFieldsIndex = source.indexOf("{/* STEP 1 – freiwillige persönliche Angaben */}");
    const closeGateIndex = source.lastIndexOf("</>");

    expect(gateIndex).toBeGreaterThan(-1);
    expect(gateIndex).toBeLessThan(topicGateIndex);
    expect(topicGateIndex).toBeLessThan(personalFieldsIndex);
    expect(closeGateIndex).toBeGreaterThan(personalFieldsIndex);
    expect(source).not.toMatch(/localStorage|sessionStorage/);
  });

  it("keeps draft data neutral and sends scoped tokens plus document versions on final submit", () => {
    const source = readFileSync("app/page-client.jsx", "utf8");
    expect(source).not.toContain("intakeConsentToken:");
    expect(source).toContain("topicConsentToken,");
    expect(source).toContain("situationConsentToken,");
    expect(source).toContain("agbVersion: AGB_VERSION");
    expect(source).toContain("privacyNoticeVersion: PRIVACY_NOTICE_VERSION");
    expect(source).toContain("onClick={() => setConsentGateComplete(false)}");
    expect(source).toContain('action: "revoke"');
    expect(source).not.toContain("/api/klaviyo/subscribe");
  });
});

describe("intake availability and submission regressions", () => {
  const source = readFileSync("app/page-client.jsx", "utf8");

  it.each([true, false])("executes availability with restored state setters (booking enabled: %s)", async (bookingEnabled) => {
    const declarations = [
      source.match(/const \[availableTherapists, setAvailableTherapists\] = useState\(\[\]\);/)?.[0],
      source.match(/const \[loadingAvailability, setLoadingAvailability\] = useState\(false\);/)?.[0],
    ];
    expect(declarations.every(Boolean)).toBe(true);
    const start = source.indexOf("async function loadAvailability()");
    const end = source.indexOf("\n  loadAvailability();", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const setAvailable = vi.fn();
    const setLoading = vi.fn();
    const setters = [setAvailable, setLoading];
    const fetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        members: [
          { id: "proposal", active: true, available_for_intake: true },
          { id: "booking", active: true, available_for_intake: true },
          { id: "inactive", active: false, available_for_intake: true },
        ],
        bookingSettings: [{ therapist_id: "booking", booking_enabled: bookingEnabled }],
      }),
    }));
    const consoleError = vi.fn();
    await runInNewContext(`${declarations.join("\n")}\n${source.slice(start, end)}\nloadAvailability();`, {
      useState: initial => [initial, setters.shift()],
      isMounted: true,
      fetch,
      setDbMatchingScores: vi.fn(),
      teamMembers: [
        { id: "proposal", name: "Synthetic Proposal", calendar_mode: "proposal" },
        { id: "booking", name: "Synthetic Booking", calendar_mode: "booking" },
        { id: "inactive", name: "Synthetic Inactive", calendar_mode: "proposal" },
      ],
      console: { log: vi.fn(), error: consoleError },
    });
    expect(fetch).toHaveBeenCalledWith("/api/public-availability", { cache: "no-store" });
    expect(consoleError).not.toHaveBeenCalled();
    expect(setLoading.mock.calls).toEqual([[true], [false]]);
    expect(Array.from(setAvailable.mock.calls[0][0])).toEqual(bookingEnabled ? ["proposal", "booking"] : ["proposal"]);
  });

  it.each(["proposal", "booking"])("submits without sensitive fields in %s mode", async (calendarMode) => {
    const context = makeSubmitContext(calendarMode);
    await runSubmit(context);
    expect(context.approveHealthRecipient).not.toHaveBeenCalled();
    expect(context.fetch.mock.calls.map(([url]) => url)).toEqual(
      calendarMode === "booking" ? ["/api/booking/book", "/api/form-submit"] : ["/api/form-submit"]
    );
    expect(context.requestFinalizedRef.current).toBe(true);
  });

  it.each(["proposal", "booking"])("authorizes topics before booking or finalization in %s mode", async (calendarMode) => {
    const context = makeSubmitContext(calendarMode);
    context.form.themen = ["synthetic-topic"];
    context.topicConsentToken = "a".repeat(64);
    const calls = [];
    context.approveHealthRecipient.mockImplementation(async () => { calls.push("recipient"); return true; });
    context.fetch.mockImplementation(async url => {
      calls.push(url);
      return { ok: true, json: async () => ({ ok: true, id: "synthetic-draft" }) };
    });
    await runSubmit(context);
    expect(calls).toEqual(calendarMode === "booking"
      ? ["recipient", "/api/booking/book", "/api/form-submit"]
      : ["recipient", "/api/form-submit"]);
    expect(context.requestFinalizedRef.current).toBe(true);
    const finalCall = context.fetch.mock.calls.find(([url]) => url === "/api/form-submit");
    expect(JSON.parse(finalCall[1].body)).toMatchObject({
      anfrageId: "synthetic-draft", booking_token: "synthetic-booking-token",
      topicConsentToken: context.topicConsentToken,
      agbAccepted: true, privacyNoticeAcknowledged: true,
    });
  });

  it("does not book or finalize after rejected recipient authorization", async () => {
    const context = makeSubmitContext("booking");
    context.form.themen = ["synthetic-topic"];
    context.topicConsentToken = "a".repeat(64);
    context.approveHealthRecipient.mockRejectedValue(new Error("RECIPIENT_CONSENT_UNAVAILABLE"));
    await runSubmit(context);
    expect(context.fetch).not.toHaveBeenCalled();
    expect(context.requestFinalizedRef.current).toBe(false);
    expect(context.setSubmitting).toHaveBeenLastCalledWith(false);
  });

  function makeSubmitContext(calendarMode) {
    return {
      submitting: false, calendarMode,
      form: { check_agb: true, check_datenschutz: true, themen: [], email: "test@example.invalid", terminISO: "2026-12-14T12:00:00.000Z" },
      topicConsentToken: "", situationConsentToken: "",
      assignedTherapistId: "coach-1",
      selectedTherapist: { id: "coach-1", name: "Synthetic Coach" },
      teamMembers: [], draftRequestId: "synthetic-draft", anfrageId: null,
      bookingToken: "synthetic-booking-token", tokenFromUrl: "", formStartedAt: 0,
      AGB_VERSION, PRIVACY_NOTICE_VERSION, HEALTH_DATA_RECIPIENT_NOTICE_VERSION,
      healthDataRecipientNotice: () => "Synthetic notice",
      window: { confirm: vi.fn(() => true) },
      approveHealthRecipient: vi.fn(async () => true),
      fetch: vi.fn(async () => ({ ok: true, json: async () => ({ ok: true, id: "synthetic-draft" }) })),
      setSubmitting: vi.fn(), setStep: vi.fn(), alert: vi.fn(),
      requestFinalizedRef: { current: false }, console: { error: vi.fn() },
    };
  }

  function runSubmit(context) {
    const start = source.indexOf("const send = async () => {");
    const end = source.indexOf("\nasync function grantScopedConsent", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    return runInNewContext(`${source.slice(start, end)}\nsend();`, context);
  }
});
