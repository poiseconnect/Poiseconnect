# Poise Connect – AI Project Context

## Zweck

Poise Connect verwaltet Anfragen, Matching, Erstgespräche,
Folgesitzungen, Terminbuchungen und Abrechnung für Coaches
und psychologische Fachkräfte.

Dieses Dokument beschreibt ausschließlich die technische Architektur.

Es dürfen keine personenbezogenen Daten oder Produktionsdatensätze
in diese Dokumentation übernommen werden.

## Verbindliche Codequelle

Das private GitHub-Repository ist die einzige verbindliche Quelle
für den aktuellen Programmcode.

Eine spätere KI-Suchdatenbank darf nur einen abgeleiteten Suchindex
enthalten. Sie ist niemals die primäre Codequelle.

## Technischer Stack

- Next.js mit App Router
- Vercel
- Supabase / PostgreSQL
- Google Calendar API
- Resend
- Klaviyo
- sevDesk
- JavaScript und React

## Datenschutzregeln

Folgende Inhalte dürfen niemals in KI-Dokumentation,
Embeddings, Prompts, Beispieldaten oder externe KI-Indizes
übernommen werden:

- Namen realer Klientinnen und Klienten
- E-Mail-Adressen
- Telefonnummern
- Anschriften
- Geburtsdaten
- Freitext-Anliegen
- Diagnosen
- Leidensdruck
- Gesprächsnotizen
- echte Buchungstokens
- echte Kalenderinhalte mit Personendaten
- Meeting-Links
- API-Schlüssel
- Passwörter
- OAuth-Tokens
- Supabase-Service-Role-Keys

Für Beispiele ausschließlich erfundene Daten verwenden.

## Datenbankreferenz

Die dauerhafte, aus allen Migrationen rekonstruierte Datenbankarchitektur
steht in drei manuell gepflegten Referenzdokumenten:

- `docs/generated/database-schema.md` – Tabellen, Spalten, Typen,
  Constraints, Foreign Keys, Migrationschronologie, Basisschema-Annahmen
- `docs/generated/database-security.md` – Rollen, GRANTs/REVOKEs,
  RLS-Policies, SECURITY-DEFINER-/INVOKER-Funktionen, EXECUTE-Rechte
- `docs/generated/database-dependencies.md` – Trigger, RPC-Aufrufgraph,
  RPC-zu-API-Zuordnung, Prozessauswirkungen, P0-Kompatibilität

Verbindliche Arbeitsregeln bei Änderungen an Datenbank, API,
Berechtigungen oder Geschäftsprozessen:

1. Zuerst diese Datenbankreferenz lesen, dann erst Änderungen planen.
2. Betroffene Tabellen, Policies, Trigger, RPCs und API-Routen anhand der
   Referenz identifizieren und Änderungen gegen die dokumentierten
   Abhängigkeiten prüfen (insbesondere Billing-Guards, Care-/Consent-
   Logik und Messaging-Sperren).
3. Die drei Kategorien strikt unterscheiden: „im Repository definiert“,
   „produktiv bestätigt“ und „produktiv nicht verifiziert“. Der
   GitHub-Stand ist nie automatisch der Produktionsstand; die
   P0-Migrationen `20261028000000` und `20261028010000` sind nicht
   produktiv angewendet, die Sessions-INSERT-Sperre `20261028020000` ist
   es (28.10.2026, verifiziert).
4. Nach jeder Schema-, Rechte-, Trigger- oder RPC-Änderung die drei
   Referenzdokumente im selben Arbeitsschritt aktualisieren.
5. Neue lesende Supabase-Abfragen nur vorschlagen, wenn eine konkrete
   Informationslücke der Kategorie „produktiv nicht verifiziert“
   nachgewiesen ist; niemals produktive Definitionen erfinden.

