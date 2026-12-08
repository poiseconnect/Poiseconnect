const { readFileSync } = require("node:fs");
const { strict: assert } = require("node:assert");

const fixture = JSON.parse(
  readFileSync(`${__dirname}/public-team-members.fixture.json`, "utf8")
);

const requiredFields = [
  "id",
  "name",
  "role",
  "educationCategories",
  "short",
  "image",
  "video",
  "topics",
  "topicRelevance",
  "requestUrl",
];

assert.ok(Array.isArray(fixture.members));
fixture.members.forEach((member) => {
  requiredFields.forEach((field) => assert.ok(field in member));
  assert.ok(Array.isArray(member.topics));
  assert.ok(Array.isArray(member.educationCategories));
  assert.ok(member.topicRelevance && typeof member.topicRelevance === "object");
  Object.entries(member.topicRelevance).forEach(([topic, score]) => {
    assert.ok(member.topics.includes(topic));
    assert.equal(typeof score, "number");
    assert.ok(score > 0);
  });
  assert.ok(member.requestUrl.startsWith("https://app.mypoise.de/"));
  assert.ok(!("qualificationLevel" in member));
  assert.ok(!("matching_scores" in member));
  assert.ok(!("calendar_mode" in member));
  assert.ok(!("email" in member));
  assert.ok(!("ics" in member));
});

function filterMembers(members, selectedTopics = [], selectedEducations = []) {
  return members.filter((member) => {
    const topicMatch =
      selectedTopics.length === 0 ||
      selectedTopics.some((topic) => member.topics.includes(topic));
    const educationMatch =
      selectedEducations.length === 0 ||
      selectedEducations.some((education) =>
        member.educationCategories.includes(education)
      );

    return topicMatch && educationMatch;
  });
}

assert.equal(filterMembers(fixture.members).length, 2);
assert.deepEqual(
  filterMembers(fixture.members, ["stress", "burnout"]).map((member) => member.id),
  ["coach-amber", "coach-birch"]
);
assert.deepEqual(
  filterMembers(fixture.members, [], ["Psycholog:in"]).map((member) => member.id),
  ["coach-amber"]
);
assert.equal(
  filterMembers(fixture.members, ["stress"], ["Psychotherapeut:in"]).length,
  0
);

const allowedTopics = new Set([
  "partnerschaft_beziehung",
  "beruf_ziele_orientierung",
  "emotionales_essen",
  "depressive_verstimmung",
  "stress",
  "burnout",
  "selbstwert_selbstliebe",
  "angst_panik",
  "krankheit_psychosomatik",
  "angehoerige",
  "sexualitaet",
  "trauer",
  "mutterschaft",
]);

function topicMembers( members, topic ) {
  return members
    .map((member, index) => ({ member, index, score: Number(member.topicRelevance[topic]) || 0 }))
    .filter(({ member, score }) => allowedTopics.has(topic) && member.topics.includes(topic) && score > 0)
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .map(({ member }) => member);
}

assert.deepEqual(topicMembers(fixture.members, "stress").map((member) => member.id), ["coach-amber"]);
assert.deepEqual(topicMembers(fixture.members, "unknown"), []);
assert.equal(topicMembers(fixture.members, "stress").slice(0, 4).length, 1);
assert.equal(topicMembers(fixture.members, "stress").filter((member) => !member.topicRelevance.stress).length, 0);

const displayMembers = Array.from({ length: 6 }, (_, index) => ({
  id: `display-${index}`,
  topics: ["stress"],
  topicRelevance: { stress: 6 - index },
}));
assert.equal(topicMembers([], "stress").length, 0);
assert.equal(topicMembers(displayMembers.slice(0, 1), "stress").length, 1);
assert.equal(topicMembers(displayMembers.slice(0, 4), "stress").length, 4);
assert.equal(Math.max(0, displayMembers.length - 4), 2);

const shortcodePhp = readFileSync(`${__dirname}/../includes/class-poise-team-shortcode.php`, "utf8");
assert.ok(shortcodePhp.includes("add_shortcode( 'poise_team'"));
assert.ok(shortcodePhp.includes("add_shortcode( 'poise_topic_coaches'"));
assert.ok(shortcodePhp.includes("sanitize_key( $atts['topic'] )"));
assert.ok(shortcodePhp.includes("esc_html( $description )"));
assert.ok(shortcodePhp.includes("esc_attr( $name )"));
assert.ok(shortcodePhp.includes("esc_url( $cta_url )"));
assert.ok(shortcodePhp.includes("$cta_url = 'https://mypoise.de/team/'"));
assert.ok(shortcodePhp.includes("poise-topic-coaches__avatar--fallback"));
assert.ok(shortcodePhp.includes("array_slice( $members, 0, 4 )"));
assert.ok(shortcodePhp.includes("topicRelevance"));
assert.ok(!shortcodePhp.includes("qualificationLevel"));
assert.ok(!shortcodePhp.includes("matching_scores"));

