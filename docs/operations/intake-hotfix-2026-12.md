# Intake-Hotfix: 13.12.2026

## Status und Freigabe

Lokal implementiert durch GitHub Copilot im ausdruecklich freigegebenen Auftrag.
Basis: `5c76fd766074bf60f8fe49ecf5e5b1c160c6937b`, Production-Deployment
08.12.2026, 21:40:28 UTC. Vorheriges Production-Deployment: `bdf6b714`.
Branch: `hotfix/intake-consent-availability`.
Arbeitskopie: `/workspaces/poise-intake-hotfix`.
Commit: `f28125bbed8443692194aeab2fa3a90fd8406b99`.
PR: https://github.com/poiseconnect/Poiseconnect/pull/16 (gegen `main`, offen,
Checks bestanden, nicht gemergt).
Vercel Preview: https://poiseconnect-7cjto7vjj-sebastians-projects-ebc03f9c.vercel.app
(Deployment `8511180188`, erfolgreich 13.12.2026 10:40:49 UTC, SSO-Schutz
beobachtet; GET antwortet mit Redirect zur Vercel-Anmeldung).
Production und `main` waren bei letzter Pruefung weiterhin auf `5c76fd7`.
Keine uncommitteten Dateien aus `/workspaces/Poiseconnect` uebernommen.
Kein Merge, Production-Deployment, Produktionsdatenzugriff/-schreibzugriff,
Migration oder Kontaktaufnahme ausgefuehrt.

**Preview-Isolation NICHT VERIFIZIERT:** Vercel-Projektbindung und Preview-
Environment-Variablen sind aus dieser Workspace-Integration nicht lesbar;
der Vercel-CLI-Zugang fehlt. Der SSO-Redirect schuetzt den Zugriff, beweist
aber keine isolierte Supabase-DB oder Mail-/Kalenderziele. Vor einem Submit
muss eine autorisierte Person in Vercel Project Settings > Environment
Variables > Preview bestaetigen, dass `NEXT_PUBLIC_SUPABASE_URL` und
`SUPABASE_SERVICE_ROLE_KEY` zu einem dedizierten Testprojekt gehoeren,
Resend deaktiviert oder auf einen Test-/Sink-Modus gesetzt ist und Google-
OAuth/Calendar ausschliesslich Testkalender verwenden. Secret-Werte nicht
teilen. Bis zu dieser Pruefung wurde kein manueller E2E-Test ausgefuehrt.

## Ursachen und Umfang

- P0: Das Formular erteilt Einwilligungen vor der Draft-Erstellung ohne
  `request_id`. Der Draft ordnet sie nicht zu. `authorize-recipient` verlangte
  die Zuordnung schon vor `form-submit`, wo diese erst vorgenommen wurde.
  Der HTTP-404 mit `CONSENT_NOT_FOUND` blockierte dadurch neue Anfragen mit
  Themen/Situationsdaten vor Buchung und finalem Submit. Der Client verbarg
  den konkreten Response-Code hinter `RECIPIENT_CONSENT_UNAVAILABLE`.
- P1: Beide Availability-States fehlten, ihre Setter wurden weiter verwendet.
  Der erste Aufruf ausserhalb des `try` verhinderte bereits den API-Request.
  Die neue Coach-Auswahl verwendet `loadingMatchingScores`; der wiederhergestellte
  State veraendert weder deren Filter noch Intake- oder Slot-Regeln.

Geaendert: `app/api/intake-consent/route.js`, `app/page-client.jsx` und die
bestehenden Tests `tests/api/intakeConsentRoute.test.js` sowie
`tests/lib/healthDataConsentUi.test.js`. Security/Architecture dokumentieren den
neuen Zuordnungszeitpunkt. Keine Aenderung an `form-submit`, Draft-, Booking-,
Dashboard-, Mail- oder Billing-Routen, Matching-Helpern oder rechtlichen Texten.

## Datenschutz und Datenbankabhaengigkeiten