Backup und Wiederherstellung: Das verbindliche manuelle Verfahren
(pg_dump Custom-Format, age-Verschlüsselung, Rollendump, Synology-NAS,
isolierter Restore-Test) steht in `docs/operations/database-backup.md`.
Es wird ausschließlich vom Betreiber ausgeführt; Agenten erzeugen niemals
Produktionsdumps und öffnen keine Produktionsverbindungen.

## Zentrale Tabellen

### anfragen

Verwaltet Klientenanfragen, Matching und Status.

Wichtige technische Felder:

- id
- status
- match_state
- assigned_therapist_id
- wunschtherapeut
- bevorzugte_zeit
- booking_token
- draft_recovery_consent
- draft_recovery_consent_at
- draft_recovery_consent_version
- draft_last_activity_at
- draft_current_step
- draft_reminder_sent_at

Draft-Recovery-Consent ist vom Newsletter-Consent getrennt. Neue Drafts können
eine optionale, versionierte Zustimmung für genau eine spätere
Fortsetzungs-Erinnerung speichern. Der Versand ist derzeit nicht aktiviert.
Bestehende Drafts erhalten keinen impliziten Consent und bleiben effektiv
nicht recovery-berechtigt.

Themenorientierung und persönliche Situationsangaben benötigen getrennte,
versionierte Einwilligungen in `anfrage_health_data_consents` (`consent_scope`
`topics` bzw. `situation`). Tokens werden gehasht gespeichert; Version,
Erteilungszeit und Anfragebezug werden protokolliert. AGB- und
Datenschutzhinweis-Versionen werden separat in `anfrage_document_acceptances`
nachgewiesen. Diese Nachweise sind unabhängig von Draft-Recovery und
Newsletter-Consent. Alte kombinierte Consent-Zeilen bleiben
`legacy_combined` und werden nicht in neue Scopes umgedeutet.

Die additive Migration `20261207000000_scoped_intake_consents.sql` ergänzt
`anfragen.themen` als `text[]`, falls die Spalte fehlt. Der Stand ist nur im
P0-Feature-Branch und wurde ausschließlich in einem wegwerfbaren lokalen
PostgreSQL-Test validiert; kein Produktionsrollout ist bestätigt. Die
Direktauswahl ohne Themen bleibt möglich; persönliche Situationsfelder werden
nur nach der getrennten Situations-Einwilligung übertragen.

Lokale P0-Erweiterung auf `fix/privacy-p0-phase1` (nicht ausgerollt):
Der vorbereitete Entwurf `20261028000000_privacy_phase1_access.sql` verbindet
Gesundheitszugriffe mit aktivem Consent und fuer Coaches mit ausdruecklicher,
versionierter Empfaengerfreigabe fuer die aktuelle Betreuungsperiode.
Adminzugriffe erhalten keine Widerrufsausnahme. Die Anfrage bleibt bei
Coachwechseln dieselbe; `care_version` und Betreuungsperioden verhindern die
Wiederbelebung alter Freigaben bei A→B→A. Historische Session-/Invoiceowner
und sevDesk-Verknuepfungen werden durch den Wechsel nicht geaendert.
Eigene historische Abrechnung ist eine getrennte, minimierte Ressource.
Inhalts-Messaging bleibt bis zur gesonderten Kommunikations-/Dispatchfreigabe
explizit pausiert; neutrale Termin- und Rechnungsprozesse bleiben getrennt.
Terminaktionen verwenden persistente Operationsreservierungen; unklare
Resultate blockieren weitere Transfers bis zur bewussten Klaerung.
Fehlendes RPC-/Schemaset fuehrt zu einem ausdruecklichen Fehler, nicht zum
unsicheren Altpfad. Details und Rolloutgrenzen stehen in
`docs/privacy-handover-architecture-decision.md`, Abschnitt 16.

