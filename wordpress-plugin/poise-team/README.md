# Poise Team

Version 1.3.0 bezieht die öffentlichen Themenbezeichnungen primär dynamisch
aus dem `topicLabels`-Wörterbuch der Poise-Connect-API; eine lokale
Fallback-Map mit den freigegebenen beratungsorientierten Bezeichnungen
(Dezember 2026) greift je Themenschlüssel bei fehlenden oder ungültigen
API-Daten. Version 1.2.0 ergänzte ein kompaktes, wiederverwendbares
Topic-Coach-Element auf Basis des bestehenden öffentlichen Themenrankings.
Version 1.1.0 ergänzte ein unauffälliges öffentliches Themenranking anhand
von `topicRelevance`. Die bestehende Filterlogik und alle übrigen Funktionen
bleiben erhalten; interne Matching-Signale werden nicht verwendet.

`poise-team` rendert das dynamische öffentliche Poise-Teamverzeichnis in WordPress/Elementor.

Das Plugin bezieht Coach-Daten ausschließlich serverseitig von:

```text
https://app.mypoise.de/api/public-team-members
```

Die API entscheidet bereits, welche Coaches sichtbar sind. Das Plugin pflegt keine statische Coach-Liste und interpretiert keine Matching-Scores.

## Installation

1. `poise-team.zip` in WordPress unter **Plugins > Installieren > Plugin hochladen** hochladen.
2. Plugin aktivieren.
3. Die bestehende Teamseite in Elementor öffnen.
4. Ein **Shortcode**-Widget hinzufügen.
5. Folgenden Shortcode einfügen:

```text
[poise_team]
```

Das Plugin baut kein eigenes Elementor-Widget und überschreibt keine globalen Elementor-Styles.

## Coaches pro Thema

Der Shortcode ist strikt Single-Topic und verwendet ausschließlich die
öffentlichen Topic-Keys der API:

```text
[poise_topic_coaches topic="angst_panik"]
```

`topic` steuert Eligibility und Sortierung. Ohne `label`-Attribut wird seit
v1.3.0 automatisch die zentrale öffentliche Themenbezeichnung verwendet
(primär `topicLabels` der API, sonst lokale Fallback-Map). Ein gesetztes
`label` bleibt als bewusst abweichende redaktionelle Überschrift maßgeblich
und wird escaped.

Empfohlen ab v1.3.0 (automatisch konsistent mit Poise Connect):

```text
[poise_topic_coaches topic="partnerschaft_beziehung"]
[poise_topic_coaches topic="selbstwert_selbstliebe"]
[poise_topic_coaches topic="stress"]
[poise_topic_coaches topic="depressive_verstimmung"]
[poise_topic_coaches topic="emotionales_essen"]
```

Bestehende `label`-Attribute mit alten Bezeichnungen (z. B.
`label="depressive Verstimmung"`, `label="Angst & Panik"`,
`label="emotionales Essen"`) überschreiben weiterhin die zentrale
Bezeichnung und müssen redaktionell entfernt oder aktualisiert werden,
damit die neuen Bezeichnungen erscheinen.

Ungültige Topic-Keys blenden das Widget vollständig aus. Coaches werden nur
berücksichtigt, wenn die API sie bereits als öffentlich verfügbar liefert und
`topicRelevance[topic]` positiv ist. Sortiert wird absteigend nach diesem
öffentlichen Wert; Gleichstände behalten die API-Reihenfolge.

Das Widget zeigt maximal vier runde Avatare und bei weiteren Coaches `+X`.
Bei null Coaches wird nichts gerendert. Bei einem Coach wird Singulartext,
sonst Pluraltext verwendet. Fehlt ein Bild, wird ein neutraler Initialen-
Fallback gerendert.

Der CTA führt auf die bestehende allgemeine öffentliche Teamseite:
`https://mypoise.de/team/`. Eine neue Topic-Auswahl-URL wird nicht erfunden.
Die Avatare sind in V1 nicht individuell verlinkt. Multi-Topic bleibt außerhalb
von V1.

## Coach-Detailseiten verknüpfen

Bestehende Coach-Detailseiten bleiben in WordPress führend.

1. Die Coach-Detailseite im WordPress-Editor öffnen.
2. In der Meta-Box **Poise Coach-Verknüpfung** die exakte Coach-ID aus der Poise-Team-API eintragen.
3. Seite aktualisieren.

Das Plugin liest die Zuordnung über `poise_coach_id` und verwendet `get_permalink()`. Es gibt keine Name-zu-Slug-Heuristik. Ohne gültige Zuordnung erscheint auf der Karte kein Button **Mehr erfahren**.

Die Meta-Box wird für öffentliche Post Types angezeigt. Der Filter `poise_team_meta_box_post_types` kann den Umfang bei Bedarf einschränken.

## Cache

Die API-Antwort wird zehn Minuten als WordPress-Transient gespeichert.

- Frischer Cache: wird direkt verwendet.
- Cache abgelaufen: API wird serverseitig erneut geladen.
- Erfolgreiche Antwort: aktualisiert Cache und Last-known-good-Datensatz.
- API vorübergehend nicht erreichbar: letzter erfolgreicher Datensatz wird angezeigt.
- Kein Cache verfügbar: Besucher:innen sehen einen freundlichen Aktualisierungshinweis.

v1.3.0 verwendet den versionierten Transient-Schlüssel `poise_team_cache_v2`,
weil das Cache-Format jetzt `topicLabels` enthält. Ein noch vorhandenes
v1.2.x-Transient wird ignoriert und läuft innerhalb der TTL aus; die manuelle
Cache-Leerung entfernt zusätzlich das Altformat. Ein
Last-known-good-Datensatz im v1.2.x-Altformat (reine Memberliste) wird
weiterhin gelesen; die Themenbezeichnungen stammen dann aus der neuen
lokalen Fallback-Map.

