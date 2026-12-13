# Implementierungsplan: Technische Schutzmechanismen fuer den Anfrageprozess

Status: Vorschlag, **nicht implementiert**. Dieser Plan ist getrennt vom
P0-Hotfix; Freigabe und Umsetzung erfolgen als eigene Arbeitspakete.

## 1. ESLint: `no-undef` verpflichtend

1. ESLint-Version, Flat-/Legacy-Konfiguration und React/Next.js-Parser fuer
   JavaScript, JSX und Testdateien vereinheitlichen.
2. `no-undef` fuer App-, API- und Testcode aktivieren; bekannte Browser-,
   Node-, Vitest- und Next.js-Globals pro Dateityp korrekt definieren.
3. Bestehende Findings getrennt von der Regelaktivierung erfassen und als
   eigene, reviewbare Reparatur priorisieren. Keine pauschalen Inline-Disable-
   Kommentare oder globalen Ausnahmen.
4. `npm run lint` lokal und verpflichtend in CI ausfuehren. Ein absichtlich
   undefinierter Setter in einem temporaeren Testfixture muss den Check
   scheitern lassen.

Abnahmekriterien: Der Hotfix-Fehlertyp `setLoadingAvailability` wird im
Lint-Test erkannt; keine neue globale Ausnahme; bestehende Findings sind
sichtbar und nicht stillschweigend unterdrueckt.

## 2. Playwright-End-to-End

1. Playwright mit eigener E2E-Konfiguration und isoliertem lokalen Next.js-
   Server einfuehren.
2. Supabase, Resend und Kalender ausschliesslich ueber dedizierte Testprojekte,
   kontrollierte Adapter oder eindeutig stubbed Testendpunkte ersetzen.
   Produktions-URLs/Secrets muessen beim Start explizit abgewiesen werden.
3. Desktop-Safari/WebKit und mobiles WebKit als priorisierte Browser testen;
   Chromium als schneller CI-Smoke-Test.
4. Vollstaendigen Funnel pruefen: Consent-Gate, Coach-Auswahl, Draft,
   Recipient-Freigabe, finale Submit-Bestaetigung, status `neu`, Dashboard-
   Sichtbarkeit sowie Proposal- und Booking-Verzweigung.
5. Negativfaelle testen: fehlende/widerrufene Einwilligung, falscher Booking-
   Token, API-404/503, Netzwerkabbruch, fehlende Availability, doppelter Klick
   und Reload/Fortsetzen. Keine echten Mailadressen; Provider-Ausgaben abfangen.

Abnahmekriterien: nachvollziehbarer Report/Trace ohne personenbezogene
Formularwerte; keine Produktionsschreibzugriffe; reproduzierbarer Lauf lokal.

## 3. Verbindliche CI/CD Deployment Gates

1. Pull Request benoetigt gruenes Linting, Unit-/API-Tests, Build und
   Playwright-Smoke-Tests als Required Status Checks.
2. Preview ist PR-gebunden, zugriffsgeschuetzt und verwendet getrennte
   Supabase-, Mail- und Kalenderkonfiguration. Secrets nicht aus Production
   Environment uebernehmen; fehlende Isolation blockiert Deployment/Tests.
3. Production-Promotion benoetigt Merge und separate Environment-Approval.
   Kein direkter Push/Auto-Promotion aus Feature-Branches.
4. Deployment muss den exakten PR-Merge-Commit und Artefaktstatus anzeigen;
   fehlgeschlagene oder fehlende Checks sperren Promotion.
5. Rollback-Anleitung, verantwortliche Freigabe und letzter bekannter guter
   Deployment-Commit im Release-Datensatz festhalten.

Abnahmekriterien: experimentell verifiziertes Blockieren bei fehlendem Check,
Preview-Secrets sind vom Production-Scope getrennt, Production-Promotion
verlangt eine menschliche Freigabe.

## 4. Automatisierte Produktionsueberwachung

1. Datenarme Funnel-Metriken je Route/Status und Ergebnis erfassen:
   Consent-Grant, Draft-Insert, Recipient-Authorization, Final-Insert,
   Conversation-Ergebnis und Provider-Annahme. Nur technische Codes,
   Zeitstempel, Laufzeit und nicht direkt identifizierende Korrelation.