Lokaler, noch nicht ausgerollter Endloeschpfad-Kandidat:
`app/api/requests/delete-forever/route.js` ruft nach aktiver Admin-Pruefung
`privacy_delete_request` auf. Die vorbereitete Migration
`20261028010000_privacy_delete_request.sql` klassifiziert bekannte
Aufbewahrungsblocker und arbeitet transaktional; nur requestgebundene
Kurzzeit-Recovery-Challenges werden bei erfolgreicher Anfrage-Loeschung
mitentfernt. Consent-, Care-, Nachrichten-, Re-Engagement-, Recovery-Queue-,
Abrechnungs- und Terminverweise loeschen nicht automatisch. Unklassifizierte
FK-Abhaengigkeiten rollen den Vorgang zurueck. Die Migration wurde nicht
produktiv angewendet; SQL/RLS/Trigger und 19 Lock-Barrierefaelle bestanden in
einem netzwerkisolierten PostgreSQL-15-Wegwerfcontainer mit kuenstlichen Daten,
der danach entfernt wurde. Das synthetische Testfixture ist kein Abbild des
produktiven Grundschemas. Vor Produktivsetzung muessen Retention-
Entscheidungen sowie ein gesondert freigegebener read-only Schemaabgleich
vorliegen.

### sessions

Verwaltet abrechenbare Sitzungen.

Wichtige technische Felder:

- id
- anfrage_id
- therapist_id
- date
- duration_min
- price
- commission
- payout
- google_event_id

Die Abrechnung basiert auf `sessions`.

Sessions-INSERT: Die separate Migration
`20261028020000_sessions_insert_lockdown.sql` wurde laut Nutzer am 28.10.2026
manuell produktiv angewendet und auf Berechtigungsebene verifiziert
(alle sieben Metadatenpruefungen true). Sie entfernt die offene
INSERT-Policy und INSERT-Tabellen-/Spaltengrants
fuer `PUBLIC`, `anon`, `authenticated`. Legitime API-Schreibwege verwenden
`service_role` nach eigener Staff-/Booking-Autorisierung. Bestehende Daten
und Backendrechte bleiben unveraendert; Details in `docs/security.md`.
Die neuen echten Datenbanktests und alle 19 bisherigen P0-Parallelfaelle
bestanden nach separater Freigabe im isolierten PostgreSQL-15-Wegwerfcontainer;
der Container wurde entfernt. Manuelle Rolloutvorbereitung steht in
`docs/privacy-p0-manual-rollout.md`. Kein produktiver End-to-End-Test,
kein Deployment, keine weitere P0-Migration angewendet und kein
Produktivzugriff durch den Agenten. Manuelle Migration spaeter kontrolliert
mit der Migrationshistorie abstimmen, nicht automatisch wiederholen/markieren.
Die naechste Zugriffsmigration bleibt gesperrt, solange produktiver
Code-/Schemastand und koordinierter Rollout nicht bestaetigt sind:
`docs/privacy-p0-phase1-rollout.md`.

### blocked_slots

Sperrt einzelne Zeiträume für öffentliche Buchungen.

Wichtige technische Felder:

- id
- anfrage_id
- therapist_id
- start_at
- end_at
- reason
- google_event_id

`blocked_slots` darf die Abrechnung nicht beeinflussen.

### therapist_booking_settings

Enthält Booking-Einstellungen eines Coaches.

Wichtige technische Felder:

- therapist_id
- booking_enabled
- selected_calendar_id
- time_zone
- meeting_link

## Kalendergrundregel

Ein Google-Kalendereintrag mit dem Titel:

`POISE VERFÜGBAR`

definiert einen längeren Verfügbarkeitszeitraum.

Dieser Verfügbarkeitsblock darf durch eine Buchung niemals
überschrieben, verkürzt oder gelöscht werden.

Eine Buchung erzeugt:

1. einen eigenen Google-Kalendertermin,
2. einen Eintrag in `blocked_slots`,
3. bei Folgesitzungen zusätzlich einen Eintrag in `sessions`.

## Zeitzonenregel

