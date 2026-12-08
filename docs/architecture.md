# Systemarchitektur

## Produktiver Datenfluss

Browser
→ Next.js Frontend
→ Next.js API Route
→ Supabase, Google Calendar oder Resend
→ Antwort an den Browser

## Next.js

Next.js enthält:

- öffentliche Formulare,
- Coach-Dashboard,
- Admin-Dashboard,
- API-Routen,
- Mailhandler,
- Terminlogik,
- Abrechnungsfunktionen.

## Supabase

Supabase enthält unter anderem:

- Anfragen,
- Sitzungen,
- Booking-Einstellungen,
- blockierte Zeiträume,
- Rollen,
- Teammitglieder.

## Google Calendar

Google Calendar enthält:

- längere Blöcke mit dem Titel `POISE VERFÜGBAR`,
- separate Erstgesprächstermine,
- separate Folgesitzungen.

## Resend

Resend versendet unter anderem:

- Anfragebestätigungen,
- Terminvorschläge,
- finale Terminbestätigungen,
- Coach-Benachrichtigungen.

Client-Link-Wiederherstellung verwendet einen persistenten Supabase-Outbox-
Workflow. `POST /api/client-link-recovery/request` validiert Eingaben und reiht
die Anfrage samt verschlüsseltem Recovery-Code ein, ohne Eignung oder
Datensatzexistenz abzufragen und ohne Resend aufzurufen. Der minütliche,
`CRON_SECRET`-geschützte Supabase-Cron-Job ruft
`/api/cron/client-link-recovery` über `pg_net` auf. Der Worker löst den
serverseitigen Datensatz ab, sendet nur an die gespeicherte Empfängeradresse
und bestätigt den Queue-Eintrag erst nach erfolgreicher Providerannahme.
Providerfehler werden mit Backoff erneut versucht; ein stabiler
Resend-Idempotency-Key schützt vor Doppelversand bei unklarem Ergebnis.
Queue-Payload wird nach Erfolg oder eindeutiger Nichtberechtigung entfernt.
Der Vercel-Hobby-Cron ist dafür nicht geeignet (höchstens ein Lauf pro Tag).
Die additive Recovery-Migration muss separat geprüft und freigegeben werden;
sie wird durch die Anwendung nicht automatisch ausgeführt. Vor Aktivierung
müssen `pg_cron` und `pg_net` verfügbar sein, das gemeinsame Cron-Secret in
Supabase Vault und Vercel eingerichtet und der Scheduler-Job manuell
konfiguriert werden. Supabase Free kann Projekte bei geringer Aktivität
pausieren und stellt keine automatischen Datenbankbackups bereit; ein
nachweisbarer Backup- und Restore-Prozess ist deshalb zusätzliche
Produktivvoraussetzung.

`POST /api/send-video-link` verwendet zuerst `anfragen.meeting_link_override`.
Ohne persönlichen Override lädt die Route den allgemeinen `meeting_link` aus
`therapist_booking_settings`, zugeordnet über `anfragen.assigned_therapist_id`
und `therapist_booking_settings.therapist_id` wie bei der Terminbestätigung.
Nur wenn kein Link verfügbar ist, antwortet sie mit `400 MISSING_VIDEO_LINK`.
Ein Fehler beim Laden der Einstellungen liefert stattdessen
`500 BOOKING_SETTINGS_LOAD_FAILED`; mit vorhandenem Override ist dieser
zusätzliche Datenbankzugriff nicht erforderlich.

Draft-Recovery-Tracking ist davon getrennt. Die Tabelle `anfragen` speichert
für neue Drafts optional `draft_recovery_consent`, den serverseitigen
Zeitpunkt, eine Consent-Version, die letzte beim Draft-Save bekannte Aktivität,
den letzten bekannten Formularschritt und `draft_reminder_sent_at`. Der tägliche
Cronjob `/api/reminders/send` prüft berechtigte Drafts (>48h Inaktivität) und
versendet genau eine neutrale Fortsetzungs-E-Mail mit sicherem Resume-Link
(`rid` + `token`). Erst nach erfolgreichem Versand wird `draft_reminder_sent_at`
in Supabase gesetzt. Dieser Consent ist keine Newsletter-Einwilligung.

Der aktuelle Draft-Save erfolgt beim Auswählen eines Coaches. Dadurch ist
`draft_last_activity_at` zunächst nur ein Checkpoint dieses bestehenden
Speichervorgangs und kein vollständiges Tastatur- oder Event-Tracking.

Draft-Saves mit bestehender Anfrage-ID dürfen ausschließlich Datensätze mit
aktuellem `status = "draft"` aktualisieren. Ein nicht-draft Datensatz wird mit
HTTP 409 (`REQUEST_ALREADY_FINALIZED`) abgelehnt; die Update-Abfrage bindet
zusätzlich den Draft-Status ein, damit ein paralleler Final-Submit nicht durch
einen verspäteten Draft-Save zurückgesetzt werden kann. Der Formularclient
blockiert Draft-Saves außerdem nach erfolgreichem Final-Submit.

## Getrennte Intake-Einwilligungen

Vor Themenauswahl und persönlichen Situationsangaben zeigt die App zwei
unabhängige, nicht vorausgewählte Einwilligungen. Die Themen-Einwilligung
erlaubt Speicherung und Scoreberechnung der ausgewählten Themen; ohne sie ist
eine Direktauswahl der Fachperson ohne Themen möglich. Die separate
Situations-Einwilligung ist erforderlich, bevor Freitext, Belastung, Verlauf,
Diagnose oder Ziele erfasst werden. Diese persönlichen Angaben beeinflussen
nicht die Reihenfolge der Fachpersonen.

`POST /api/intake-consent` erwartet für jede Einwilligung `accepted`, den
Scope und die passende Textversion. Der Server stellt jeweils einen zufälligen
Token aus; in `anfrage_health_data_consents` werden Token-Hash, Scope,
Textversion, Erteilungszeitpunkt und Anfragebezug gespeichert. Draft-Saves
enthalten weiterhin ausschließlich Kontakt-, Coach- und Organisationsdaten.
Der finale Submit verlangt zusätzlich getrennte AGB- und
Datenschutzhinweis-Versionen; sie werden in `anfrage_document_acceptances`
pro Anfrage und Dokumenttyp nachgewiesen.

Öffentliche Wiederaufnahme, Staff-Leseprojektion und `privacy_save_intake`
prüfen Topics und persönliche Daten getrennt. Bestehende kombinierte
Einwilligungen werden als `legacy_combined` geführt und nicht rückwirkend in
die neuen Scopes übertragen. Widerruf ist scope-spezifisch und löscht keine
bestehenden Inhalte. Newsletter-Anmeldungen über Klaviyo sind vorübergehend
deaktiviert.

Die additive Migration
`supabase/migrations/20261207000000_scoped_intake_consents.sql` ergänzt
`anfragen.themen` als `text[]`, wenn die Spalte fehlt, und erweitert die
Consent-Tabellen sowie P0-RPCs. Sie setzt die P0-Access-RPCs voraus. Die
Migration wurde ausschließlich gegen eine synthetische, netzwerklose,
wegwerfbare PostgreSQL-15-Instanz ausgeführt; sie wurde nicht auf Produktion
angewendet. P0-Phase-1 ist laut Referenz kein bestätigter Produktionsstand.

## Klaviyo

Newsletter-Anmeldungen über Poise Connect sind vorübergehend deaktiviert:
Das Anfrageformular und die Social-Landingpages bieten keine Anmeldung an;
`POST /api/klaviyo/subscribe` antwortet mit HTTP 410 und überträgt keine Daten.
Bestehende Kontakte und externe Klaviyo-Abläufe werden nicht verändert. Eine
spätere Integration erfordert eine separate Datenschutz- und DOI-Prüfung.

## sevDesk

sevDesk wird für Rechnungs- und Abrechnungsprozesse angebunden.