Vor Zuordnung bleiben explizite Annahme, Anfrage-ID, aktueller Booking-Token,
Coach-ID-Format, aktiver Token und unterstuetzte Textversion Pflicht.
Nur ein zur eigenen Anfrage oder noch nicht zugeordneter Consent wird geladen.
Der vorhandene `attachHealthDataConsent`-Helper setzt `request_id` nur mit
`id = consent.id AND request_id IS NULL AND revoked_at IS NULL`.
Eine konkurrierende fremde Zuordnung oder ein vorheriger Widerruf verhindert
das Update. Bei verlorener Race wird der aktuelle Datensatz erneut gelesen;
nur dieselbe aktive Zuordnung gilt als Erfolg. Anschliessend wird der aktive,
versionskonforme Token nochmals gelesen, bevor ein Empfaengernachweis entsteht.

Bereits verknuepfte Belege bleiben unveraendert. Wiederholung erzeugt keine
zweite Anfrage und uebertraegt keinen Consent auf eine andere Anfrage.
Empfaengernachweise bleiben wie bisher append-only: Wiederholung kann weitere
Nachweiszeilen erzeugen. Wiederholter finaler Submit kann wie im Release erneut
Mails ausloesen; globale Submit-/Mail-Idempotenz ist nicht Teil dieses Hotfixes.
Lookup, Zuordnung und Nachweis sind separate Datenbankoperationen, keine neue
Transaktion. Ein Widerruf nach dem letzten Read kann nicht transaktionsuebergreifend
ausgeschlossen werden; bestehende spaetere Gesundheits-Reads/Submits pruefen
die aktive Einwilligung erneut. Es wird keine Sperre ueber externe Calls gehalten.

Bestehende Tabellen: `anfragen` (SELECT) und `anfrage_health_data_consents`
(SELECT/UPDATE/INSERT) ueber serverseitige Service-Role. Deren Migration
`20261017000000_anfrage_health_data_consent.sql` definiert einen eindeutigen
`token_hash`, RLS und ausschliessliche Service-Role-Rechte. Kein neuer RPC,
Trigger, Index, Feld oder Policy erforderlich; **keine Migration erforderlich**.
Produktive Existenz/Rechte sind vor Freigabe betreiberseitig zu verifizieren.
Die drei neueren manuellen Datenbankreferenzen sind im Basiscommit nicht
enthalten; sie wurden im vorhandenen Entwicklungsarbeitsbaum nur gelesen,
nicht kopiert oder editiert. Generierte Maps bleiben unveraendert, da keine
Route, Tabelle oder Beziehung hinzukommt.

## Tests und Build

- Fokussierte Verarbeitung: 102 Tests in 5 Dateien bestanden unter Node 22.
- Gesamte Vitest-Suite: 57 Dateien, 673 Tests bestanden unter Node 22.
- Next.js 15.5.28 Production-Build erfolgreich unter Node 22: Kompilierung,
  Lint/Typpruefung, 15 statische Seiten und Build-Traces abgeschlossen.
- Installation erfolgte isoliert per `npm ci --ignore-scripts`; der
  Containerstandard Node 24 meldete dabei eine Engine-Warnung. Tests/Build
  wurden anschliessend mit der vorgesehenen Node-22-Version ausgefuehrt.
- Build lief in einer bereinigten Umgebung nur mit kuenstlichen Supabase-,
  Resend- und Domainwerten; keine Produktionskonfiguration verwendet.

Abgedeckt: Einwilligung vor Draft, Draft-Erstellung, Empfaengerfreigabe,
finaler Submit mit Themen, Situation oder beiden Scopes; bereits zugeordnete,
ungueltige, fehlende, widerrufene und fremde Belege; fehlende/falsche Booking-
Credentials; gleichzeitige eigene und konkurrierende fremde Zuordnungen;
Race mit Widerruf; Nachweisspeicherfehler und Retry; wiederholte/parallele
Finalisierung derselben Anfrage; Datenfreiheit von Drafts; Submit ohne sensible
Angaben; Formularfunktion in Proposal- und Booking-Modus; Availability-Funktion
mit aktivierter/deaktivierter Buchung und inaktivem Coach ohne Exceptions.

Die UI-Regressionen fuehren die tatsaechlichen Formularfunktionen in einer
isolierten JS-Umgebung aus; bestehende SSR-Tests pruefen das Rendering.
Supabase, Kalender, Conversation und Resend sind gemockt. Kein echter Browser-
E2E, kein echter PostgreSQL-Concurrencytest und keine Providerzustellung
nachgewiesen. Diese Grenzen sind kein Beleg fuer ein funktionierendes Production-
Deployment. Die zwei Funktionen/States erhalten ihre bestehenden UI-Vertraege.