- Zeitwerte werden in UTC gespeichert.
- Anzeigen und E-Mails werden in `Europe/Vienna` formatiert.
- Jede serverseitige Mailformatierung muss die Zeitzone ausdrücklich setzen.
- Die lokale Zeitzone eines Vercel-Servers darf niemals vorausgesetzt werden.
- Reminder-E-Mails (`app/api/reminders/send/route.js`, `app/api/reminder/route.js`)
  formatieren Terminzeiten über `formatInViennaTime` aus
  `app/lib/formatAppointmentTime.js`. Diese Funktion setzt `timeZone: "Europe/Vienna"`
  zentral und muss bei neuen Reminder- oder Mail-Pfaden wiederverwendet werden,
  statt `toLocaleString` ohne `timeZone`-Option direkt aufzurufen.

## Booking Mode

1. Klientin oder Klient wählt eine Zeit.
2. Die Buchung erzeugt einen separaten Google-Termin.
3. Der gebuchte Teilzeitraum wird in `blocked_slots` gesperrt.
4. Der Coach bestätigt den Termin.
5. Erst die Bestätigung löst die finale Bestätigungsmail aus.

## Proposal Mode

1. Anfrage wird an einen Coach weitergeleitet.
2. Coach sendet Terminvorschläge.
3. Klientin oder Klient wählt einen Vorschlag.
4. Der Termin wird bestätigt.

## Reschedule

Bei einer Terminänderung:

1. konkreten Google-Kliententermin löschen,
2. zugehörigen Eintrag aus `blocked_slots` löschen,
3. den Block `POISE VERFÜGBAR` unverändert lassen,
4. die Anfrage auf `match_state = reschedule` setzen,
5. neuen Buchungslink senden.

## Abrechnung

- Die Abrechnung basiert auf `sessions`.
- Google-Kalenderdaten sind nicht die führende Abrechnungsquelle.
- `blocked_slots` ist ausschließlich für Verfügbarkeiten und Kollisionsschutz zuständig.

Poise→Coach-Rechnungen verwenden für die ausdrückliche sevDesk-Erstellung nur
den gespeicherten `coach_invoices`-Draft. Der automatische Sessionabgleich darf
ihn nicht ersetzen. Der sevDesk-Livepfad ist standardmäßig serverseitig
deaktiviert und verlangt bestätigte Konto-, Steuer-, Kontakt-, Layout- und
API-Schemadaten. Unklare Erstellungs- oder Versandresultate dürfen keine
automatische Wiederholung auslösen. `sent` bedeutet sevDesk-Mailannahme, nicht
Postfachzustellung. Der frühere berechnete Dashboard-Bundle-Export ist
stillgelegt; Coach→Klient-Rechnungsversand bleibt davon getrennt.

Auch die bisherigen Poise→Coach-Kopf-/Positions-Schreib-Syncs sind
serverseitig stillgelegt. Die externe ID ist kein editierbares Rechnungsfeld.
Migration `20261012000000_coach_invoice_link_guards.sql` friert historische
Mehrfachverknuepfungen ein und sichert neue IDs durch eindeutige DB-Claims;
alte Rechnungen werden nicht automatisch bereinigt. Pro Coach laeuft nur eine
Erstellung gleichzeitig; beide Quartals-Bundles bleiben getrennt.

