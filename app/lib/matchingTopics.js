export const MATCHING_TOPICS = [
  {
    key: "partnerschaft_beziehung",
    label: "Partnerschaft & Beziehung",
    description:
      "Konflikte, Trennung, Nähe, Kommunikation und Freundschaften",
  },
  {
    key: "beruf_ziele_orientierung",
    label: "Beruf, Ziele & Orientierung",
    description:
      "Berufliche Entscheidungen, Ziele und persönliche Veränderungen",
  },
  {
    key: "emotionales_essen",
    label: "Essverhalten & Emotionen",
    description:
      "Essgewohnheiten, Gefühle und ein achtsamer Umgang mit sich selbst",
  },
  {
    key: "depressive_verstimmung",
    label: "Innere Leere & Selbstzweifel",
    description:
      "Gefühl von innerer Leere, Selbstzweifel und wenig Antrieb im Alltag",
  },
  {
    key: "stress",
    label: "Stress & Überforderung",
    description:
      "Belastende Situationen, Gedankenkreisen und persönliche Balance",
  },
  {
    key: "burnout",
    label: "Erschöpfung & Dauerbelastung",
    description:
      "Anhaltend hohe Anforderungen, Grenzen setzen und Erholung im Alltag",
  },
  {
    key: "selbstwert_selbstliebe",
    label: "Selbstwert & Selbstliebe",
    description:
      "Selbstvertrauen stärken, sich selbst annehmen und eigene Stärken entdecken",
  },
  {
    key: "angst_panik",
    label: "Ängste & innere Unruhe",
    description:
      "Sorgen, Anspannung und Unsicherheit in alltäglichen Situationen",
  },
  {
    key: "krankheit_psychosomatik",
    label: "Körperliches & seelisches Wohlbefinden",
    description:
      "Zusammenspiel von Körper und Psyche und Umgang mit Lebensveränderungen",
  },
  {
    key: "angehoerige",
    label: "Angehörige",
    description:
      "Grenzen setzen und Selbstfürsorge im Umgang mit nahestehenden Menschen",
  },
  {
    key: "sexualitaet",
    label: "Sexualität",
    description:
      "Nähe, Kommunikation und persönliche Fragen zu Sexualität",
  },
  {
    key: "trauer",
    label: "Trauer & Verlust",
    description:
      "Verlust, Abschied und Umgang mit einschneidenden Veränderungen",
  },
  {
    key: "mutterschaft",
    label: "Mutterschaft",
    description:
      "Kinderwunsch, Elternschaft und Veränderungen im Familienleben",
  },
];

export const MATCHING_TOPIC_KEYS = MATCHING_TOPICS.map((topic) => topic.key);

export const MATCHING_TOPIC_LABELS = Object.fromEntries(
  MATCHING_TOPICS.map((topic) => [topic.key, topic.label])
);
