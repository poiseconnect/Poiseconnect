import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useSearchParams } from "next/navigation";
import PageClient from "../../app/page-client.jsx";
import {
  AGB_VERSION,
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