Lokale Erweiterung 2026-10-22 (noch nicht ausgerollt): Coach-Quartalsfreigaben
bleiben freiwillig. Admins duerfen ohne aktuelle Freigabe speichern und
bewusst neu berechnen. Vor sevDesk-Erstellung ist dann eine ausdrueckliche,
serverseitig gepruefte und an die Draft-Version gebundene Bestaetigung noetig.
Die vorbereitete Migration `20261022000000_coach_invoice_admin_release.sql`
bindet Drafts an `billing_source_snapshot` und protokolliert die Entscheidung
mit Admin, UTC-Zeitpunkt, Draft-Version und Quell-Snapshot atomar bei Reservierung.
Alte Drafts ohne Snapshot benoetigen eine bewusste Neuberechnung; Speichern
allein aktualisiert die Quellbindung nicht. Kein Backfill alter Verknuepfungen.
Ohne neue Migration bleiben Schreibaktionen fail-closed.
Der Browser-Link wird ausschliesslich aus der gespeicherten Invoice ID durch
`getSevdeskInvoiceUrl` erzeugt; das vom Nutzer beobachtete Format ist
`https://my.sevdesk.de/fi/edit/type/RE/id/{id}`. Ein gueltiger Link bestaetigt
weder Coach-/Zeitraumzuordnung noch Zugriff im angemeldeten sevDesk-Konto.

## Öffentliche Website und Teamdaten

Die öffentliche Website `mypoise.de` läuft auf WordPress/Elementor bei
Raidboxes. `app.mypoise.de` ist die Next.js-Poise-Connect-App. Es gibt keine
produktive Next.js-Teamseite; ein späteres WordPress-Plugin rendert das
Teamverzeichnis serverseitig aus `/api/public-team-members`.

Social-Landingpages in Poise Connect sind davon getrennt. Sie dienen
Instagram-/Social-Media-Conversion, nicht SEO. Die Newsletter-Anmeldung
ist vorübergehend deaktiviert.
Sie verwenden explizite App-Router-Routen, sind `noindex, follow` und werden
über eine zentrale Social-Landingpage-Konfiguration gerendert. `landingTopic`
ist dabei der feinere Content- und Interest-Key, `parentTopic` verbindet zur
bestehenden Matching-Taxonomie aus `app/lib/matchingTopics.js`.

`/api/public-team-members` ist ein strikt whitelisted Website-Vertrag. Er gibt
nur ID, Name, Profilrolle, normalisierte Ausbildungskategorien, Kurzprofil,
Bild, Video, abgeleitete Topic-Keys und eine absolute Anfrage-URL aus. Er darf
keine Qualification-, Score-, Kalender-, Booking-, Preis-, Kontakt- oder
Abrechnungsdaten ausgeben.

Das Anfrageformular nutzt diesen Public-Vertrag nicht. Es kombiniert
`teamData`, `/api/form-team-members` für dynamische Profil-Overrides und
`/api/public-availability` für Intake-/Score-/Bookingdaten. `teamData` ist
daher kein alleiniger Source of Truth: Dashboard-Änderungen in Supabase müssen
respektiert werden.

`available_for_intake` beantwortet ausschließlich, ob neue Klient:innen
angenommen werden. Calendar Mode und konkrete freie Kalenderzeiten sind davon
getrennte Konzepte.

## Matching

`app/lib/matchingTopics.js` ist die gemeinsame Themenquelle für Anfrageformular
und Public Directory. Positive Scores bedeuten Themenpassung; im Websitevertrag
werden nur die Topic-Keys, niemals numerische Scores ausgegeben.

`qualificationLevel` ist ausschließlich ein internes Rankingsignal. Level 1
erhält den Basisbonus 2.0, Level 5 den Bonus 0. Die dynamische Gewichtung hängt
von Leidensdruck und Diagnose ab, darf aber nie einen Coach ohne positiven
Themenmatch sichtbar machen.

## Zukunftskonzept: Coach Knowledge Base

Die geplante Coach Knowledge Base („Vorstellungsgespräch 2.0“) ist noch nicht
implementiert. Sie soll künftig ausdrücklich vom Coach bestätigte,
themenspezifische Informationen zu Arbeitsweise, Haltung, Methoden, Übungen,
Passung und Grenzen ergänzen. Der geplante Ablauf ist Interview oder
Sprachnachricht, Transkript, KI-Strukturierung, Coach-Prüfung und ausdrückliche
Freigabe. Rohmaterial darf nicht direkt für Website oder Matching verwendet
werden.