2. Keine Namen, E-Mails, Telefonnummern, Booking-Tokens, Request-Bodies,
   Freitext- oder Gesundheitsfelder in Logs, Metriken oder Alert-Payloads.
3. Dashboard fuer Erfolgsraten, HTTP-Fehler, Laufzeit, Draft-zu-Final-
   Konversion und Mail-/Conversation-Fehler. Vergleich gegen rollierende
   Basiswerte und Mindestvolumen, damit Nullverkehr nicht mit gesundem
   Betrieb verwechselt wird.
4. Health-Check prueft App-/Route-Verfuegbarkeit ohne Testanfragen oder
   produktive Insert-/Mail-/Kalender-Nebenwirkungen.
5. Aufbewahrung, Zugriff, Aggregation und Alarmziele vor Aktivierung mit
   Security/Datenschutz und Betrieb festlegen.

Abnahmekriterien: kontrollierter Ausfall erzeugt einen datensparsamen Alarm;
Health-Checks erzeugen keine Requests oder externen Benachrichtigungen.

## 5. Kritische Admin-Benachrichtigungen

1. Alarmregeln fuer anhaltende Consent-/Draft-/Submit-Fehler, Consent-Tabelle
   oder DB-Ausfall, Request-Insert-Fehler, Fehleranstieg und Mail-/Conversation-
   Regression definieren.
2. Bestehenden Incident-Kanal/On-call-Empfaenger festlegen. Erst einen
   nicht-produktiven Kanal testen; Versand darf nicht vom fehlgeschlagenen
   Resend-Pfad des Anfrageprozesses abhaengen.
3. Alert-Deduplizierung, Ruhezeiten, Schweregrad, Eskalation und
   Wiederherstellungsmeldung definieren. Keine Klient:innen- oder Coach-
   Adressen in den Alarm aufnehmen.
4. Runbook fuer erste Triage erstellen: Deployment, HTTP-Status/Fehlercode,
   Datenbankverbindung, Mengenvergleich, Wiederherstellung und Kommunikation.

Abnahmekriterien: synthetischer kritischer Fehler loest genau einen
Admin-Alarm aus; Inhalt enthaelt nur Route, Code, Zeitfenster und Dashboard-Link.

## 6. Ungewoehnliche Anfrageabbrueche

1. Explizite Funnel-Ereignisse mit zufaelliger kurzlebiger Flow-ID statt
   Klientenkennung erfassen. Keine Eingabewerte oder Consent-Token speichern.
2. Abbruch erkennen, wenn Draft existiert, aber innerhalb eines festgelegten
   Fensters kein Final-Status folgt; Drafts und anonyme Funnel-Signale getrennt
   aggregieren.
3. Baseline nach Wochentag, Trafficquelle und Formularvariante bestimmen;
   abrupte Veraenderung, hohe Drop-off-Rate pro Schritt und Draft-Alter
   alarmieren. Schwellwerte vor Produktivaktivierung festlegen.
4. Keine automatische Finalisierung, E-Mail, Coach-Zuweisung oder
   Kontaktaufnahme aus Abbruchsignalen ableiten.
5. Datenschutz-Folgen, Rechtsgrundlage, Retention und moegliche Re-Identifikation
   vor Erfassung mit Verantwortlichen klaeren.

Abnahmekriterien: synthetischer abgebrochener Flow wird aggregiert erkannt;
keine personenbezogenen Funnel-Daten; keine automatische Kontaktaufnahme.

## Reihenfolge und Freigaben

1. ESLint-Konfiguration und Baseline erfassen.
2. CI Required Checks plus Produktionspromotion-Gate etablieren.
3. Isolierte Playwright-Umgebung und E2E-Flows aufbauen.
4. Metriken und Abbrucherkennung nach Datenschutz-/Retention-Freigabe.
5. Admin-Alarmierung samt Incident-Runbook und synthetischem Alarmtest.
6. Stufenweise aktivieren, Preview-/Testnachweise ablegen und erst danach
   Produktionsgates verpflichtend schalten.

ENTSCHEIDUNG ERFORDERLICH: Test-Supabase/Provider-Projekte, CI-Runner und
Kosten, zugriffsgeschuetzte Preview, Incident-Kanal/On-call, Metrik-Retention,
Abbruch-Fenster und Schwellenwerte. Keine Massnahme dieses Plans ist Teil des
Intake-Hotfixes.