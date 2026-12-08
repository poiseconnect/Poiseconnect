import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  MATCHING_TOPICS,
  MATCHING_TOPIC_KEYS,
  MATCHING_TOPIC_LABELS,
} from "../../app/lib/matchingTopics.js";

const APPROVED_LABELS = {
  partnerschaft_beziehung: "Partnerschaft & Beziehung",
  beruf_ziele_orientierung: "Beruf, Ziele & Orientierung",
  emotionales_essen: "Essverhalten & Emotionen",
  depressive_verstimmung: "Innere Leere & Selbstzweifel",
  stress: "Stress & Überforderung",
  burnout: "Erschöpfung & Dauerbelastung",
  selbstwert_selbstliebe: "Selbstwert & Selbstliebe",
  angst_panik: "Ängste & innere Unruhe",
  krankheit_psychosomatik: "Körperliches & seelisches Wohlbefinden",
  angehoerige: "Angehörige",
  sexualitaet: "Sexualität",
  trauer: "Trauer & Verlust",
  mutterschaft: "Mutterschaft",
};

describe("verbindliche Themenbezeichnungen", () => {
  it("enthält exakt die 13 freigegebenen Labels mit unveränderten Schlüsseln", () => {
    expect(MATCHING_TOPIC_LABELS).toEqual(APPROVED_LABELS);
    expect(MATCHING_TOPIC_KEYS).toEqual(Object.keys(APPROVED_LABELS));
  });

  it("verwendet keine diagnostischen Alt-Bezeichnungen mehr", () => {
    const labels = Object.values(MATCHING_TOPIC_LABELS).join(" | ");
    for (const forbidden of [
      "Depressive Verstimmung",
      "Panikattacken",
      "Psychosomatik",
      "Krankheit",
      "Burnout",
    ]) {
      expect(labels).not.toContain(forbidden);
    }
  });

  it("hält Beschreibungstexte frei von diagnostischen Zuschreibungen", () => {
    const descriptions = MATCHING_TOPICS.map((t) => t.description).join(" | ");
    for (const forbidden of [
      "Diagnose",
      "Störung",
      "Fressanfälle",
      "Schlafstörungen",
      "Panik",
      "Therapie",
      "Behandlung",
      "Heilung",
    ]) {
      expect(descriptions).not.toContain(forbidden);
    }
  });
});

describe("public-team-members topicLabels Vertragserweiterung", () => {
  const routeSource = readFileSync(
    "app/api/public-team-members/route.js",
    "utf8"
  );

  it("liefert das Themenwörterbuch additiv aus der zentralen Quelle", () => {
    expect(routeSource).toContain(
      'import { MATCHING_TOPIC_LABELS } from "../../lib/matchingTopics"'
    );
    expect(routeSource).toContain(
      "json({ members: merged, topicLabels: MATCHING_TOPIC_LABELS })"
    );
  });

  it("ergänzt keine verbotenen Public-Felder", () => {
    for (const forbidden of [
      /qualificationLevel/,
      /matching_scores\s*:/,
      /\bemail\b/,
      /\bics\b/,
      /calendar_mode/,
      /booking_enabled/,
    ]) {
      expect(routeSource).not.toMatch(forbidden);
    }
  });
});