Öffentliche themenspezifische Beschreibungen und interne Matching-Informationen
müssen getrennt bleiben. Das bestehende deterministische Matching bleibt der
fachliche Rahmen; eine spätere KI-Ebene darf nur freigegebene Inhalte zur
qualitativen Differenzierung verwenden und keine Kompetenzen oder Eignungen
erfinden. Keine API, Migration oder Änderung am aktuellen Matching aus diesem
Konzept ableiten.

## Zukunftskonzept: Poise Partner / Poise Netzwerk

Poise Partner und Poise Netzwerk sind noch nicht implementierte
Zusammenarbeitsmodelle. Partner:innen stehen in besonders engem persönlichen
und fachlichen Austausch mit Poise; Netzwerk-Coaches arbeiten eigenständiger,
sind aber weiterhin ausgewählt, fachlich passend und voll vermittelbar.
Partnerstatus ist kein fachlicher Matchingbonus, Netzwerkstatus keine
Qualitätsminderung. Bei vergleichbarer fachlicher Passung darf künftig nur die
tatsächlich bessere und aktuellere Kenntnis der Arbeitsweise als nachrangiges
Vermittlungssignal berücksichtigt werden.

Eine Partner-Kennzeichnung auf der Website sowie eine Datenstruktur wie
`collaboration_model` bleiben optional und dürfen erst nach Rückmeldungen der
Coaches umgesetzt werden. Falls alle Partner werden, kann eine technische
Abbildung entfallen. Keine API, Migration, UI oder Änderung am Matching aus
diesem Konzept ableiten.

## Zukunftskonzept: Poise Messaging V1 / Request Conversations

Poise Messaging V1 ist noch nicht implementiert. Es soll organisatorische
Kommunikation pro `anfragen.id` ermöglichen: Coach schreibt im Dashboard,
Klient:in erhält eine normale E-Mail und antwortet über einen nicht erratbaren
Reply-Alias. Inbound-E-Mails müssen über einen signierten Provider-Webhook einer
Conversation zugeordnet und ohne Klientenlogin im Dashboard sichtbar werden.

Resend wird heute nur für Outbound verwendet; Inbound, Webhooks, Conversation-
und Message-Tabellen existieren nicht. Eine Conversation darf erst nach
eindeutiger serverseitiger Coach-Zuordnung entstehen, nie aus unverbindlichen
Admin-Vorschlägen. Messaging ist kein Therapiechat, Krisenkanal oder
Klientenportal. Nachrichten können sensible Daten enthalten: kein Logging von
Bodies, strikte RLS, keine Client-kontrollierte Empfängeradresse und eine
ausdrückliche Entscheidung zu Handover, Admin-Sichtbarkeit und Retention sind
Voraussetzungen.

Beschlossene V1-Richtung: Admins erhalten zweckgebundene technische
Inhaltseinsicht, aber keine prominente Standardansicht aller Inhalte. Proposal-
Messaging beginnt bei eindeutiger `assigned_therapist_id`-Zuordnung, Booking-
Messaging nach `termin_bestaetigt`; ein Handover erzeugt eine neue Conversation
ohne alten Verlauf für den neuen Coach. Ein individueller, kryptografischer
Reply-Alias unter einer getrennten Receiving-Subdomain ist vorgesehen. Resend-
Account-/Tarif, Catch-all, DNS und Signaturvalidierung müssen vor Umsetzung im
Provider-Dashboard bestätigt werden. Bestehende PII-Logs sind vorher als
separater Security-Task zu bereinigen.

## Sicherheitsregel für KI

KI-Zugriffe beginnen ausschließlich lesend.

Folgende Aktionen benötigen immer eine ausdrückliche menschliche Freigabe:

- Datei verändern
- Commit erzeugen
- Pull Request mergen
- Datenbankmigration ausführen
- Umgebungsvariablen verändern
- Produktion deployen
- produktive Daten lesen oder verändern