Administratives Leeren:

```text
Werkzeuge > Poise Team > Poise Team Cache leeren
```

Die Standardwerte können vor dem Laden des Plugins angepasst werden:

```php
add_filter( 'poise_team_api_url', function() {
    return 'https://app.mypoise.de/api/public-team-members';
} );

add_filter( 'poise_team_cache_ttl', function() {
    return 600;
} );
```

## Filterlogik

- Themen: OR innerhalb der Gruppe
- Ausbildungen: OR innerhalb der Gruppe
- Themen plus Ausbildungen: AND zwischen Gruppen
- Kein Filter: alle durch die API gelieferten Coaches

Themenlabels kommen primär aus dem validierten `topicLabels`-Wörterbuch der
API (interner Schlüssel → öffentliche Bezeichnung, zentrale Quelle
`app/lib/matchingTopics.js` in Poise Connect). Die im Plugin hinterlegte Map
ist seit v1.3.0 nur noch ein Fallback je Schlüssel mit den freigegebenen
neuen Bezeichnungen; auch bei API-Ausfall oder altem Cache erscheinen keine
früheren krankheitsbezogenen Bezeichnungen mehr. Unbekannte oder ungültige
`topicLabels`-Schlüssel werden verworfen, Labels werden bereinigt und beim
Rendern escaped. Die Keys entsprechen dem freigegebenen
Poise-Connect-Vertrag. `educationCategories` kommt direkt aus der API;
WordPress parst `role` nicht erneut.

## Video

Ein vorhandenes `video`-Feld erzeugt **Vorstellung ansehen**. Das Plugin öffnet YouTube-URLs von `youtu.be/...`, `youtube.com/watch?v=...`, `youtube.com/shorts/...` oder `youtube.com/embed/...` in einem eigenen Modal.

Ohne Video erscheint kein Video-Button. Nicht unterstützte Video-URLs werden nicht eingebettet.

## Sicherheit

- API-Abruf erfolgt serverseitig via `wp_remote_get()`; CORS ist nicht erforderlich.
- Unbekannte API-Felder werden ignoriert.
- HTML, Attribute und URLs werden mit WordPress-Escaping ausgegeben.
- API-Fehlerdetails und Coach-Datensätze werden nicht in Logs oder öffentliche Fehlermeldungen geschrieben.
- Das Plugin speichert keine API-Schlüssel.

## Lokale Prüfungen

```bash
find . -name '*.php' -print0 | xargs -0 -n1 php -l
node --check assets/poise-team.js
node tests/verify-fixture.js
php tests/run-plugin-checks.php
```

Die Fixture enthält ausschließlich künstliche Beispielprofile und prüft Public-Contract, Filterlogik sowie YouTube-Embed-Parsing. `run-plugin-checks.php` prüft ohne WordPress-Installation beide Übergangsszenarien (v1.3.0 mit und ohne `topicLabels`), die Validierung manipulierter Labels, Legacy-Cache-Normalisierung und Cache-Invalidierung.

## Changelog

### 1.3.0

- Themenbezeichnungen primär dynamisch aus `topicLabels` der Poise-Connect-API (zentrale Pflege in `app/lib/matchingTopics.js`).
- Lokale Fallback-Map auf die freigegebenen beratungsorientierten Bezeichnungen (Dezember 2026) aktualisiert; alte krankheitsbezogene Labels erscheinen auch bei API-Ausfall oder altem Cache nicht mehr.
- Validierung und Escaping der API-Labels (Schlüsselprüfung, `sanitize_text_field`, Längenlimit).
- Versionierter Cache-Schlüssel `poise_team_cache_v2` inkl. Bereinigung des v1.2.x-Transients und Kompatibilität mit dem alten Last-known-good-Format.
- `[poise_topic_coaches]`: zentrale Bezeichnung als Standard, redaktionelles `label`-Attribut behält Vorrang; Überschrift neutral als „Coaches zum Thema …“.
- Abwärtskompatibel in beide Richtungen: v1.2.1 ignoriert `topicLabels`; v1.3.0 funktioniert mit API-Antworten ohne `topicLabels`.

### 1.2.1

- Fixierte Avatar-Maße und CSS-Härtung des Topic-Coach-Elements gegen Theme-/Elementor-Overrides.

### 1.2.0

- Neuer Shortcode `[poise_topic_coaches topic="…" label="…"]` für kompakte Themen-Coach-Gruppen mit öffentlichem Themenranking.

### 1.1.0

- Unaufdringliches öffentliches Themenranking anhand von `topicRelevance`.

### 1.0.0

- Teamverzeichnis `[poise_team]` mit Themen-/Ausbildungsfiltern, Video-Modal, Caching und `poise_coach_id`-Verknüpfung.

## QA-Checkliste vor Livegang

- Plugin installieren und aktivieren
- Elementor-Teamseite öffnen und `[poise_team]` einfügen
- API-Daten und Coach-Karten prüfen
- Themenfilter, Ausbildungsfilter und Gruppen-Kombination prüfen
- Reset, Ergebnisanzahl und Leerzustand prüfen
- Bild-Fallback und fehlendes Video prüfen
- Video-Modal, Escape und Overlay-Klick prüfen
- Jede `poise_coach_id` mit der richtigen WordPress-Detailseite prüfen
- Anfrage-CTA zu `app.mypoise.de` prüfen
- Desktop, Tablet und Mobile prüfen
- Cache leeren, Cache-Verhalten und API-Ausfall-Fallback prüfen