## Bisherige Anfragen und lesende SQL-Pruefung

Skript: [intake-hotfix-readonly.sql](../sql/intake-hotfix-readonly.sql).
Nur SELECTs; manuell durch den Betreiber im Supabase SQL Editor auszufuehren.
Die ersten zwei Ergebnisse pruefen Tabellen und Felder. Bei fehlenden Objekten
nicht blind weitere Abfragen ausfuehren oder Migrationen nachholen.
Die weiteren Ergebnisse pruefen Service-Role-Rechte, taegliche Anlagezahlen
seit 01.12. inklusive Nulltagen, seit Deployment noch vorhandene Drafts,
Consent-Nachweise, Statusverteilung/-Widersprueche und 7/14/30-Tage-Fenster.
Die Recovery-Abfrage erfasst auch vor Deployment angelegte Drafts mit
spaeterer Aktivitaet. Nur technische Metadaten, Anzahl und Kontaktfeld-Praesenz;
keine Namen, Adressen, Freitexte oder Tokenwerte werden ausgegeben.

Aus dem Code folgt: Wenn der Draft bereits erfolgreich erstellt wurde und
die Empfaengerfreigabe scheitert, bleibt er erhalten; es wird nicht finalisiert
und an dieser Stelle nichts geloescht. Drafts enthalten bewusst keine Themen-
oder Situationsdaten. Diese Browserangaben sind aus dem neutralen Draft nicht
wiederherstellbar. Ohne erfolgreichen Draft-Insert kann gar kein Datensatz
vorliegen. Tatsachliche Zahl und Zuordnung fehlgeschlagener Produktionsversuche
sind ohne Betreiberergebnisse **NICHT VERIFIZIERT**. Unzugeordnete Consent-Hashes
lassen sich nicht zuverlaessig einer bestimmten Anfrage zuordnen.

`created_at` ist der Zeitpunkt der Zeilenanlage, nicht der spaeteren
Finalisierung. Taegliche Nicht-Drafts sind heutige Statusgruppen nach Anlagetag,
kein historischer Funnel. `privacy-notice`-Nachweise zeigen gespeicherte Belege,
nicht erfolgreichen End-to-End-Abschluss oder Mailzustellung; Wiederholungen
koennen deren Zeitpunkt aktualisieren. Kein automatisches Finalisieren,
Loeschen, Wiederherstellen von Gesundheitsdaten oder Anschreiben.

## Sicherer Merge- und Deploymentplan

1. Betreiber prueft die lesenden SQL-Ergebnisse, aktuelles Backup und
   Wiederherstellbarkeit; Ergebnisse nur aggregiert/redigiert weitergeben.
2. Reviewer prueft den ausschliesslichen Hotfix-Diff gegen `5c76fd7` sowie die
   bestehenden Datenschutz-, Kalender- und Billing-Invarianten. Variante A
   (umgesetzt): bestehender bedingter Helper vor Recipient-Freigabe, klein und
   migrationsfrei. Variante B: neue transaktionale RPC, staerkerer gemeinsamer
   Transaktionsrahmen, aber Migration und gesonderte Freigabe erforderlich.
   Fuer diesen eng begrenzten P0-Fix ist A die freigegebene minimale Loesung.
3. Nach gesonderter Commit-/Push-Freigabe nur die acht geaenderten Dateien
   committen; keine lokale `.next`-Ausgabe oder synthetischen Buildwerte
   uebernehmen. Vor Push pruefen, ob er ein automatisches Deployment ausloest;
   ohne Deployment-Freigabe nicht pushen.
4. Nicht-produktive Testumgebung muss ausschliesslich Test-Supabase,
   Testkalender und kontrollierte Testempfaenger verwenden. Browser-E2E mit
   Safari/Mobilgeraet: Grant, Coach-Auswahl, Draft, Recipient 200, Submit 200,
   Status `neu`, Adminanzeige, kontrollierte Mailannahme; beide Booking-Modi.
   Keine echten Coaches oder Klient:innen anschreiben.