// Vorname unter jedem Avatar (Aufgabe: nur Vorname, nicht der volle öffentliche Name).
assert.ok(shortcodePhp.includes("poise-topic-coaches__avatar-wrap"));
assert.ok(shortcodePhp.includes("poise-topic-coaches__avatar-name"));
assert.ok(shortcodePhp.includes("private function first_name"));
assert.ok(shortcodePhp.includes("esc_html( $first_name )"));
assert.ok(!shortcodePhp.includes("esc_html( $name ); ?></span>\n\t\t\t<?php if ( '' !== $first_name )"));

// +X-Avatar erhält "Weitere", keinen erfundenen Namen.
assert.ok(shortcodePhp.includes("poise-topic-coaches__avatar-name--more"));
assert.ok(shortcodePhp.includes("esc_html_e( 'Weitere', 'poise-team' )"));

function firstName(name) {
  const trimmed = String(name || "").trim();
  if (!trimmed) return "";
  return trimmed.split(/\s+/)[0];
}

assert.equal(firstName("Alex Beispiel"), "Alex");
assert.equal(firstName("Sam Beispiel"), "Sam");
assert.equal(firstName("  Anna   Muster  "), "Anna");
assert.equal(firstName(""), "");
fixture.members.forEach((member) => {
  const extracted = firstName(member.name);
  assert.ok(!extracted.includes(" "));
  assert.notEqual(extracted, member.name);
});

const topicCssSource = readFileSync(`${__dirname}/../assets/poise-team.css`, "utf8");
const pluginPhp = readFileSync(`${__dirname}/../poise-team.php`, "utf8");

// Version muss sich ändern, damit WordPress/Browser die neue CSS-Datei laden (Cache-Busting via ?ver=).
assert.ok(pluginPhp.includes("POISE_TEAM_VERSION', '1.3.0'"));

