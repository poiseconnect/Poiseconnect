# Poise Team

Version 1.2.0 ergänzt ein kompaktes, wiederverwendbares Topic-Coach-Element auf
Basis des bestehenden öffentlichen Themenrankings. Version 1.1.0 ergänzt ein
unauffälliges öffentliches Themenranking anhand von
`topicRelevance`. Die bestehende Filterlogik und alle übrigen Funktionen bleiben
erhalten; interne Matching-Signale werden nicht verwendet.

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

## Passende Coaches pro Thema

Der neue Shortcode ist strikt Single-Topic und verwendet ausschließlich die
öffentlichen Topic-Keys der API:

```text
[poise_topic_coaches topic="angst_panik" label="Angst & Panik"]
```

`topic` steuert Eligibility und Sortierung. `label` ist ausschließlich der
sichtbare redaktionelle Text und wird escaped.

Geeignete Beispiele:

```text
[poise_topic_coaches topic="partnerschaft_beziehung" label="Beziehungsthemen"]
[poise_topic_coaches topic="selbstwert_selbstliebe" label="Selbstwert & persönliche Muster"]
[poise_topic_coaches topic="stress" label="Stress & Überforderung"]
[poise_topic_coaches topic="depressive_verstimmung" label="depressive Verstimmung"]
[poise_topic_coaches topic="emotionales_essen" label="emotionales Essen"]
```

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

Themenlabels sind im Plugin als versionierte V1-Map hinterlegt, weil die aktuelle API Topic-Keys, aber keine Labels liefert. Die Keys entsprechen dem freigegebenen Poise-Connect-Vertrag. `educationCategories` kommt direkt aus der API; WordPress parst `role` nicht erneut.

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
```

Die Fixture enthält ausschließlich künstliche Beispielprofile und prüft Public-Contract, Filterlogik sowie YouTube-Embed-Parsing.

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