5. Erst nach abschliessender menschlicher Freigabe gegen aktuelles `main`
   vergleichen. Ist `main` nicht mehr `5c76fd7`, Integration separat pruefen;
   nicht den schmutzigen Entwicklungsbranch mergen. PR/Merge nur fuer diesen
   Hotfix, CI erneut ausfuehren, Deploymentfreigabe separat erteilen.
6. Nach ausdruecklicher Production-Freigabe den tatsaechlich ausgerollten
   Commit verifizieren. Schreibender Produktionstest nur mit eigener Freigabe
   und kontrollierten Testempfaengern. Vercel `/api/intake-consent`,
   `/api/form-submit`, `/api/create-request-draft` auf 404/503 und
   `CONSENT_NOT_FOUND`, `CONSENT_UNAVAILABLE`, `RECIPIENT_CONSENT_UNAVAILABLE`,
   `HEALTH_DATA_CONSENT_UNAVAILABLE` pruefen; keine Bodies/Tokens exportieren.
7. Rollback bei Regression: nach Freigabe vorheriges Vercel-Deployment
   zuruecksetzen; keine Datenrueckmigration. `5c76fd7` stellt den bekannten
   Fehler wieder her, daher ggf. den zuvor geprueften `bdf6b714` bevorzugen.
   Entscheidung anhand aktueller Deployment-/Schema-Kompatibilitaet;
   vorhandene Drafts/Consents nicht loeschen oder umhaengen.

## Preview-Test nach Isolationsfreigabe

1. Preview-URL oben oeffnen und ueber Vercel SSO anmelden. Die Besitzerin bzw.
   der Besitzer des Vercel-Projekts muss vorab die Preview-Environment-Scope-
   Zuordnung zu Test-Supabase, Mail-Sink/abgeschaltetem Resend und Testkalender
   bestaetigen. Ohne diese Bestaetigung nicht absenden.
2. Proposal-Coach aus dem isolierten Testbestand waehlen; synthetischen Namen
   und `test@example.invalid` verwenden. Consent fuer Themen und/oder Situation
   erteilen, das Formular bis zum Ende fortsetzen und Submit ausloesen.
3. Erwartung: Draft wird angelegt, Recipient-Freigabe antwortet erfolgreich,
   Submit zeigt Erfolg und genau derselbe Testdatensatz wechselt auf `neu` und
   ist im Test-Admin-Dashboard sichtbar. Benachrichtigungen bleiben im Sink/
   abgeschaltet; keine echten Personen kontaktieren.
4. Optionaler Booking-Zweig nur mit explizitem Test-Coach und Testkalender;
   Proposal-Test allein darf keinen Google-Termin erzeugen. Danach in der
   Test-DB den Status und die Consent-Zuordnung lesen, keine produktiven Daten.
5. Testdokumentation enthaelt nur Commit, UTC-Zeitfenster, Route-Statuscodes
   und synthetische Test-IDs; keine Browser-Bodies, Tokens oder PII.

## Neues Systemwissen

Eine vor einer Anfrage erteilte Einwilligung muss vor einer Anfrage-gebundenen
Empfaengerfreigabe sicher zugeordnet sein. Ein spaeterer Submit-Helper kann
diesen vorherigen Gatefehler nicht korrigieren. SSR und gruenes Routing alleine
decken fehlende Effect-Setter nicht auf; ausfuehrbare Funktionsregressionen
ergaenzen deshalb die bestehenden Tests. Dieses lokal verifizierte Wissen ist
allgemein relevant und in Architecture/Security aktualisiert. Die produktive
Wiederherstellung ist nicht verifiziert und benoetigt Betreiberpruefung.

**ENTSCHEIDUNG ERFORDERLICH:** Commit/Push, Merge, Deployment, nicht-produktiver
Browser-/Provider-E2E und gegebenenfalls kontrollierter Produktionstest.

Der getrennte Vorschlag fuer ESLint, Playwright, Deployment-Gates,
Produktionsalarme und Abbrucherkennung liegt in
[intake-safety-controls-plan.md](./intake-safety-controls-plan.md). Er ist
nicht implementiert und keine Voraussetzung fuer diesen lokalen Hotfix.