// v1.3.0: topicLabels der API sind die primäre Labelquelle.
const approvedLabels = {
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
assert.deepEqual(fixture.topicLabels, approvedLabels);
assert.deepEqual([...allowedTopics].sort(), Object.keys(approvedLabels).sort());

// Lokale Fallback-Map enthält exakt die freigegebenen Bezeichnungen …
Object.values(approvedLabels).forEach((label) => {
  assert.ok(shortcodePhp.includes(`'${label}'`), `Fallback-Label fehlt: ${label}`);
});
// … und keine alten krankheitsbezogenen Bezeichnungen mehr.
[
  "Depressive Verstimmung",
  "Angst & Panikattacken",
  "Krankheit & Psychosomatik",
  "Emotionales Essen",
  "'Stress'",
  "'Burnout'",
  "'Trauer'",
].forEach((old) => assert.ok(!shortcodePhp.includes(old), `Altes Label vorhanden: ${old}`));

// Dynamische Labelquelle und validierte API-Verarbeitung.
assert.ok(shortcodePhp.includes("effective_topic_labels"));
const apiPhp = readFileSync(`${__dirname}/../includes/class-poise-team-api.php`, "utf8");
assert.ok(apiPhp.includes("validate_topic_labels"));
assert.ok(apiPhp.includes("poise_team_cache_v2"));
assert.ok(apiPhp.includes("normalize_payload"));
assert.ok(apiPhp.includes("sanitize_text_field"));

// Fester quadratischer Avatar-Wrapper als primäre Begrenzung (Root-Cause-Fix).
assert.ok(topicCssSource.includes(".poise-topic-coaches .poise-topic-coaches__avatar-item .poise-topic-coaches__avatar-wrap"));
assert.ok(topicCssSource.includes(".poise-topic-coaches .poise-topic-coaches__avatar-name"));
assert.ok(topicCssSource.includes("aspect-ratio: 1 / 1 !important"));
assert.ok(topicCssSource.includes("width: 64px !important"));
assert.ok(topicCssSource.includes("height: 64px !important"));
assert.ok(topicCssSource.includes("min-width: 64px !important"));
assert.ok(topicCssSource.includes("min-height: 64px !important"));
assert.ok(topicCssSource.includes("max-width: 64px !important"));
assert.ok(topicCssSource.includes("max-height: 64px !important"));
assert.ok(topicCssSource.includes("overflow: hidden !important"));
assert.ok(topicCssSource.includes("box-sizing: border-box !important"));
assert.ok(topicCssSource.includes("border-radius: 50% !important"));

// Echtes Coach-Bild: vollflächig im Wrapper, gegen Theme/Elementor-Overrides abgesichert.
assert.ok(topicCssSource.includes("img.poise-topic-coaches__avatar"));
assert.ok(topicCssSource.includes("width: 100% !important"));
assert.ok(topicCssSource.includes("height: 100% !important"));
assert.ok(topicCssSource.includes("min-width: 100% !important"));
assert.ok(topicCssSource.includes("min-height: 100% !important"));
assert.ok(topicCssSource.includes("max-width: none !important"));
assert.ok(topicCssSource.includes("object-fit: cover !important"));
assert.ok(topicCssSource.includes("object-position: center center !important"));

// +X-Kreis nutzt dieselbe fixierte Größe wie die Coach-Avatare.
const sharedRule = /\.poise-topic-coaches__avatar-wrap,\s*\n?\.poise-topic-coaches[\s\S]*?poise-topic-coaches__count\s*\{[^}]*width: 64px !important/s;
assert.ok(sharedRule.test(topicCssSource));

// Mobile: einheitliche 48px für Avatare und +X.
assert.ok(topicCssSource.includes("48px !important"));
assert.ok(topicCssSource.includes("min-width: 48px !important"));
assert.ok(topicCssSource.includes("max-height: 48px !important"));

// Keine globalen img-Regeln außerhalb des Widget-Scopes.
assert.ok(!topicCssSource.split("\n").some((line) => /^img\s*[{},]/.test(line.trim())));

function toYouTubeEmbedUrl(value) {
  const url = new URL(value);
  let id = "";

  if (url.hostname === "youtu.be") {
    id = url.pathname.split("/").filter(Boolean)[0] || "";
  } else if (url.hostname.endsWith("youtube.com")) {
    id = url.searchParams.get("v") || "";
  }

  return /^[A-Za-z0-9_-]{6,}$/.test(id)
    ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1`
    : "";
}

assert.equal(
  toYouTubeEmbedUrl("https://youtu.be/dQw4w9WgXcQ"),
  "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1"
);
assert.equal(toYouTubeEmbedUrl("https://example.invalid/video"), "");

function rankMembers(members, selectedTopics, selectedEducations = []) {
  return members
    .map((member, index) => ({ member, index }))
    .filter(({ member }) =>
      (selectedTopics.length === 0 || selectedTopics.some((topic) => member.topics.includes(topic))) &&
      (selectedEducations.length === 0 || selectedEducations.some((education) => member.educationCategories.includes(education)))
    )
    .sort((left, right) => {
      if (selectedTopics.length === 0) return left.index - right.index;
      const leftScore = Math.max(...selectedTopics.map((topic) => Number(left.member.topicRelevance[topic]) || 0));
      const rightScore = Math.max(...selectedTopics.map((topic) => Number(right.member.topicRelevance[topic]) || 0));
      return rightScore - leftScore || left.index - right.index;
    })
    .map(({ member }) => member.id);
}

const rankingFixture = [
  { id: "b", topics: ["stress"], educationCategories: ["Coach"], topicRelevance: { stress: 5 } },
  { id: "a", topics: ["stress", "burnout"], educationCategories: ["Coach"], topicRelevance: { stress: 5, burnout: 1 } },
  { id: "c", topics: ["stress", "burnout"], educationCategories: ["Psycholog:in"], topicRelevance: { stress: 3, burnout: 3 } },
];
assert.deepEqual(rankMembers(rankingFixture, []), ["b", "a", "c"]);
assert.deepEqual(rankMembers(rankingFixture, ["stress"]), ["b", "a", "c"]);
assert.deepEqual(rankMembers(rankingFixture, ["stress", "burnout"]), ["b", "a", "c"]);
assert.deepEqual(rankMembers(rankingFixture, [], ["Psycholog:in"]), ["c"]);
assert.deepEqual(rankMembers(rankingFixture, ["stress"], ["Psycholog:in"]), ["c"]);
assert.deepEqual(
  rankMembers(
    [
      { id: "a", topics: ["stress", "burnout"], educationCategories: [], topicRelevance: { stress: 5, burnout: 1 } },
      { id: "b", topics: ["stress", "burnout"], educationCategories: [], topicRelevance: { stress: 3, burnout: 3 } },
    ],
    ["stress", "burnout"]
  ),
  ["a", "b"]
);

const shortcodeSource = readFileSync(`${__dirname}/../includes/class-poise-team-shortcode.php`, "utf8");
const cssSource = readFileSync(`${__dirname}/../assets/poise-team.css`, "utf8");
assert.ok(shortcodeSource.includes("poise-team__description"));
assert.ok(shortcodeSource.includes("poise-team__short"));
assert.ok(!shortcodeSource.includes("line-clamp"));
assert.ok(cssSource.includes("overflow-y: auto"));
assert.ok(!cssSource.includes("line-clamp"));
assert.ok(shortcodeSource.indexOf("poise-team__description") < shortcodeSource.indexOf("poise-team__actions"));

console.log("Fixture, filter logic, and video URL checks passed.");