Historischer Stand vor der Stilllegung am 2026-10-11: Der Poise->Coach-Sync
"Alles zu sevDesk" speicherte zuerst den
bearbeiteten Entwurf und verwendet dessen frisch zurueckgelieferte
`coachInvoiceId` fuer beide Sync-Schritte. `/api/sevdesk/update-coach-invoice`
laedt ausschliesslich diesen `coach_invoices`-Draft und aktualisiert die
bestehende sevDesk Invoice ID ueber `POST /Invoice/Factory/saveInvoice`.
Neben `header`, `headText` und `footText` werden `deliveryDate`,
`deliveryDateUntil` und bei Quartalen `customerInternalNote` uebertragen.
Die offizielle [sevDesk OpenAPI-Spezifikation](https://api.sevdesk.de/openapi.yaml)
ordnet `customerInternalNote` dem Feld "Referenz/Bestellnummer" zu;
`Model_Invoice` dokumentiert `deliveryDate` als Date-Time-String und
`deliveryDateUntil` als Integer-Timestamp.

Der Zeitraum stammt aus gespeichertem `billing_mode`, `billing_year` und
dem relevanten `billing_quarter` beziehungsweise `billing_month`.
Monat, Quartal und Jahr verwenden inklusive Kalendertagsgrenzen in
`Europe/Vienna`: Q3 2026 bedeutet 01.07.2026 bis 30.09.2026, Referenz
"3. Quartal 2026". Beginn wird als ISO-Zeitpunkt und das Ende als
Unix-Sekunden des letzten Kalendertags um Wiener Mitternacht uebertragen.
Monats-/Jahresrechnungen behalten ihre bestehende sevDesk-Referenz.
Fehlende/ungueltige Perioden stoppen den Update-Aufruf mit HTTP 400;
es werden keine leeren Datumswerte gesendet. Ein erkennbares `service_period`
(Qn YYYY, n. Quartal YYYY, M/YYYY, YYYY oder deutscher/ISO-Datumsbereich)
muss zur strukturierten Periode passen. Freie redaktionelle Labels bleiben
zulaessig; aus ihnen wird kein anderer Zeitraum abgeleitet.

Die Metadaten-Erweiterung aendert weder Invoice ID noch Rechnungsnummer,
Rechnungsdatum, Kontakt/Empfaenger, Positionen, Preise, Steuerwerte oder Status.
Es findet keine Session-Neuberechnung, Neuanlage, Finalisierung oder Sendung
statt. Der anschliessende Positions-Sync bleibt unveraendert. Fehler eines
Teilschritts werden sicher bis zur UI weitergegeben; ohne beide erfolgreichen
Schritte gibt es keine Gesamt-Erfolgsmeldung und keinen Reload der Eingaben.
Die Schritte sind nicht atomar: Ein Metadaten-Update kann vor einem
Positionsfehler bereits erfolgt sein; der bestehende Synczeitpunkt ist kein
Nachweis einer vollstaendigen Gesamtuebertragung.

`tests/lib/coachInvoiceSevdeskSync.test.js` prueft mit Mocks Quartalsgrenzen,
Jahreswechsel, Schaltjahr/DST, Monats-/Jahresmodi, Periodenwidersprueche,
Draft-Datenquelle, erlaubte Update-Felder, Positionsaustausch, frische Save ID,
Fehlerweitergabe und Eingabeerhalt. Der separat beobachtete Kopftext-Sync-Fehler
ist durch diese Erweiterung nicht als behoben bestaetigt.

Die Poise→Coach-Rechnungserstellung verwendet ausschliesslich den gespeicherten
`coach_invoices`-Draft und ist eine aktive-Admin-Aktion. Vorher muss der Coach
das Quartal in `/api/therapist/quarter-release` ausdruecklich freigeben. Ein
versionierter Snapshot umfasst die relevanten `sessions`, Klienten-
Abrechnungsfelder, Coach-Steuerdaten und sevDesk-Kontaktzuordnung. Datenbank-
Trigger markieren die Freigabe nach abrechnungsrelevanten Aenderungen als
veraltet. Das Speichern/Rechnen eines Quartals-Drafts verlangt eine aktuelle
Freigabe und bindet deren Version. Die atomare RPC `reserve_coach_invoice_creation`
prueft Freigabe-Snapshot, Draft-Version und Draft-Zeitstempel vor dem externen
Schreibaufruf. Die nachfolgende Migration
`20261011000000_coach_invoice_creation_guards.sql` verwendet denselben
transaktionsgebundenen Advisory Lock fuer Reservierung, Coach-Freigabe und
abrechnungsrelevante Schreibwege. BEFORE-Trigger auf `sessions`, `anfragen`,
`therapist_invoice_settings` und `team_members` blockieren Aenderungen,
solange fuer den Coach eine Erstellung laeuft. Auch direkte Aenderungen an
`coach_quarter_releases` und Importe werden abgewiesen; Trigger decken diese
Schreibwege ab, statt sich auf die API-Routen zu verlassen. Der externe
HTTP-Aufruf liegt nicht in einer offenen Datenbanktransaktion. Ein Trigger
schuetzt ausserdem einen reservierten Rechnungsdraft vor parallelen
Aenderungen oder Loeschung.

Ein eigener Unique Index verhindert doppelte Quartals-Drafts je Coach,
Quartal und bestehendem Steuer-Bundle (`reverse_charge`/`normal_ust`); beide
Bundles bleiben fachlich getrennte Rechnungen. Vor der Indexanlage bricht die
Migration bei historischen Duplikaten ab, statt sie zu bereinigen. Admin-Saves
und Neuberechnungen verwenden `updated_at` als Compare-and-Swap-Version; ein
veralteter Stand wird mit Konflikt abgewiesen und muss neu geladen werden.
Berechnungsfehler fuer Sitzungen mit fehlendem, ungueltigem oder nicht
positivem Preis enthalten die Sitzungs-ID und blockieren Speichern,
Neuberechnung und Erstellung.

`POST /api/sevdesk/create-and-send-coach-invoice` erstellt ausschliesslich
einen sevDesk-Entwurf ueber `POST /Invoice/Factory/saveInvoice` mit Status
`100`. Es gibt keinen Aufruf zum Finalisieren oder Versenden. Positionen,
Summen, Poise-Steuerzuordnung, Zeitraum, Coach-/Kontaktzuordnung, E-Mail und
Rechnungsanschrift werden serverseitig gegen den gespeicherten Draft und die
aktuellen Sitzungsdaten geprueft. Der API-Pfadname bleibt aus
Kompatibilitaetsgruenden bestehen, seine Funktion sendet nicht. Die sevDesk-
Invoice-ID und eine eventuell vorlaeufige Entwurfsnummer werden gespeichert;
eine Poise-Nummer wird nicht zur endgueltigen sevDesk-Nummer erklaert.

Der GET-Aufruf desselben Pfads liest `GET /Invoice/{invoiceId}` und gibt
Statusfelder zur Anzeige zurueck. Er veraendert weder sevDesk noch die lokale
Rechnung. Unklare Erstellungsresultate werden als `creation_unknown` dauerhaft
fuer automatische Wiederholungen gesperrt. Bereits erstellte Drafts und
unklare/alte Sendestatus sperren Schreibaktionen. Die bisherigen Kopf- und
Positions-Sync-Routen sind serverseitig stillgelegt und antworten nach
Adminpruefung mit HTTP 409; es gibt dort keinen Provider-Schreibcode mehr.
Die berechnete-Bundle-Route `/api/sevdesk-export-coach-quarterly` antwortet
weiterhin mit HTTP 410.

Vor jedem sevDesk-POST fragt der Server `GET /Invoice` read-only fuer den
konfigurierten Coach-Kontakt ab. Der OpenAPI-Vertrag dokumentiert Filter fuer
Kontakt-ID und Kontakt-Objekttyp; die sevDesk-Tech-Info zu
[Pagination-Limits](https://tech.sevdesk.com/api_news/posts/2025_03_11-api_pagination_limits/)
bestaetigt `limit` bis 1000 und `offset`. Der Server liest alle Seiten bis zu
einer unvollstaendigen Seite; API-Fehler, unerwartete Antwortformen oder das
interne Seitenlimit blockieren fail-closed. Zeitraum-Kandidaten werden anhand der Rechnungsreferenz,
`customerInternalNote` und des Leistungszeitraums gesucht. Die Positions-API
`GET /Invoice/{invoiceId}/getPositions` unterscheidet ein bereits vorhandenes
eigenes Bundle von dem legitimen zweiten Bundle desselben Quartals. Kann ein
Fund nicht eindeutig dem anderen Bundle zugeordnet werden, bleibt die
Reservierung fuer manuelle Pruefung gesperrt. Die verwendeten List- und
Positionsabfragen sind ausschliesslich lesend.

HTTP 400/401/409, 5xx, Timeout,
Verbindungsabbruch, unlesbare Antwort oder Fehler beim Speichern der
Provider-Antwort gelten als unklar; es erfolgt kein Retry und der Status bleibt
fuer manuelle Abklaerung gesperrt. Duplicate-Scan-Fehler vor einem POST
blockieren ebenfalls fail-closed. Serverlogs enthalten Request-ID, Phase,
Status und Fehlercode, aber weder Request-/Rechnungsinhalte noch Tokens,
Kontaktangaben oder Sitzungsdaten.

`20261012000000_coach_invoice_link_guards.sql` wird nach 08/09/11 angewendet.
Die Migration veraendert keine historischen Rechnungszeilen. Ein neuer
BEFORE-Trigger friert mehrfach/ungeklaert verknuepfte Rechnungen sowie alle
bereits verknuepften Rechnungsdaten ein. Die zwei im manuellen Preflight
gemeldeten externen Konflikt-IDs bleiben ausdruecklich quarantiniert, auch
wenn spaeter nur eine Verknuepfung uebrig ist; Aufhebung ist ein separat
freizugebender Bereinigungsauftrag. `check_coach_invoice_link(uuid)` ist nur
fuer service_role ausfuehrbar. Fehlende RPC/Schemaobjekte sperren API-Schreibwege
fail-closed; lesendes Laden meldet einen nicht verfuegbaren Pruefstatus.

Neue externe Zuordnungen sind nur beim Uebergang creating -> created erlaubt.
Die RLS-geschuetzte Tabelle `coach_invoice_sevdesk_claims` sichert jede neue
externe ID per Primary Key und jede lokale Rechnungs-ID per Unique Constraint.
Der Trigger prueft zusaetzlich den unveraenderten Altbestand und reserviert
die Identitaet transaktionsgebunden. Claims verhindern parallele neue
Mehrfachverknuepfungen auch bei REPEATABLE READ. Es gibt weder automatisches
Backfill noch einen Unique Index auf dem konfliktbehafteten historischen
`coach_invoices.sevdesk_invoice_id`.

Der bestehende `coach_invoices_unique_idx` bleibt unveraendert. COALESCE-
Ausdruecke fuer irrelevante Periodenfelder sind nicht allein ein Blocker;
der Preflight markiert Expressions konservativ zur semantischen Pruefung.
Der zusaetzliche Quartals-Bundle-Index sichert weiterhin beide getrennten
Bundles. Eine laufende oder unklare Erstellung blockiert neue Reservierungen
fuer den gesamten Coach; die Bundles werden nacheinander verarbeitet.
Die Coach-Sperre wird vor dem Rechnungs-Zeilenlock erworben. HTTP-Aufrufe
finden weiterhin nach Commit statt.

Das normale Save akzeptiert keine Aenderung/Entfernung einer sevDesk-ID,
und verknuepfte Rechnungen sind read-only. Bei fehlgeschriebener Speicherung
nach Providererfolg bleibt die Operation gesperrt; die bekannte externe ID
wird nach Moeglichkeit in `sevdesk_creation_candidate_id` als geschuetzte
Wiederherstellungsmetadaten gesichert. `creation_unknown` kann nicht durch
normale Updates entsperrt werden. Alle Providerfehler bleiben konservativ
gesperrt; es gibt keine automatische Ruecksetzung bei 400/401.

Die zusaetzliche Migration
`supabase/migrations/20261009000000_coach_quarter_release.sql` enthaelt
Quartalsfreigaben, Snapshot-Invalidierung und atomare Erstellungsreservierung.
Sie wurde nicht auf Produktion oder Supabase angewendet. Die
vorhandene Migration `20261008000000_sevdesk_coach_invoice_send_state.sql`
enthaelt aeltere Sendestatus-Kompatibilitaet; ihr Anwendungsstand ist nicht
verifiziert. Der Livepfad bleibt standardmaessig geschlossen und benoetigt
`SEVDESK_COACH_INVOICE_LIVE_ENABLED`,
`SEVDESK_COACH_INVOICE_API_SCHEMA_CONFIRMED`, eine bestaetigte
`SEVDESK_COACH_INVOICE_TAX_CONFIG` und `SEVDESK_API_TOKEN`. Die konfigurierte
sevDesk-Systemversion wird read-only gegen `/Tools/bookkeepingSystemVersion`
geprueft. Fehlende Steuerdaten werden nicht als 0 % interpretiert. Die
zusaetzliche zwingende Servervariable `SEVDESK_COACH_INVOICE_TEST_COACH_ID`
erlaubt Neuanlagen nur fuer genau den explizit freigegebenen Canary-Coach.
Fehlt sie, ist die Funktion serverseitig deaktiviert; das Frontend ist keine
Sicherheitsgrenze. Eine Teamfreigabe erfordert eine spaetere bewusste
Konfigurations-/Codeaenderung und darf nicht durch Weglassen dieses Gates
entstehen. Die
Account-Vorlage kann das sichtbare sevDesk-Layout beeinflussen; die
Rechnungsvorlage uebermittelt unter anderem `header`, `headText`, `footText`
und Positionsnamen/-texte. Vor einer manuellen Finalisierung ist die gerenderte
sevDesk-Rechnung im Konto zu pruefen.

Sichere spaetere Inbetriebnahme: (1) beide Quartalsmigrationen und ihre
Voraussetzungen gegen das Zielschema pruefen; (2) Duplikate fuer den Index,
Freigaben und nicht verknuepfte sevDesk-Rechnungen read-only untersuchen;
(3) Wiederherstellung ueber gesicherten Datenbankstand und vorab geprueften
Forward-Fix festlegen, da diese Sperr-/Indexmigration keine automatische
Ruecknahme haben soll; (4) lokale Tests, Build, Schema- und Berechtigungspruefung
abschliessen; (5) zuerst Code mit stillgelegten Schreib-Syncs und deaktivierter
Erstellung deployen, dann Status-/Quarter-/Link-Migrationen 08/09/11/12
kontrolliert anwenden; der Zwischenzustand sperrt Coach-Abrechnung fail-closed
und erfordert ein angekuendigtes Wartungsfenster; (6) mit genau einem Test-Coach und Quartal
Freigabe, Admin-Korrektur und Status-100-Entwurf verifizieren; (7) Entwurf in
sevDesk manuell kontrollieren und Finalisierung/Versand manuell lassen; (8) erst
nach dokumentierter Abnahme das Team freischalten. Die Migrationen wurden
zusaetzlich in einer wegwerfbaren lokalen PostgreSQL-15-Datenbank mit
kuenstlichem Basisschema ausgefuehrt. Quell-/Freigabeschreibsperren, lokale
Bundle-Eindeutigkeit und zwei konkurrierende Reservierungsverbindungen wurden
dort geprueft. Produktivschema, Bestandsduplikate und reale sevDesk-Daten sind
weiterhin unverifiziert.

Migrationsbereitschaft (`app/lib/coachQuarterWorkflowReadiness.js`): Vor jeder
Workflow-Aktion prueft der Server rein lesend die neuen `coach_invoices`-Spalten
aus 08/09/12, die Tabelle `coach_quarter_releases` und
`check_coach_invoice_link(<Nil-UUID>) = 'missing'`. Fehlt eines davon, bleiben
`load-coach` (ohne Freigabe-/Linkstatus, `quarter_workflow_available=false`) und
das Coach-Dashboard (neutraler Hinweis, kein Freigabebutton) lesbar; Freigabe,
Speichern, Neuberechnung und sevDesk-Erstellung antworten serverseitig mit 503
`coach_quarter_workflow_unavailable`, ohne Schreibzugriff oder Providerkontakt.
Nur ein positives Ergebnis wird 60 Sekunden pro Serverinstanz gecacht. Der Code
ist dadurch vor den Migrationen deploybar; Buchungs-, Sitzungs- und
Kalenderpfade nutzen diese Objekte nicht.

`tests/lib/coachInvoiceSevdesk.test.js` und
`tests/api/sevdeskCoachInvoiceRoute.test.js` pruefen Erstellung, Freigabe-
Versionierung, unbekannte Provider-Ergebnisse und ausschliesslich lesende
Statusabfrage mit Mocks. Der isolierte PostgreSQL-Test belegt weder das
Produktivschema/RLS noch Konto-Kompatibilitaet oder das reale sevDesk-Layout.

## Kritische technische Regeln

- `POISE VERFÜGBAR` niemals in einen Kliententermin umwandeln.
- Einen gebuchten Termin als eigenes Google Event anlegen.
- Jeden belegten Zeitraum in `blocked_slots` speichern.
- Jede abrechenbare Sitzung in `sessions` speichern.
- Zeitwerte in UTC speichern.
- Zeitwerte für Nutzerinnen und Nutzer in `Europe/Vienna` anzeigen.
- Produktive Zugangsdaten niemals im Repository speichern.

## Coach-Abrechnung

`sessions` ist die führende Quelle für abrechenbare Coach-Sitzungen.
`anfragen.invoice_with_vat` beschreibt die Klientenart und bestimmt die
Provisionsbasis sowie das Bundle: Bei `true` wird die enthaltene Coach-USt mit
`therapist_invoice_settings.default_vat_rate` herausgerechnet; bei `false`
wird der Sessionpreis vollständig als Netto-Basis verwendet. Die Coach-Rate
ist nicht der USt-Satz der Poise-Rechnung.

Die semantischen Bundletypen `client_with_vat` und `client_without_vat` werden
über einen Adapter auf die bestehenden DB-Keys `reverse_charge` und
`normal_ust` abgebildet. Bestehende Werte und der Unique Index
`coach_invoices_unique_idx` bleiben unverändert.

Coach-Tax-Profile verwenden `business_country_code`, `vat_number` und
`default_vat_rate`. Für EU-Reverse-Charge ist eine manuelle Admin-Bestätigung
der UID erforderlich; bloße Eingabe reicht nicht. Eine Änderung von UID oder
steuerlichem Sitz löscht die Bestätigung. Österreichische Poise-Rechnungen
verwenden für beide Bundles 20 % USt. Das `client_without_vat`-Bundle erhält
20 % Poise-USt unabhängig vom Coach-Land oder einer UID-Bestätigung. Beim
`client_with_vat`-Bundle gilt für DE Reverse Charge nur mit manuell bestätigter
UID; fehlende oder unbestätigte UID führt zu `review_required`. AT erhält für
dieses Bundle 20 % Poise-USt. Andere Sitze als AT und DE werden nicht pauschal
als Reverse Charge behandelt und erfordern beim `client_with_vat`-Bundle Review.

Die Bundle-Tax-Entscheidung erhält ausdrücklich den semantischen Bundletyp.
Sie ist von der Provisionsbasis getrennt: `client_with_vat` verwendet den
Coach-USt-Satz zur Nettoermittlung, `client_without_vat` verwendet den vollen
Sessionpreis. Die daraus berechnete Poise-Steuer wird pro Bundle festgelegt.

Rechnungszeiträume werden als `Europe/Vienna`-Kalendertage bestimmt und für
Sessions-Abfragen in UTC-Grenzen umgerechnet. Die automatische Berechnung ist
die Ausgangsbasis. Ein gespeicherter Rechnungsentwurf ist der bearbeitbare
Arbeitsstand und wird niemals automatisch durch aktuelle Sessions
überschrieben. Load liefert den gespeicherten Entwurf und die aktuelle
Berechnung getrennt. Nur die ausdrückliche Admin-Aktion "Aus aktuellen
Sitzungen neu berechnen" ersetzt Positionen, Summen und automatisch abgeleitete
Steuerwerte im Entwurf; redaktionelle Rechnungsfelder bleiben erhalten.

Der bestehende Unique Index verhindert einen zweiten Entwurf für denselben
Coach, Zeitraum und gespeicherten Bundle-Key. Neue Periodenschlüssel setzen
nicht relevante Quartals-/Monatsfelder auf `NULL`; Legacy-Suchen ignorieren
diese irrelevanten Felder. Mehrere passende historische Zeilen blockieren
Änderungen statt eine Rechnung auszuwählen. Einzel-Tagesrechnungen sind mit dem
bestehenden Schlüssel ohne `billing_date` nicht eindeutig persistierbar und
bleiben für Save und Export gesperrt.

Der gespeicherte Entwurf bleibt die Datenquelle des bestehenden sevDesk-Draft-
Syncs. Der PDF-Export verwendet den bearbeiteten UI-Arbeitsstand; der separate
Dashboard-Erstellungsexport verwendet aktuelle Abrechnungsbundles. Diese
Pfade sind nicht mit einer erneuten Berechnung des gespeicherten Drafts
gleichzusetzen.

## Aktueller Systemzuschnitt

Die öffentliche Website und die Poise-Connect-App sind getrennte Systeme.

```text
mypoise.de
	WordPress auf Raidboxes mit Elementor
	bestehende Team- und Coach-Detailseiten
	zukünftig: [poise_team] WordPress-Plugin
			 │ serverseitiger wp_remote_get
			 ▼
app.mypoise.de/api/public-team-members
			 │
			 ▼
Poise Connect: Next.js, Supabase, Google Calendar, Resend, Klaviyo, sevDesk
```

WordPress bleibt führend für öffentliche Seiten, Detailseiten, SEO und
Darstellung. Poise Connect ist führend für App-Workflows und liefert der
Website ausschließlich den explizit freigegebenen Public-Datenvertrag. Es gibt
keine produktive Next.js-Teamseite unter `app.mypoise.de/team`.

Poise Connect kann zusätzlich explizite Social-Landingpages für
Instagram-/Social-Media-Conversion enthalten. Diese Seiten sind nicht als
SEO-Ersatz für WordPress gedacht, bleiben bewusst `noindex, follow` und nutzen
eine zentrale Topic-Konfiguration mit `landingTopic` als feinem Content-Key und
`parentTopic` als Verbindung zur bestehenden Matching-Taxonomie.

### WordPress-Integration (geplant, nicht Bestandteil dieses Repositories)

Das spätere WordPress-Plugin `poise-team` soll einen `[poise_team]`-Shortcode
bereitstellen. Elementor bindet ihn über ein Shortcode-Widget ein. Das Plugin
holt Daten serverseitig von `https://app.mypoise.de/api/public-team-members`.
Dadurch ist kein Browser-CORS erforderlich und es sollen keine CORS-Header
allein für WordPress ergänzt werden.

V1-Plugin-Verhalten:

- WordPress-Transient mit ungefähr zehn Minuten TTL und Last-known-good-Fallback
- Themen: OR innerhalb der Gruppe
- Ausbildungen: OR innerhalb der Gruppe
- Themen und Ausbildungen: AND zwischen Gruppen
- vorhandene WordPress-Detailseiten werden über Post Meta `poise_coach_id` auf
	die API-Coach-ID abgebildet; URLs werden nicht in Poise Connect dupliziert
- WordPress implementiert sein eigenes Video-Modal mit derselben `video`-URL

## Team- und Profilarchitektur

### Drei Datenebenen

`teamData` in `app/lib/teamData.js` ist ein statischer Fallback- und
Matchingbestand. Es enthält insbesondere Coach-ID, Bild, allgemeines
Vorstellungsvideo, statische Profilgrunddaten, `qualificationLevel`,
Fallback-Themenscores und Legacy-/Formulardaten.

Supabase ist führend für laufende Dashboard- und Betriebsdaten in
`team_members` und `therapist_booking_settings`. Dashboard-Änderungen erzeugen
keinen Git-Commit. Sie werden dynamisch gelesen und dürfen nicht durch die
Annahme ersetzt werden, `teamData` sei alleinige Source of Truth.

Das Anfrageformular kombiniert drei Verträge:

```text
teamData
	+ /api/form-team-members       (dynamische Profil-Overrides)
	+ /api/public-availability    (Intake, Matching-Scores, Booking-Status)
```

`/api/form-team-members` ersetzt nur vorhandene dynamische Werte über
`mergeFormTeamMembers`. Es liefert Name, Profilrolle, Kurzprofil, Keywords,
Profil-Calendar-Mode, Preise, Paarcoaching und Proposal-Zeitgrenzen. Statische
Matchingfelder wie `qualificationLevel` und Fallback-Scores bleiben erhalten.

Die tatsächlichen ersten E-Mails (Booking: `/api/booking/book`, Proposal:
`/api/form-submit`) ergänzen die Kostenkommunikation über
`loadPublishedCoachingCosts` und `coachingCosts`. Beide Anfrage-Vorlagen enthalten
den Hinweis, damit er auch bei einer Abweichung zwischen dynamischem
Formular-Calendar-Mode und statischem Mail-Selektor vorhanden ist; die
Anfrage-Mail nach einer Booking-Bestätigung wiederholt diese Information.
Die serverseitige Preisauflösung
nutzt dieselben `toFormTeamMember`-/`mergeFormTeamMembers`-Helper wie das Formular:
`team_members.profile_preis_std`/`profile_preis_ermaessigt` beziehungsweise
`paarcoaching_preis`/`paarcoaching_dauer_min` überschreiben die vorhandenen
`teamData`-Werte, sofern sie nicht `null` sind. `anfragen.honorar_klient` ist
ausdrücklich keine Quelle für diese frühe Tarifinformation.

Die ersten Mails nennen das kostenlose 30-minütige Erstgespräch, die freie
Entscheidung beider Seiten über eine Fortsetzung, kostenpflichtige Folgesitzungen
und den veröffentlichten Tarif (Einzel: 60 Minuten, optional ermäßigt; Paar:
veröffentlichte Dauer und Preis). Formular und Mails schließen eine
Krankenkassenübernahme ausdrücklich aus. Fehlen nach der bestehenden
Fallback-Auflösung ein positiver Pflichtpreis oder die Paar-Sitzungsdauer,
stoppt die jeweilige API vor Buchungs-/Anfrageschreibzugriffen und Versand mit
HTTP 500 (`PUBLISHED_COACH_PRICE_MISSING`). Ein Preis-Lesefehler stoppt ebenfalls
mit `PUBLISHED_COACH_PRICES_LOAD_FAILED`; es wird nicht still auf möglicherweise
veraltete Preise zurückgefallen. Ein fehlender ermäßigter Tarif ist zulässig.

Versandreihenfolge, Betreff, Kalenderlogik, individuelle Honorare und Abrechnung
bleiben unverändert. Insbesondere bleibt die separate Booking-Inkonsistenz
(`draft` → `termin_bestaetigt` → `neu`, Bestätigung vor Anfrage-Mail) bestehen.

`/api/public-team-members` ist bewusst kein Formularvertrag. Er ist die
whitelisted Website-Bridge für WordPress.

### Source-of-Truth-Matrix

| Feld oder Konzept | Fachliche Bedeutung | Führende Quelle und Speicherort | Wichtige Consumer | Öffentlich |
| --- | --- | --- | --- | --- |
| `active` | Teammitglied ist im System aktiv | `team_members.active` | Availability, Admin-Weiterleitung, Public Directory | Nein |
| `available_for_intake` | Nimmt neue Klient:innen an | `team_members.available_for_intake` | Availability, Admin-Weiterleitung, Public Directory | Nur als serverseitiger Filter |
| Systemrolle `role` | Autorisierung, z. B. `admin` oder `therapist` | `team_members.role` | Dashboard- und Admin-APIs | Nein |
| Profilrolle | Öffentliche berufliche Beschreibung | `team_members.profile_role`, Fallback `teamData.role` | Formular, Public Directory | Ja, als `role` |
| `qualificationLevel` | internes Qualification-Rankingsignal | `teamData.qualificationLevel` | aktiver Formular-Matcher | Nein |
| Matching-Scores | dynamische Coach-Themeneignung | `team_members.matching_scores`, Fallback `teamData.scores` | Formularmatching, Public-Topic-Ableitung | Nur abgeleitete Topic-Keys |
| Coach-Bild | öffentliches Profilbild | `teamData.image` | Formular, Public Directory | Ja |
| Coach-Video | allgemeines Vorstellungsvideo | `teamData.video` | Formular, Public Directory, spätere WordPress-Karte | Ja |
| Kurzprofil | öffentliche Kurzbeschreibung | `team_members.profile_short`, Fallback `teamData.short` | Formular, Public Directory | Ja |
| Calendar Mode | Prozessart `proposal`, `booking` oder `ics` | `team_members.profile_calendar_mode`, Fallback `teamData.calendar_mode` | Formular | Nein |
| `booking_enabled` | Booking ist für einen Coach aktiviert | `therapist_booking_settings.booking_enabled` | Availability, Slot-APIs | Nein |
| Proposal-Zeitgrenzen | grober UX-Hinweis für Proposal-Termine | `team_members.proposal_earliest_time` / `proposal_latest_time` | Formular | Nein |
| Strukturierte Zeitpräferenz | frühe grobe Präferenz der Klient:in | `anfragen.structured_time_preference` | Resume, Coach-Auswahl, Proposal-Hinweis | Nein |
| Standard-/ermäßigter Preis | Preisangabe im Formular | `team_members.profile_preis_std` / `profile_preis_ermaessigt`, Fallback `teamData` | Formular | Nein |
| Paarcoaching, Preis, Dauer | Paarcoaching-Angebot | `team_members.paarcoaching`, `paarcoaching_preis`, `paarcoaching_dauer_min` | Formular | Nein |
| `selected_calendar_id` | technischer Google-Kalender | `therapist_booking_settings.selected_calendar_id` | Booking, Proposal, Sessions | Nein |

## Public- und Private-API-Grenze

### `/api/public-team-members`

Diese unauthentifizierte Route ist der einzige vorgesehene Website-Vertrag. Sie
fragt `team_members` serverseitig mit `active = true` und
`available_for_intake = true` ab und wendet zusätzlich die defensive
Testprofil-Erkennung aus `publicCoachDirectory` an.

Der Response ist explizit auf folgende Felder begrenzt:

```text
members: id, name, role, educationCategories, short, image, video, topics,
topicRelevance, requestUrl
topicLabels: { topicKey: öffentliche Themenbezeichnung }
```

`requestUrl` ist eine absolute URL zu `https://app.mypoise.de/` mit der
bestehenden `therapist`-Query-Vorauswahl. Nicht ausgegeben werden
`qualificationLevel`, numerische Scores, `matching_scores`, E-Mail, ICS,
Calendar Mode, Booking-/Proposal-Daten, Preise, Sessions, Rechnungen oder
interne Statusdaten.

`topicRelevance` ist eine reduzierte öffentliche Ableitung der positiven
Themenwerte. Sie verwendet ausschließlich gültige Keys aus
`app/lib/matchingTopics.js`, bevorzugt `team_members.matching_scores` und fällt
auf `teamData.scores` zurück. Das Feld dient ausschließlich dem sanften
öffentlichen Themenranking; es enthält keine Qualification-, Diagnose-,
Leidensdruck- oder Gesamtscores und wird nicht als Qualitätsrangliste
dargestellt.

`topicLabels` ist eine additive Vertragserweiterung: das vollständige
öffentliche Themenwörterbuch (interner Themenschlüssel → freigegebene
öffentliche Bezeichnung), direkt abgeleitet aus `app/lib/matchingTopics.js`
(`MATCHING_TOPIC_LABELS`). Es enthält ausschließlich die 13 Schlüssel/Labels
und keine personenbezogenen Daten, Scores oder Gewichtungen. Bestehende
Verbraucher, die nur `members` lesen, bleiben unverändert funktionsfähig;
das WordPress-Plugin `poise-team` nutzt `topicLabels` ab v1.3.0 als primäre
Quelle der Filter- und Überschriftenbeschriftungen (lokale Fallback-Map im
Plugin).

### Formularverträge

`/api/form-team-members` ist ein schlanker, formularspezifischer
Profil-Override-Vertrag. Er darf nicht als WordPress- oder allgemeiner
Public-Directory-Vertrag wiederverwendet werden.

`/api/public-availability` wird vom unauthentifizierten Anfrageformular für
`active`, `available_for_intake`, `matching_scores` und `booking_enabled`
verwendet. Sein breiterer Response ist historischer Formularbedarf und nicht
für WordPress bestimmt.

## Themen- und Matchingarchitektur

`app/lib/matchingTopics.js` ist die zentrale Definition der fachlichen
Themenkeys, Labels und Beschreibungen. Anfrageformular und Public Directory
verwenden dieselbe Liste. Es darf keine zweite Website-Themenliste entstehen.

Positive Matching-Scores bedeuten Themenpassung. Für das Public Directory wird
ein Coach einem Topic zugeordnet, wenn der wirksame Score größer als null ist;
die Zahl selbst bleibt privat.

### Aktiver Formularmatcher

Der produktiv aktive Matcher liegt in `app/page-client.jsx` im `matchedTeam`
`useMemo`:

1. summiert Scores für ausgewählte Themen,
2. fügt einen rollenbasierten Themenbonus hinzu,
3. berechnet einen dynamisch gewichteten Qualification-Bonus,
4. filtert bei ausgewählten Themen strikt auf `_themeScore > 0`,
5. sortiert nach dem finalen Score.

Themenpassung ist damit Eligibility-Gate. Qualification kann einen Coach ohne
positives Themenmatch nicht sichtbar machen.

`app/lib/qualificationBonus.js` ist die zentrale reine Helper-Implementierung
für Qualification-Bonus, Themenprüfung und Finalscore. Das ältere
`app/lib/matchTeamMembers.js` ist ein Legacy-Text-/Keyword-Helper und nicht der
aktive Anfrageformularpfad. Es nutzt zumindest dieselbe Richtung des
Qualification-Bonus, bleibt aber ein Risiko für zukünftige Drift.

### Qualification Phase 1

`qualificationLevel` ist ein internes Ranking-Signal mit folgender Richtung:

| Level | Basisbonus |
| --- | --- |
| 1 | 2.0 |
| 2 | 1.5 |
| 3 | 1.0 |
| 4 | 0.5 |
| 5 | 0.0 |

### Qualification Phase 2

Der Basisbonus wird mit `getQualificationWeight` gewichtet:

| Leidensdruck | Gewicht |
| --- | --- |
| niedrig | 0.5 |
| mittel oder unbekannt | 1.0 |
| hoch | 1.5 |
| sehr hoch | 2.0 |

`diagnose = ja` addiert `0.5`; `nein`, fehlende oder unbekannte Werte addieren
null. Der maximale Qualification-Bonus ist daher `2.0 × 2.5 = 5.0`. Diese
Gewichtung verändert nur das Ranking innerhalb geeigneter Coaches, nie das
Themen-Gate.

## Future Architecture – Coach Knowledge Base

### Status und Zielbild

Die Coach Knowledge Base, Arbeitstitel „Vorstellungsgespräch 2.0“, ist ein
Produkt- und Architekturkonzept für eine spätere Ausbaustufe. Sie ist noch
nicht implementiert und verändert die aktuelle Matching-Architektur nicht.

Poise soll Coaches langfristig zusätzlich zu Themen-Scores,
`qualificationLevel`, Leidensdruck, Diagnose und Verfügbarkeit über ausdrücklich
bestätigte qualitative Informationen kennen: Arbeitsweise und Haltung je
Themenfeld, Methoden und Übungen, typische Anliegen und besondere Passung
sowie Grenzen und Kriterien für Weitervermittlung. Die fachliche Einheit soll
Coach x Themenfeld sein; der allgemeine Coach-Kurztext (`short`) bleibt davon
getrennt.

### Erhebung und Freigabe

Bevorzugt wird ein strukturiertes Coach-Interview mit Einwilligung zur Audio-
oder Videoaufzeichnung. Der geplante Ablauf ist:

```text
Interview oder kurze Sprachnachricht
	-> Transkript
	-> KI strukturiert die Aussagen
	-> Coach prüft und korrigiert
	-> Coach gibt die Inhalte ausdrücklich frei
	-> freigegebene strukturierte Knowledge Base
```

Spätere Aktualisierung, Korrektur und Rücknahme müssen möglich sein. Audio,
Video und Transkript sind Rohmaterial und werden nicht ungefiltert für Website
oder Matching verwendet. Eine KI-Zusammenfassung ist erst nach Prüfung und
Freigabe fachlich nutzbar.

### Öffentliche und interne Ebene

Die Wissensbasis muss zwei klar getrennte Ebenen unterstützen:

- **Öffentlich:** `public_topic_description` kann bei einem ausgewählten
	Themenfilter auf der Website erscheinen.
- **Intern:** Arbeitsweise, Methoden, Übungen, bevorzugte Fälle, Grenzen und
	Weitervermittlungskriterien können später für interne qualitative
	Matching-Unterstützung genutzt werden, ohne öffentlich angezeigt zu werden.

Perspektivischer Website-Fallback:

```text
kein Themenfilter
	-> allgemeiner short-Text

Themenfilter ausgewählt und public_topic_description vorhanden
	-> themenspezifische Beschreibung

Themenfilter ausgewählt, aber keine public_topic_description vorhanden
	-> Fallback auf allgemeinen short-Text
```

Die bestehende Public-API-Whitelist bleibt verbindlich. Interne
Matching-Informationen, Rohmaterial, Scores und Freigabemetadaten dürfen nicht
versehentlich in den Website-Vertrag gelangen.

### Spätere Nutzung im Matching

Das bestehende deterministische Matching bleibt der fachliche Rahmen. Die
heutigen Signale werden weder ersetzt noch durch eine KI-Entscheidung
überschrieben:

```text
freies Klientenanliegen
	-> Themen und Bedürfnisse
	-> bestehendes regelbasiertes Matching
	+  freigegebene Coach Knowledge Base
	-> qualitative Zusatzpassung und differenziertere Reihenfolge
```

Denkbare spätere Formen sind strukturierte Subkriterien pro Coach/Thema,
manuell gepflegte Tags, Embeddings oder semantische Suche sowie ein
LLM-gestützter Vergleich. Keine dieser Formen ist festgelegt oder
implementiert. Die KI darf differenzieren, aber allein keine Eignung,
Kompetenz oder Weitervermittlung ableiten.

### Konzeptionelle Datenstruktur

Noch ohne Festlegung und ohne Migration ist eine eigene Coach-x-Thema-Struktur
vorzusehen, nicht nur ein einzelnes JSON-Feld:

```text
coach_topic_knowledge
	coach_id
	topic_key
	public_description
	approach
	methods
	exercises
	preferred_cases
	boundaries
	approved_at
	updated_at
```

Die konkrete Tabelle, Versionierung, Rollenfreigabe und Speicherung müssen in
einem späteren, ausdrücklich freigegebenen Architektur- und Datenschutz-Task
entschieden werden.

### KI-Guardrails und Governance

- KI darf keine Arbeitsweisen, Methoden, Kompetenzen, Passungen oder Grenzen
	eines Coaches erfinden oder stillschweigend inferieren.
- Für Website, Matching und Empfehlungen dürfen nur explizit vom Coach
	bestätigte und freigegebene Inhalte verwendet werden.
- Rohaufnahmen und Transkripte sind von der fachlichen Source of Truth zu
	trennen.
- Aufnahmen erfolgen nur mit Einwilligung.
- Keine Klientendaten, Diagnosen oder Gesprächsnotizen in Coach-Profilen oder
	Interviewmaterialien der Knowledge Base speichern.
- Öffentliche und interne Informationen müssen technisch und organisatorisch
	getrennt bleiben.
- Freigegebene Inhalte müssen aktualisierbar und widerrufbar sein.

Dieses Konzept ist **Future Architecture / Product Concept**. Es umfasst
keine aktuelle API, keine Datenbankmigration, keine Änderung am Matching und
keine Implementierung.

## Future Architecture – Poise Messaging V1 / Request Conversations

### Status, Zweck und Umfang

Poise Messaging V1 ist eine geplante Request-basierte Kommunikationsarchitektur.
Sie ist nicht implementiert und darf bestehende Proposal-, Booking-, Kalender-,
Safety- oder Abrechnungsabläufe nicht umgehen. Sie dient nur organisatorischer
Kommunikation wie Terminfindung, Terminänderungen und kurzen Rückfragen; sie ist
kein Therapiechat, Krisenkanal, Notfallsystem oder Klientenportal.

Coach-Nachrichten werden im Dashboard verfasst, an die normale Mailbox der
Klientin oder des Klienten versendet und dort beantwortet. Klient:innen benötigen
keinen Poise-Login und keinen eigenen Chat.

```text
Coach Dashboard
	-> Poise API -> request_messages -> E-Mail-Provider -> Klient:innen-Mailbox
	<- Reply-Alias <- Inbound-Provider <- signierter Webhook <- Poise API
	<- request_messages <- Coach Dashboard
```

### Bestehender Mailstand und Provider

Resend ist heute ausschließlich für Outbound-E-Mails in Request-, Proposal-,
Booking-, Reminder- und Coach-Benachrichtigungsrouten eingesetzt. Die From-
Adresse ist überwiegend `Poise <noreply@mypoise.de>`; die bestehende persönliche
Nachrichtenroute setzt Reply-To auf die Coach-Adresse und speichert keinen
Verlauf. Es gibt aktuell keine Conversation-/Message-Tabellen, keine Inbound-
Route, keinen Receiving-Webhook und keine Header-basierte Thread-Zuordnung.

Resend bietet laut Provider-Dokumentation Inbound-Empfang für verifizierte
Domains, Receiving-Webhooks und den Abruf von Text, HTML und Headers. Ob der
bestehende Account und die Domainverwaltung dafür freigegeben sind, ist im
Repository nicht verifizierbar. Das ist eine spätere Infrastrukturentscheidung,
keine bestehende Projektfunktion.

### Request als Einheit und Conversation-Erstellung

Eine Conversation gehört zu `anfragen.id`, nicht nur zu einem Coach. Sie entsteht
erst nach einer eindeutigen und serverseitig gespeicherten Coach-Zuordnung über
`assigned_therapist_id`. Eine unverbindliche Liste in `admin_therapeuten` darf
nie eine Conversation, Kontaktfreigabe oder Reply-Adresse erzeugen.

Geeignete spätere Erzeugungspunkte sind der Abschluss eines eindeutig
zugeordneten Formular-/Draft-Flows sowie die endgültige Zuweisung bei Proposal-
Bestätigung oder Booking. Die konkrete Aktivierungsregel für Booking ist zu
entscheiden: Empfehlung ist ab bestätigter Buchung, weil dort die Zuordnung und
der organisatorische Bedarf eindeutig sind. Proposal-Messaging darf nach
eindeutiger Zuordnung ergänzend nachfassen, bestätigt Termine aber weiterhin nur
über den bestehenden Proposal-Flow.

Bei Handover oder Coach-Wechsel ist keine automatische Verlaufsfreigabe zulässig.
Zu entscheiden sind: neue Conversation, Zugriff ab Übergabe oder gezielte
Admin-Freigabe des bisherigen Verlaufs. Empfehlung: standardmäßig neue
Conversation oder Zugriff ab Übergabe, da der alte Verlauf sensible Inhalte
enthalten kann.

### Konzeptionelles Datenmodell

Noch ohne Migration sind zwei getrennte Tabellen vorzusehen:

```text
request_conversations
	id, request_id, therapist_id, client_email_snapshot
	reply_token_hash, reply_alias, status, created_at, updated_at, closed_at

request_messages
	id, conversation_id, direction, sender_type
	from_email, to_email, subject, body_text
	provider_message_id, in_reply_to, created_at, read_at, delivery_status
```

`request_id` referenziert `anfragen.id`. Der Server bestimmt Empfängeradresse,
zugehörigen Coach und Reply-Alias aus Conversation und Anfrage; der Client darf
nie eine freie `to_email` übermitteln. Für Inbound-Deduplizierung ist eine
eindeutige Provider-Message-ID erforderlich. Technische Audit-Ereignisse wie
send, failed, inbound received und closed dürfen gespeichert werden, aber nie
Nachrichtenkörper in Serverlogs.

### Reply-Alias, Domain und Threading

Jede Conversation benötigt einen nicht erratbaren Alias wie
`r-<opaque-token>@reply.mypoise.de`. Der Token muss mit einem kryptografisch
sicheren Zufallsgenerator erstellt werden, mindestens 128 Bit Entropie besitzen,
nur gehasht gespeichert werden und bei Abschluss, Handover oder Missbrauch
widerrufbar beziehungsweise rotierbar sein. Der lokale Teil darf keine
vorhersagbare Anfrage-ID enthalten.

`reply.mypoise.de` kann als getrennte Subdomain betrieben werden. Dafür sind
Provider-spezifische Receiving-/MX-DNS-Einträge, Domainverifikation und ein
signierter Receiving-Webhook erforderlich. SPF, DKIM und DMARC für den
Outbound-Absender müssen getrennt geprüft werden; Auswirkungen auf bestehende
Domainverwaltung, Checkdomain oder mailbox.org sind nicht aus dem Repository
ableitbar und vor Umsetzung zu klären.

Outbound-Nachrichten sollen Provider-Message-ID, `In-Reply-To`, `References` und
einen stabilen Subject-Stamm verwenden, soweit Resend dies unterstützt. Das
verbessert E-Mail-Threading, ersetzt aber nicht die Alias-/Token-Zuordnung.

### Inbound, Datenschutz und Berechtigungen

Der Webhook akzeptiert nur gültig signierte Provider-Events, prüft Replay-Schutz,
dedupliziert per Event- und Provider-Message-ID, begrenzt Requests und verarbeitet
idempotent. Der Alias ist nur ein Routinghinweis: Der erwartete Absender wird mit
dem gespeicherten Client-E-Mail-Snapshot verglichen. Abweichende From-Adressen,
Weiterleitungen oder Aliasse müssen in einen sicheren Prüfstatus fallen und
dürfen nicht automatisch als Klientennachricht veröffentlicht werden.

V1 speichert als Source den Plaintext-Body und rendert kein rohes HTML. Der
vollständige Plaintext ist zunächst robuster als fehleranfälliges Entfernen
zitierter Antworten; eine spätere Quoted-Reply-Heuristik darf nur eine Anzeige-
Optimierung sein, nie Datenverlust verursachen. Anhänge werden in V1 weder
gespeichert noch zugänglich gemacht; sie werden verworfen und gegebenenfalls als
technischer Hinweis behandelt.

RLS muss Coach-Zugriff auf Conversations und Messages strikt auf den aktuell
berechtigten `therapist_id` begrenzen. Klient:innen erhalten keinen Datenbank-
oder API-Zugriff. Inbound-Verarbeitung erfolgt serverseitig privilegiert,
authentifiziert aber niemals über einen Client-Request. Admin-Sichtbarkeit ist
offen: volle Einsicht, Metadaten mit Support-Eskalation oder kein Standardzugriff
sind getrennt gegen Datenschutz und Supportbedarf zu entscheiden.

Nachrichten können Gesundheitsdaten enthalten. Vor Umsetzung sind Zugriff,
RLS, Backups, Retention, Export, Löschung und Support-Zugriff datenschutzrechtlich
zu entscheiden. Mögliche Retention-Strategien sind Löschen, Anonymisieren oder
befristete Aufbewahrung nach Abschluss; keine Frist wird hier festgelegt.

### Dashboard, Zustellung und Umsetzung

Der spätere Coach-Bereich gehört an eine berechtigte Anfrage in
`DashboardFull.jsx`: chronologischer ruhiger Verlauf, Absender, Zeit, gelesen/
ungelesen und Composer. Bei Inbound erhält der Coach eine bestehende
E-Mail-Benachrichtigung mit minimalem sicherem Preview und Dashboard-Link.
Unreads benötigen `read_at` und einen Count; mindestens Provider-Ablehnung oder
Sendefehler muss sichtbar sein. Automatische Follow-ups und editierbare Templates
sind spätere Komfortfunktionen, keine V1-Pflicht.

Empfohlene Umsetzungsphasen nach Freigabe:

1. Datenschutz-, Retention-, Handover- und Admin-Sichtbarkeitsentscheidung.
2. Schema, RLS, serverseitige Conversation-Erstellung und Outbound mit
	 Reply-Alias sowie Sendefehlerstatus.
3. Receiving-Domain, DNS, signierter Inbound-Webhook und Idempotenz.
4. Dashboard-Verlauf, Composer, Unread und Coach-Benachrichtigung.
5. Delivery-Events, Support-Audit und optionale Follow-up-/Template-Funktionen.

Dieses Konzept umfasst keine aktuelle Migration, API-Route, Resend-Konfiguration,
DNS-Änderung, Webhook, UI oder Deployment. **ENTSCHEIDUNG ERFORDERLICH:**
Handover-Sichtbarkeit, Admin-Einsicht, Retention, zulässige Aktivierungszeitpunkte
und Infrastruktur-/Domainverantwortung.

### Beschlossene V1-Leitplanken

- **Admin-Zugriff:** Autorisierte Poise-Admins haben technisch vollständige
	Inhaltseinsicht für Support, Qualitätssicherung, Vermittlungsabwicklung und
	Problemklärung. Die normale Admin-UI zeigt zunächst Metadaten wie Coach,
	Klient:in, Anzahl Nachrichten, letzte Aktivität und Ungelesenstatus; Inhalte
	öffnen sich erst durch eine bewusste Aktion. Admin-Inhaltszugriffe sollen
	später auditierbar werden.
- **Proposal:** Messaging wird verfügbar, sobald `anfragen.assigned_therapist_id`
	eindeutig und serverseitig gesetzt ist. In `/api/form-submit` wird dies beim
	finalisierten Request gesetzt; bei `/api/confirm-proposal` wird es spätestens
	zusammen mit `status = termin_bestaetigt` aus `appointment_proposals.therapist_id`
	gesetzt. `admin_therapeuten` ist unverbindlich und niemals ein Trigger.
- **Booking:** Messaging startet erst, wenn `/api/booking/book` die Anfrage mit
	`assigned_therapist_id` auf `status = termin_bestaetigt` aktualisiert hat.
- **Handover:** Der neue Coach erhält eine neue Conversation und niemals
	automatisch den bisherigen Verlauf. Die alte Conversation wird geschlossen;
	ihr Reply-Alias wird widerrufen. Antworten an einen widerrufenen Alias werden
	nicht an den neuen Coach weitergereicht, sondern als geschlossener/reviewbarer
	Inbound-Vorgang für berechtigte Admins behandelt.
- **Anhänge:** V1 speichert, verarbeitet und zeigt keine Anhänge.
- **Abweichende Absender:** Weicht der Inbound-From vom gespeicherten
	Client-E-Mail-Snapshot ab, entsteht keine normale Coach-sichtbare Nachricht,
	sondern ein Review-Status.
- **Empfänger:** Client-Aufrufe übermitteln nur Conversation-/Request-Referenz
	und Nachrichtentext. Client-E-Mail, Coach, Berechtigung und Reply-Alias werden
	ausschließlich serverseitig geladen.

Eine spätere technische Kennzeichnung `possible_external_contact` darf als
Review-Signal für bewusst ausgetauschte externe Kontaktdaten erwogen werden. V1
blockiert oder überwacht E-Mail-Adressen, Telefonnummern und URLs nicht
automatisch, kennzeichnet Messaging aber transparent als Poise-Kommunikationskanal.

### Receiving, DNS und Tokenmodell

Resend dokumentiert als Receiving-Webhook-Event `email.received`. Der Webhook
liefert Metadaten einschließlich `email_id` und `message_id`, jedoch weder Body,
Headers noch Anhänge. Die serverseitige Verarbeitung lädt diese anschließend über
die Receiving-API. Webhook-Signaturen müssen nach der aktuellen
Provider-Spezifikation validiert werden; Event-ID und Provider-Message-ID dienen
der idempotenten Verarbeitung.

Resend Receiving benötigt eine verifizierte Domain und einen providerseitig
vorgegebenen MX-Record. Bei bestehenden MX-Records empfiehlt Resend eine eigene
Subdomain, weil konkurrierende MX-Prioritäten Empfang verhindern oder die
bestehende Mailzustellung stören können. `reply.mypoise.de` ist daher die
bevorzugte isolierte Receiving-Subdomain; die konkrete Catch-all-Unterstützung,
Account-/Tarif-Freigabe sowie alle Recordwerte müssen im Resend-Dashboard
verifiziert werden.

Späterer DNS-Plan, ohne konkrete Providerwerte vorwegzunehmen:

| Bereich | Record-Typ | Host | Zweck | Wertquelle |
| --- | --- | --- | --- | --- |
| Resend Sending | TXT/CNAME nach Provideranweisung | bestehende Sending-Domain | SPF/DKIM/Domainverifikation | Resend-Dashboard |
| Resend Receiving | MX | `reply.mypoise.de` | Inbound an Resend | Resend Receiving-Dashboard |
| Receiving-Verifikation | TXT/CNAME, falls verlangt | `reply.mypoise.de` | Domain-/MX-Verifikation | Resend-Dashboard |
| Bestehende Firmenmail | unveränderte MX/TXT/CNAME | `mypoise.de` | mailbox.org/sonstige Mailzustellung | bestehende DNS-Verwaltung |

DMARC-Policy, Return-Path und Wechselwirkungen mit bestehender mailbox.org- oder
Checkdomain-Verwaltung sind vor Umsetzung mit der zuständigen Domainverwaltung
zu prüfen. Sie sind im Repository nicht verifizierbar.

Für V1 ist die kleinste robuste Alias-Lösung: Alias vollständig und eindeutig
speichern, den zufälligen Token nur als Hash speichern und den vollständigen Alias
bei der Conversation-Erstellung einmalig für `Reply-To` erzeugen. Ein Klartext-
Token muss danach nicht rekonstruiert werden. Das vermeidet reversibel gespeicherte
Tokens und ist einfacher als eine zusätzliche Verschlüsselungs- oder HMAC-Schicht.

### Lifecycle, Retention und Transparenz

`open` bezeichnet eine aktive Conversation; `closed` beendet Outbound und
widerruft den Alias; `review` hält Senderabweichungen oder Antworten auf alte
Aliases für Admin-Prüfung zurück. Reopen ist nur über eine bewusst autorisierte
neue Conversation oder Alias-Rotation zulässig, nicht durch eine beliebige
eingehende E-Mail.

`closed_at` und `retention_until` sollten von Anfang an im konzeptionellen Modell
vorgesehen werden, obwohl die Retention-Frist erst nach Datenschutz- und
Rechtsprüfung festgelegt wird. Ein separates `conversation_access_log` für
`admin_user_id`, `conversation_id`, `accessed_at` und optionalen Grund ist für
V1 empfohlen, aber kein Blocker, sofern die administrative Einsicht ausdrücklich
eingeschränkt und der Zugriff technisch nachvollziehbar umgesetzt wird.

Vorgeschlagener, noch rechtlich zu prüfender Hinweis für Composer und Mailfooter:
„Dieser Nachrichtenweg dient organisatorischen Absprachen rund um Anfrage und
Termine. Bitte sende keine sensiblen gesundheitlichen Informationen per E-Mail.“

Vorgeschlagener Transparenzhinweis: „Nachrichten werden über Poise verarbeitet
und können von autorisierten Poise-Mitarbeitenden im Rahmen von Support,
Qualitätssicherung und Vermittlungsabwicklung eingesehen werden.“

### Vor Implementierung zu bereinigende Logs

Messaging darf nicht auf den bestehenden PII-Logging-Mustern aufbauen. Der Audit
identifizierte folgende priorisierte Beispiele:

- **P0:** vollständige Request-Bodies in `/api/booking/book`,
	`/api/proposals/create`, `/api/new-appointment`, `/api/add-session`,
	`/api/add-sessions-batch`, `/api/confirm-appointment`, `/api/match-client` und
	`/api/reject-appointment`; diese können Anliegen, Diagnose, Kontaktdaten oder
	Termin-/Tokeninformationen enthalten.
- **P1:** geladene Request-/Client-Objekte und Mailziele in `/api/booking/book`,
	E-Mail-/Videolink-Werte in `/api/confirm-proposal` sowie E-Mail-Antworttexte in
	`/api/admin-forward`.
- **P2:** technische IDs, Status und Fehlercodes sind zulässig, sofern keine
	personenbeziehbaren Zusatzwerte mitgeloggt werden.

Die P0-/P1-Logs sind ein Sicherheitsblocker für die Messaging-Implementierung und
müssen als separater Security-Task vor der Speicherung oder Verarbeitung von
Nachrichtenkörpern bereinigt werden.

## Collaboration Architecture – Poise Partner / Poise Netzwerk

### Status und Modelle

Poise Partner und Poise Netzwerk sind ein **Product / Collaboration
Architecture**-Konzept. Es ist noch nicht implementiert und hängt davon ab, ob
Coaches künftig tatsächlich zwischen beiden Modellen wählen. Es verändert weder
das aktuelle Matching noch die öffentliche Website oder Datenstruktur.

- **Poise Partner:** enge, kontinuierliche persönliche und fachliche
	Zusammenarbeit mit Poise. Orientierung sind etwa ein gemeinsames Austausch-
	oder Supervisionsformat pro Quartal, ein Teamtreffen mindestens alle zwei
	Jahre, Fortbildungen, Impulse und gemeinsame Qualitätssicherung.
- **Poise Netzwerk:** flexiblere Zusammenarbeit. Netzwerk-Coaches sind von
	Poise ausgewählt, fachlich passend, sichtbar und vermittelbar, arbeiten aber
	eigenständiger und ohne verpflichtende regelmäßige Supervision oder
	Teamtreffen.

Die Orientierungswerte für Partner:innen sind bewusst weich. Partnerstatus ist
gelebte Zusammenarbeit und keine Checklisten-Zertifizierung; bei nachlassendem
Kontakt soll die Verbindung angesprochen und gemeinsam überprüft werden.

### Vermittlungsprinzip

Partnerstatus ist kein fachlicher Matchingbonus und kein Ersatz für
Themenpassung, `qualificationLevel`, diagnostische Eignung, fachliche Kompetenz
oder die Coach Knowledge Base. Netzwerkstatus ist keine Qualitätsminderung und
darf nie als zweite Kategorie, geringere Verifikation oder geringere
Vertrauenswürdigkeit kommuniziert oder interpretiert werden.

Die fachliche Passung und Eignung für das konkrete Anliegen bleiben primär. Bei
vergleichbarer fachlicher Passung kann eine engere und aktuellere Kenntnis der
Arbeitsweise eines Coaches als nachrangiges Kriterium berücksichtigt werden.
Damit wird nicht der Status „Partner“ bevorzugt, sondern die belegbare Kenntnis
über Arbeitsweise und Zusammenarbeit als Vermittlungssicherheit genutzt.

Langfristig kann diese Kenntnis mit der Coach Knowledge Base zusammenwachsen:
Entscheidend soll nicht nur sein, dass ein Coach Partner ist, sondern wie gut
Poise die freigegebene Arbeitsweise, Haltung, Methoden, Passung und Grenzen
kennt. Ein möglicher späterer Wert „Knowledge Confidence“ ist nur eine
konzeptionelle Idee und darf weder jetzt als Score noch als Ranking implementiert
werden.

### Mögliche öffentliche Darstellung

Eine spätere Website-Kennzeichnung ist optional: Nur Poise Partner:innen könnten
ein kleines positives Kennzeichen wie „Poise Partner“ erhalten. Netzwerk-Coaches
erhalten kein gegenteiliges Badge. Eine mögliche Erklärung ist, dass Poise
Partner:innen durch regelmäßigen persönlichen und fachlichen Austausch,
Supervision, Fortbildungen und Qualitätssicherung besonders gut bekannt sind.

Es darf nicht kommuniziert werden, dass Partner pauschal bevorzugt oder
Netzwerk-Coaches nachrangig vermittelt werden. Bestehende WordPress-
Detailseiten, Public-API und Karten werden dafür jetzt nicht geändert.

### Spätere technische Entscheidung

Falls beide Modelle nach den Coach-Rückmeldungen tatsächlich genutzt werden,
könnte ein projekttypisches Feld wie `collaboration_model` mit den Werten
`partner` und `network` sinnvoll sein. Es gibt hierfür keine festgelegte
Datenstruktur, Migration, API, UI oder Matchinglogik.

Falls alle Coaches Poise Partner wählen, kann eine technische Abbildung des
Netzwerkstatus, ein Badge auf jeder Karte und zusätzliche Matching- oder
UI-Logik entfallen. Implementierung erst nach den Rückmeldungen entscheiden.

## Verfügbarkeit, Admin und Termine

Folgende Konzepte sind strikt getrennt:

1. `available_for_intake`: Nimmt ein Coach neue Klient:innen an?
2. Calendar Mode: Welcher Prozess (`proposal`, `booking`, `ics`) wird genutzt?
3. Konkrete Kalenderverfügbarkeit: Welche Termine sind tatsächlich frei?

Calendar Mode und freie Slots dürfen nicht als Intake-Verfügbarkeit
interpretiert werden.

`app/lib/intakeAvailability.js` zentralisiert die Regel für neue
Vermittlungen. `/api/admin-forward` prüft beim POST erneut
`active === true && available_for_intake === true` und lehnt ungültige Coaches
ab. Das schützt gegen eine Statusänderung zwischen Dialogöffnung und Absenden.
Historisch ausgewählte `admin_therapeuten` bleiben im Admin-Kontext sichtbar;
Handover ist nicht automatisch eine Neuvermittlung.

### Proposal, Booking und Resume

- `proposal`: Coach erstellt `appointment_proposals`; Proposal-Zeitgrenzen und
	`structured_time_preference` sind nur UX-Hinweise, keine harte
	serverseitige Zeitvalidierung.
- `booking`: `/api/booking/free-slots` leitet buchbare Teilslots aus
	`POISE VERFÜGBAR`-Blöcken, Booking-Einstellungen und `blocked_slots` ab.
	`/api/booking/book` erstellt einen separaten Kliententermin und sperrt ihn;
	der Availability-Block wird nicht umgewandelt oder gelöscht.
- `resume`: `proposalTimePreference` entscheidet für Coach-Auswahl-Resumes
	(`admin`, `5`, `8`), ob zuerst die strukturierte Zeitpräferenz erfragt wird.
- Reschedule: `/api/new-appointment` löscht nur den konkreten Kliententermin
	und den zugehörigen `blocked_slots`-Eintrag; `POISE VERFÜGBAR` bleibt
	unverändert.

## Admin-Aktion: Erneut Kontakt aufnehmen (Tab „Wartet auf Klient:in“)

Admin-Aktion im Tab „Wartet auf Klient:in“ (`anfragen.status =
'admin_vorschlaege_gesendet'`) für eine bewusste, manuell ausgelöste erneute
Kontaktaufnahme. Ändert **nicht** `anfragen.status` oder
`assigned_therapist_id` und überträgt keine alten Coach-Vorschläge erneut.

- Endpoint: `POST /api/admin-reengage` (nur aktive Admin-Rolle in
	`team_members`, Bearer-Token-Pflicht, Supabase-Service-Role-Client).
- UI: `app/dashboard/DashboardFull.jsx` (Auswahl, „Alle auswählen“ nur
	innerhalb der aktuell gefilterten Liste, Vorschau mit Betreff/Text,
	expliziter Senden-Klick, während des Requests gesperrter Button).
- Mailinhalt und Idempotenz: `app/lib/reengagement.js`
	(`buildReengagementEmail`, Betreff "Möchtest du noch einen passenden Coach
	finden?"). Absender `noreply@mypoise.de`, bestätigtes Reply-To
	`hallo@mypoise.de`.
- Persistenz und Duplikatschutz: `anfragen_reengagement_log`
	(Migration `supabase/migrations/20261005000000_admin_reengagement_log.sql`)
	mit atomarer Reservierung über `reserve_reengagement_attempt(batch_id,
	anfrage_id, created_by)`. Eindeutige Kombination `(batch_id, anfrage_id)`
	schützt gegen Doppelklick, parallele Requests und blinde Wiederholung.
	Zusätzlich serverseitiger Resend-`Idempotency-Key`
	(`reengage:{batchId}:{anfrageId}`, providerseitig für begrenzte Zeit
	wirksam) als zweite, von der DB unabhängige Schutzschicht.
- Aktualitätsprüfung: Die Reservierung erfolgt zuerst (dient zugleich als
	Existenzprüfung über das FK-Constraint), danach unmittelbar vor dem
	eigentlichen Mailaufruf ein frischer Einzel-Read von Status, Coach-Zuordnung
	und E-Mail-Adresse. Ein Restrisiko bleibt: zwischen diesem letzten Read und
	der tatsächlichen Provider-Antwort kann sich die Anfrage theoretisch noch
	ändern; dieses Zeitfenster lässt sich ohne eine Transaktion über den
	externen Mailaufruf nicht vollständig schließen.
- Versandzustände: `queued` (reserviert, noch kein Ergebnis), `sent`
	(Provider hat angenommen – **keine Zustellbestätigung**), `failed`
	(Provider hat eindeutig abgelehnt), `unknown` (Timeout/5xx/Exception,
	bewusst nicht als „failed“ markiert, damit kein automatischer Retry dies
	fälschlich als sicher wiederholbar behandelt).
- Verhalten bei DB-Fehlern nach dem Provideraufruf: Ein fehlgeschlagenes
	Speichern des Log-Abschlusses oder des Anzeige-Timestamps löst **keinen**
	zweiten Mailaufruf aus; die Reservierung bleibt als Schutz bestehen, das
	Ergebnis wird mit einer `warning`-Markierung zurückgegeben, ohne einen
	vollständigen Erfolg vorzutäuschen.
- Wiederholung desselben Vorgangs (`batchId` unverändert): `sent`, `queued`
	und `unknown` werden in der UI unterschiedlich dargestellt, nicht pauschal
	als ein gleichwertiges „bereits erledigt“.
- Migrationen und Reihenfolge (vor Aktivierung des Codes anzuwenden):
	1. `20261005000000_admin_reengagement_log.sql` (Tabelle, Spalte
	`anfragen.reengagement_last_sent_at`, Unique-Constraint, RLS, explizite
	`service_role`-Grants und -Policy, Reservierungsfunktion),
	2. `20261007000000_reengagement_function_execute_lockdown.sql` (idempotent;
	entzieht `public`, `anon` und `authenticated` EXECUTE auf
	`reserve_reengagement_attempt` und erlaubt es nur `service_role`).
	Befund: Supabase-Default-Privileges vergeben direkte EXECUTE-Grants an
	`anon`/`authenticated`, die `revoke ... from public` nicht entzieht. Laut
	Angabe des Betreibers wurden beide Migrationen sowie die Korrektur aus 2.
	im Produktionsprojekt manuell ausgeführt und lesend verifiziert; dieser
	Produktionsbefund wurde von der Entwicklungsumgebung nicht selbst geprüft.
	Migrationsworkflow: Die Dateien in `supabase/migrations/` werden in diesem
	Projekt manuell im Supabase SQL Editor ausgeführt. Es gibt keine
	`supabase/config.toml`, keine CI-Migration und im Produktionsprojekt keine
	Tabelle `supabase_migrations.schema_migrations` (laut Betreiber:
	`to_regclass` = NULL). Eine CLI-Historie (`supabase migration repair`,
	`supabase db push`) wird nicht verwendet und darf nicht nebenbei angelegt
	werden; der Stand gilt über den Merge der Datei und die lesende Schema-
	und Rechteprüfung als dokumentiert. Der isolierte Test
	`scripts/reengagement-concurrency-check.sh` bildet die Default-Grants nach
	und prüft die Rechte nach beiden Migrationen. Bisher wurde keine echte
	Kontaktaufnahme-Mail versendet.
- Bestehende Formular-, Matching-, Termin-, Kalender- und Mailflows bleiben
	unverändert. Reproduzierbarer Parallelitätstest (lokal, Docker,
	ausschließlich künstliche Testdaten): `scripts/reengagement-concurrency-check.sh`.

## Sessions und Billing

`sessions` ist die führende Quelle für abrechenbare Sitzungen. `blocked_slots`
ist ausschließlich Kollisions- und Belegungsdatenbestand. Session- und
Invoice-Routen arbeiten auf `sessions`, `anfragen`, `invoices`,
`therapist_invoice_settings` und `team_members`; Google-Event-IDs sind
technische Referenzen, keine Abrechnungsquelle.

## Wichtige API-Gruppen

| Gruppe | Beispiele | Zweck und Source of Truth |
| --- | --- | --- |
| Website Public | `/api/public-team-members` | Whitelisted Website-Daten aus `team_members` und `teamData` |
| Formular | `/api/form-team-members`, `/api/form-submit` | Profil-Overrides und Persistenz nach `anfragen` |
| Matching/Availability | `/api/public-availability`, `/api/team-members/matching-scores` | Intake-, Booking- und Score-Daten aus `team_members` und Booking Settings |
| Social Landingpages | `/beziehung`, `/verlustangst` | Noindex-Seiten ohne Newsletter-Anmeldung |
| Coach | `/api/team-members/profile`, `/api/therapist/*` | Authentifiziertes Coach-Profil, Sessions und Billing |
| Admin | `/api/admin-forward`, `/api/admin-reengage`, `/api/dashboard/*`, `/api/requests/*` | Authentifizierte Admin- und Dashboard-Workflows |
| Proposal | `/api/proposals/*`, `/api/confirm-proposal` | Vorschläge, Reservierungen und Bestätigung |
| Booking | `/api/booking/*`, `/api/confirm-appointment`, `/api/new-appointment` | Slots, Buchung, Bestätigung und Reschedule |
| Sessions/Billing | `/api/add-session`, `/api/delete-session`, `/api/invoices/*` | Sitzungen, Rechnungen und Payout-Grundlagen |
| Cron | `/api/cron/*`, `/api/reminders/send` | Erinnerungen und Ablaufprozesse |

## Verifizierte Risiken und Tech Debt

### P0 – Schutz personenbezogener Daten in Logs

Mehrere terminbezogene Routen protokollieren vollständige Request-Bodies oder
geladene Anfrageobjekte, unter anderem `/api/booking/book`,
`/api/proposals/create`, `/api/new-appointment` und `/api/add-session`.
Diese Flüsse verarbeiten sensible Klient:innen- und Termindaten. Das verstößt
gegen die Logging-Regel aus `docs/security.md` und muss vor einer breiteren
Produktionsexposition als separater Security-Task bereinigt werden.

### P1 – Breiter historischer Availability-Vertrag

`/api/public-availability` ist ohne Authentifizierung erreichbar und gibt
`matching_scores` sowie `booking_enabled` zurück, weil das Anfrageformular sie
heute verwendet. Er ist nicht der WordPress-Public-Vertrag. Eine spätere
Härtung sollte den tatsächlichen Browserbedarf minimieren und das Themenmatching
serverseitig bewerten, ohne den aktuellen Formularflow ungetestet zu brechen.

### P1 – Statische und dynamische Teamdaten

`teamData` bleibt für Bild, Video, Qualification und Fallback-Matching nötig;
Supabase überschreibt laufende Profil- und Betriebsdaten. Jede neue Teamfunktion
muss diese Kombination bewusst wählen. Ein vollständiger Ersatz ohne
Migrations- und Regressionplan wäre riskant.

### P2 – Legacy-Matchinghelper

`matchTeamMembers.js` ist nicht der aktive Anfrageformularpfad. Seine
Text-/Keyword-Logik und der aktive strukturierte Matcher können langfristig
driften. Vor Änderungen muss entschieden werden, ob er migriert oder explizit
stillgelegt wird.

### P2 – Generierte Karten aktualisieren

Dateien unter `docs/generated/` sind automatisch erzeugt. Ihre Header weisen
auf `scripts/generate-project-map.mjs` hin. Nach größeren API-Strukturänderungen
soll der Generator bewusst ausgeführt und sein Ergebnis geprüft werden; diese
Dateien dürfen nicht manuell geändert werden.

### P3 – Alte Resume- und Routenvielfalt

Mehrere Resume-Modi und historische API-Pfade sind produktiv relevant. Sie
sollten nicht ohne Workflow-Tests vereinfacht oder entfernt werden.

## Lokale P0-Implementierung: stabile Anfrage und Betreuungsperioden

Die freigegebene lokale Fortsetzung auf `fix/privacy-p0-phase1` verwendet
weiterhin `anfragen.assigned_therapist_id` als aktuelle Ownerprojektion.
Der nicht angewendete SQL-Entwurf
`20261028000000_privacy_phase1_access.sql` ergaenzt Betreuungsperioden,
monotone `care_version`, empfaengerbezogene Gesundheitsfreigaben,
idempotente Transfernachweise und persistente Terminoperationsreservierungen.
Es gibt keinen automatischen Backfill historischer Consent- oder
Betreuungsnachweise.

`coach-handover` nutzt eine atomare RPC statt Anfragekopien. Admins koennen
einen Zielcoach bestimmen; Coaches geben den Fall an die Adminauswahl
zurueck. Eine neue Klientenwahl braucht frische, versionsgebundene
Adminauswahl und ausdrueckliche Empfaengerfreigabe. Draft-Neuauswahl ist bei
aktuell intake-berechtigtem Coach und konfliktfreien Terminen moeglich.
Historische Wunsch-/Adminangaben bleiben erhalten und begruenden keine Rechte.

Sessions und Rechnungen bleiben an ihren historischen Ownern. Klientenrechnungs-
Leserouten sind ownerbezogen; Invoice-Save und Session-Delete revalidieren
den Actor und die aktuelle Betreuung in gesperrten DB-Operationen.
Der Poise→Coach-/sevDesk-Arbeitsstrang bleibt unveraendert.

Terminprovideraufrufe und Transfers teilen eine persistente Operationsgrenze,
ohne Transaktion ueber HTTP. Unklare Ausgaenge bleiben offen. Bestehende
Termine werden vom Transfer nicht geloescht, verschoben oder umgebucht.
Proposals werden bei Anlage mit der aktuellen Betreuungs-Version versehen;
veraltete Bestätigungen koennen den Owner nicht wieder zuruecksetzen.
Der Legacy-Endpunkt `send-proposals` schreibt dieselben kanonischen
`anfrage_id`-/`date`-Felder wie die uebrigen Proposalrouten.

Messaging-Inhalte sind bis zu einer eigenen Kommunikations-/Dispatchfreigabe
bewusst pausiert; aus einer neutralen Terminaktion darf keine automatische
Health-/Messagingberechtigung entstehen. Eine neue leere Conversation ist
bis dahin als `pending` modelliert; alte Inhalte bleiben gesperrt gespeichert.
Siehe [Umsetzungsstand und Abnahmegrenzen](./privacy-handover-architecture-decision.md#16-lokaler-umsetzungsstand-nach-implementierungsfreigabe).

Der lokale Endloeschpfad-Kandidat ersetzt den direkten Parent-DELETE durch den
admingebundenen RPC `privacy_delete_request`. Bekannte Consent-, Care-,
Messaging-, Re-Engagement-, Recovery-, Abrechnungs- und Terminabhaengigkeiten
blockieren die Loeschung; unbekannte FK-Abhaengigkeiten rollen die gesamte
Transaktion zurueck. Nur requestgebundene Kurzzeit-Recovery-Challenges werden
bei erfolgreicher Loeschung mitentfernt. Migration und SQL-Abnahmetests sind
nicht produktiv angewendet; SQL/RLS/Trigger-Assertions und 19
Lock-Barrierefaelle bestanden in einem netzwerkisolierten PostgreSQL-15-
Wegwerfcontainer. Das Test-Grundschema ist kein Abbild der produktiven Datenbank.