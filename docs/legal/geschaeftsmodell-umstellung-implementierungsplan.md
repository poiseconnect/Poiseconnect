# Poise Connect – Implementierungsplan Geschäftsmodell-Umstellung Dezember 2026

**Status: Planungsdokument, nicht implementiert, nicht freigegeben.**
Grundlage: [AGB Dezember 2026](./agb-dezember-2026-aktualisiert.md),
[Kooperations- und Plattformdienstleistungsvertrag mit Anlagen A/B](./kooperationsvertrag-dezember-2026-aktualisiert.md),
[Rollenmatrix](./datenschutz-rollenmatrix.md),
[Löschkonzept](./loeschkonzept-entwurf.md) und dessen
[Implementierungsplan](./loeschkonzept-implementierungsplan.md) sowie die
Code-Analyse der Matchingfunktion vom 06.12.2026 (Stand Branch
`release/relationship-status-provision`). Dateiangaben beschreiben den
Arbeitsbaum-/Branchstand, nicht verifizierten Produktionsstand.

**Dieses Dokument ändert nichts.** Jede Umsetzung erfordert gesonderte
Freigaben (Recht/Steuer, Produkt, Migration). Verbote gemäß Auftrag:
keine Codeänderungen, keine Migrationen, keine Löschungen, kein
Deployment, keine sevDesk-Änderungen, kein Merge in `main`.

## 0. Befund: bestehende Matchingfunktion (Ist-Stand)

Analyse der produktiven Formularlogik (`app/page-client.jsx`,
`app/lib/qualificationBonus.js`, `app/lib/matchingTopics.js`,
`app/lib/matchingOverview.js`, `app/api/team-members/matching-scores/route.js`,
`app/api/public-availability/route.js`, `app/api/form-submit/route.js`):

1. **Eingaben in den Score:** ausgewählte Themen, Coachingtyp
   (Paar-Filter), Ausbildungsrolle des Coaches (Rollenbonus-Tabelle),
   **Leidensdruck** (Faktor 0,5–2,0) und **Diagnose ja/nein** (+0,5 auf
   den Faktor) multipliziert mit einem **`qualificationLevel`-Basisbonus**
   (Level 1–5 → 2,0–0). Freitext und Krankheitsverlauf fließen **nicht**
   in den Score ein, werden aber erhoben und gespeichert.
2. **Themengewichte:** je Coach in `team_members.matching_scores`
   (Skala 0–5), Fallback `teamData.scores`; gemeinsame Themenquelle
   `app/lib/matchingTopics.js`.
3. **Formel:** `finalScore = Σ Themengewicht + Rollenbonus +
   gewichteter Qualifikationsbonus`; Sortierung absteigend.
4. **Filter:** Paarcoaching, `active`, `available_for_intake`,
   Admin-Resume-Einschränkung (`admin_therapeuten`); angezeigt werden nur
   Coaches mit mindestens einem Themenwert > 0.
5. **Keine** automatische Zuweisung, **keine** Anzeigebegrenzung auf eine
   feste Zahl, **kein** Honorar-, Provisions- oder Statuseinfluss auf die
   Reihenfolge. Auswahl und Anfragezuweisung erfolgen durch Menschen
   (`wunschtherapeut`, `assigned_therapist_id` in `form-submit`).
6. **Gespeichert:** `anfragen.leidensdruck`, `verlauf`, `ziel`,
   `diagnose`, `anliegen` (Themen + Freitext), `wunschtherapeut`,
   `assigned_therapist_id`, `match_state`; berechnete Scores werden nicht
   gespeichert und nicht an externe Dienste übertragen.

**Abweichungen vom vertraglichen Zielzustand (AGB § 5/§ 10, KoopV § 2.1/§ 4):**

| Nr. | Abweichung | Einordnung |
|---|---|---|
| A1 | Leidensdruck und Diagnose erhöhen den Score einzelner Coaches (gesundheitsdatenbasierte Eignungsgewichtung) | Nicht von der vertraglich beschriebenen rein thematischen Orientierung gedeckt; Art.-9-Relevanz für das Ranking; Zielzustand schließt dies aus → **entfernen oder rechtlich gesondert legitimieren (Empfehlung: entfernen)** |
| A2 | `qualificationLevel`-Basisbonus und Ausbildungsrollenbonus wirken als fachliche Eignungsgewichtung durch Poise | Über reine Themengewichte hinaus; Zielzustand sieht keine fachliche Eignungsprüfung durch Poise vor → **Entscheidung erforderlich: entfernen oder als transparentes, nicht gesundheitsdatenbasiertes Suchkriterium vertraglich/datenschutzrechtlich abbilden** |
| A3 | Nur Coaches mit Themenwert > 0 werden angezeigt | AGB § 5: Auswahl „nicht auf die durch die Orientierungsfunktion angezeigten Fachpersonen beschränkt“ → vollständige Liste (sortiert) anzeigen oder alternativen Auswahlweg schaffen |
| A4 | Begriffe „Matching“, „Match“, „gematcht“ in UI-Texten | Durch „thematische Orientierung/Übereinstimmung“ ersetzen (nur Nutzer-sichtbar; interne Bezeichner bleiben) |

Historische Matchingdaten werden nicht rückwirkend umgedeutet; bereits
gespeicherte `anfragen`-Felder bleiben Gegenstand des Löschkonzepts.

## Arbeitspaket 1 – Öffentliche Website

**Ziel:** Veröffentlichung neuer AGB und Datenschutzerklärung, Darstellung
der Profile samt Netzwerk-/Partnerkennzeichnung, Such-/Filterfunktionen im
vertraglichen Rahmen.

- **Komponenten:** WordPress mypoise.de (führend für Coach-Detailseiten),
  Poise-Connect-Public-APIs.
- **Dateien/Routen:** `app/api/public-team-members/route.js`
  (whitelisted WordPress-Vertrag; liefert bereits
  `relationshipStatus`/`relationshipStatusLabel`),
  `app/api/form-team-members`, `app/api/public-availability/route.js`,
  `app/lib/publicCoachDirectory.js`.
- **Tabellen:** `team_members` (Profil-, Status-, Intake-Felder); keine
  neuen Public-Felder für Scores/Qualifikation (`qualificationLevel`
  bleibt intern, kein Public-Filter).
- **Änderungen:**
  1. AGB- und Datenschutzerklärungstexte auf WordPress veröffentlichen
     (außerhalb dieses Repos; URL `mypoise.de/privacy-policy` gemäß AGB
     § 10 bestätigen).
  2. Kennzeichnung Netzwerk/Partner ausschließlich als Form der
     Zusammenarbeit beschreiben (kein Qualitätssiegel) – Textprüfung
     WordPress + `SocialLandingPage.jsx`.
  3. Keine individuellen Empfehlungstexte („beste Wahl für dich“) auf der
     Website; nur Suche/Filter/Themen.
- **Abhängigkeiten:** finale, rechtlich geprüfte Texte; AP 2 für
  konsistente Begrifflichkeit.
- **Risiken:** Veröffentlichung nicht geprüfter Erklärungen;
  Public-API-Vertragsbruch durch versehentliche Felderweiterung.
- **Entscheidungen:** Zeitpunkt der AGB-Umstellung; Übergangshinweis für
  Bestandsklient:innen.
- **Tests:** Public-API-Contract-Tests unverändert grün
  (`tests/lib/publicCoachDirectory.test.js`); kein neues Feld im
  Response.

## Arbeitspaket 2 – Anfrageformular

**Ziel:** Ablauf gemäß Auftrag (Auswahl der Fachperson vor der
Situationsbeschreibung), freiwillige Angaben, getrennte Einwilligungen,
thematische Orientierung ohne Gesundheitsdaten-Gewichtung.

- **Dateien/Routen:** `app/page-client.jsx` (Mehrschritt-Formular),
  `app/api/form-submit/route.js`, `app/lib/qualificationBonus.js`,
  `app/lib/matchingTopics.js`, `app/lib/healthDataConsentShared.js`,
  `app/lib/draftRecovery.js`, `app/api/form-team-members`,
  `app/api/public-availability/route.js`.
- **Tabellen:** `anfragen` (Felder `leidensdruck`, `verlauf`, `ziel`,
  `diagnose`, `anliegen`, `wunschtherapeut`, `assigned_therapist_id`,
  `match_state`, `beschaeftigungsgrad`, Kontakt-/Draft-Felder),
  `anfrage_health_data_consents`.
- **Änderungen:**
  1. **Schrittfolge:** 1. Themenauswahl/Suche → 2. Coachauswahl →
     3. Datenschutzinfo + Einwilligungen → 4. freiwillige
     Situationsbeschreibung → 5. Kontaktdaten → 6. Terminwahl →
     7. Prüfen/Absenden. Visuelles Design und Mehrstufigkeit erhalten.
  2. **Score bereinigen (A1/A2):** Leidensdruck-/Diagnose-Faktor und –
     vorbehaltlich Entscheidung – Qualifikations-/Rollenbonus aus der
     Reihenfolgeberechnung entfernen; Sortierung ausschließlich nach
     Themenübereinstimmung und gewählten Suchkriterien.
     `app/lib/qualificationBonus.js` wird dann im Formular nicht mehr
     verwendet (nicht löschen, bis Admin-/Altnutzung geprüft ist).
  3. **Vollständige Liste (A3):** alle aktiven, für Intake verfügbaren
     Coaches anzeigen (passende zuerst); Hinweis, dass die Auswahl frei
     ist.
  4. **Neue/geänderte Fragen:** „Was beschäftigt dich aktuell?“
     (Freitext), Belastung (wenig/mäßig/stark/sehr stark – **nur
     Information für die Fachperson, kein Scorefaktor**), zeitlicher
     Verlauf, bisherige Erfahrungen, Ziel, weitere Informationen.
     **Die verpflichtende Diagnosefrage entfällt**; freiwillige Mitteilung
     im Freitext bleibt möglich. Alle Situationsangaben optional.
  5. **Einwilligungen getrennt:** (a) AGB-Zustimmung, (b) Kenntnisnahme
     Datenschutzerklärung, (c) ausdrückliche Art.-9-Einwilligung
     (Formulierungsvorschlag siehe Datenschutzerklärung C.1; rechtliche
     Prüfung offen), (d) optional Newsletter. Reihenfolge: Einwilligung
     **vor** Erhebung der Situationsbeschreibung. Versionierte
     Nachweisspeicherung über `anfrage_health_data_consents` erweitern
     (Textversion, Zeitpunkt, Scope je Checkbox).
  6. **Pflichtangabenprüfung:** Erforderlichkeit von Telefonnummer,
     Geburtsdatum (**Prüfen:** Volljährigkeitsbestätigung statt
     Geburtsdatum, AGB § 4), Anschrift und `beschaeftigungsgrad` je
     Zeitpunkt; nicht Erforderliches entfällt oder wird auf späteren
     Zeitpunkt (Rechnungsstellung durch die Fachperson) verschoben.
     **Achtung:** `beschaeftigungsgrad` und `invoice_with_vat` sind
     heute Abrechnungs-Gruppierungen (`calculateCoachBundles`); Änderung
     nur gemeinsam mit AP 4 planen.
  7. **Krisenhinweis** gemäß AGB § 3 im Formular erhalten/ergänzen; keine
     diagnostische Bewertung durch Poise.
- **Abhängigkeiten:** Entscheidung zu A2; Rechtstext der Einwilligungen;
  AP 4 (Felder mit Abrechnungsbezug).
- **Risiken:** Bruch des Draft-Recovery-Flows; stale
  `coach_quarter_releases` durch Trigger bei Änderung von
  `beschaeftigungsgrad`-Semantik; Verlust des Einwilligungsnachweises.
- **Tests:** Formular-Flow-Tests; Score-Tests (keine Verwendung von
  Leidensdruck/Diagnose); Consent-Versionierung; Draft-Recovery-Regression
  (`tests/lib/draftRecovery.test.js`).

## Arbeitspaket 3 – Dashboard

**Ziel:** Begrifflichkeit, freiwillige Anfrageinformationen, Anlage
eigenständig gewonnener Klient:innen, Zugriffsminimierung.

- **Dateien:** `app/dashboard/DashboardFull.jsx`,
  `app/dashboard/MatchingOverview.jsx`, `app/api/dashboard/requests/route.js`,
  `app/api/add-session/route.js`, `app/api/add-sessions-batch/route.js`.
- **Änderungen:**
  1. **UI-Texte (A4):** „Themen-Gewichtung für Matching“ → „Themenschwerpunkte
     für die thematische Orientierung“; „…stärker gematcht wirst“ →
     „…in der thematischen Orientierung stärker berücksichtigt wirst“;
     Admin-Tab „Matching“ → „Thematische Orientierung“; Aktionen
     „Match/Kein Match“ → neutrale Statusbegriffe. Interne Bezeichner
     (`matching_scores`, `match_state`, Routen) bleiben unverändert.
  2. **Freiwillige Angaben** strukturiert anzeigen (Anliegen, Belastung,
     Verlauf, Erfahrungen, Ziel, weitere Informationen) – nur für die
     zugeordnete Fachperson; Admin-Zugriff auf sensible Inhalte
     zweckgebunden und auditierbar gestalten (Minimierung prüfen).
  3. **Eigenständig gewonnene Klient:innen:** neue geführte Anlage
     (Name/Kontakt minimal, kein Matching, kein öffentlicher Flow),
     Kennzeichnung der Herkunft **ohne** Auswirkung auf Funktionen und
     Service Fee (KoopV § 4 Abs. 6). Entscheidung: eigener
     `anfragen`-Status/Quellfeld vs. eigene Struktur; AVV-Rolle beachten
     (Poise als Auftragsverarbeiterin, Fachperson informiert selbst).
  4. **Statuswerte/Prozesse:** bestehende Tabs (`neu`, `termin_neu`,
     `termin_bestaetigt`, `active`, `admin_pruefen`, `beendet`,
     `papierkorb`) auf neuen Ablauf abbilden; vor Statuslogik-Änderungen
     Sichtbarkeitsmatrix prüfen.
- **Risiken:** Vermischung von Systemrolle (`team_members.role`) und
  Profilbeschreibung (`profile_role`); Herkunftskennzeichen darf kein
  Matching-/Qualitätssignal werden.
- **Tests:** Dashboard-Snapshot-/Routen-Tests; Zugriffsmatrix
  (`tests/api/staffOwnershipRoutes.test.js` als Vorbild).

## Arbeitspaket 4 – Vertrags- und Service-Fee-Logik

**Ziel:** Abbildung der neuen Vergütungsmodelle ab Vertragsbeginn, ohne
historische Abrechnungen zu verändern.

- **Ist:** Prozentuale Provision für alle Coaches, je Leistungsdatum
  (Europe/Vienna) aus `team_member_relationship_status_periods`
  (vor 2026-10-01 immer 30 %, danach Partner 30 %/Netzwerk 25 %;
  `app/lib/relationshipStatus.js`, `app/lib/coachBilling.js`).
  Entspricht inhaltlich **Anlage A**; **Anlage B (AT, fix
  37,50 €/45,00 € netto je Termin) existiert technisch nicht**.
- **Dateien:** `app/lib/relationshipStatus.js`, `app/lib/coachBilling.js`,
  `app/api/invoices/_lib/coachInvoice.js`, `app/lib/controllingBilling.js`,
  `app/api/admin/billing-sessions/route.js`,
  `app/api/therapist/billing-sessions/route.js`,
  `app/api/invoices/{load,save,recalculate}-coach/route.js`,
  sevDesk-Routen (`app/api/sevdesk/*`), `app/api/add-session/route.js`.
- **Tabellen:** `team_members` (neu: Tätigkeitsland), neue
  Vertragskonditionstabelle (Vorschlag:
  `team_member_contract_terms`: Mitglied, Vertragsbeginn,
  Vertragsversion, Vergütungsanlage A/B, gültig ab/bis – analog zu den
  Statusperioden), `sessions`, `coach_invoices`,
  `coach_quarter_releases`.
- **Änderungen:**
  1. **Konditionsmodell:** je Leistungsdatum (Europe/Vienna) gültige
     Vergütungsanlage + Kooperationsstatus auflösen; **vor dem jeweiligen
     Vertragsbeginn gilt unverändert die bisherige Logik** (keine
     rückwirkende Änderung; Schutz wie bei der Statusperiodenlogik, kein
     stiller Fallback bei Ladefehlern → `commission_rate_unavailable`-
     Muster wiederverwenden).
  2. **Anlage A (DE):** bestehende prozentuale Berechnung auf
     Netto-Bemessungsgrundlage weiterverwenden (25 %/30 % je Status);
     Reverse-Charge-Pfad (`resolveCoachInvoiceTax`) bleibt.
  3. **Anlage B (AT):** neue Positionslogik „Anzahl kostenpflichtiger
     Termine × fixer Satz (37,50/45,00 netto)“ – unabhängig von Honorar
     und Dauer; USt gemäß österreichischem Recht (derzeitiger AT-Pfad:
     20 %). `sessions.price` wird für AT-Fee nicht benötigt; wo Honorar
     dennoch administrativ erfasst wird, Zweck trennen (Rollenmatrix 4).
  4. **Gebührenfreie Einheiten:** Erstgespräche, unentgeltliche Einheiten
     und abgesagte/nicht durchgeführte Termine explizit als
     „fee-frei“ klassifizieren statt (wie heute bei `price <= 0`) als
     Berechnungsfehler zu blockieren; Kennzeichnung in `sessions`
     (Entscheidung: Feld vs. Konvention) und Testabdeckung.
  5. **Quartalsfreigabe:** Freigabe durch Fachperson bleibt; zusätzlich
     dokumentierter Admin-Abrechnungsweg ohne Freigabe (KoopV § 5
     Abs. 9) mit Audit (wer, wann, Grundlage) – bestehende
     Snapshot-/Stale-Logik (`coach_quarter_snapshot`,
     `release_coach_quarter`, `reserve_coach_invoice_creation`)
     **nicht deaktivieren**.
  6. **Schutz Historie:** gespeicherte `coach_invoices`,
     `coach_quarter_releases.snapshot`, sevDesk-Belege und
     `sessions.commission/payout`-Snapshots bleiben unverändert; neue
     Modelle wirken nur auf Leistungszeiträume ab Vertragsbeginn.
- **Entscheidungen:** Erfassung Tätigkeitsland/Vertragsdaten (Quelle,
  Pflege, Audit); Behandlung gemischter Quartale (Vertragswechsel im
  Quartal); USt-Detailprüfung AT/DE durch Steuerberatung; Definition
  „tatsächlich durchgeführt“.
- **Risiken:** Doppelmodell-Fehler im Übergangsquartal; stale Freigaben
  durch Schemaänderungen; falsche USt.
- **Tests:** Erweiterung `tests/lib/coachBilling.test.js` u. a.: AT-fix
  vs. DE-prozentual je Leistungsdatum, Vertragsbeginn-Grenzfälle,
  fee-freie Einheiten, Historienschutz (alte Quartale unverändert),
  Snapshot-/Stale-Verhalten.

## Arbeitspaket 5 – Datenschutz und Datenbereinigung

**Ziel:** Umsetzung des Löschkonzepts auf Basis der neuen
Geschäftsgrundlage.

- **Vorarbeit:** Branch `feat/coach-quarter-aggregates`
  (Commit `786d5f6`): additive Aggregatstruktur
  (`coach_quarter_billing_aggregates`-Migrationsentwurf),
  `app/lib/coachQuarterAggregates.js` (Aggregation, Vergleich,
  Replace-Plan, Dry-Run) mit 19 synthetischen Tests.
- **Anpassungen an die neuen Vergütungsmodelle:**
  1. Aggregatdimension **Vergütungsmodell** ergänzen
     (`fee_model`: prozentual-DE / fix-AT; Vertrags-/Vergütungsversion);
     für AT-Zeilen entfallen Honorar-/Dauerfelder als Pflichtwerte
     (nur Anzahl × Satz), für DE bleiben Netto-Bemessungswerte.
  2. Vergleichsfunktion gegen beide Modelle führen; fee-freie Einheiten
     dürfen in keiner Zählung erscheinen (keine Doppel-/Fehlzählung).
  3. Dry-Run-Blocker unverändert: stale Freigabe, offene Rechnung,
     Snapshot-Invalidierung, ausstehende Rechts-/Steuerfreigabe.
- **Weitere Inhalte:** Entfernung nicht mehr benötigter
  Klient:innenreferenzen nach Abschluss (gemäß
  [Implementierungsplan](./loeschkonzept-implementierungsplan.md),
  Abschnitte 3–5); **Datenexport** bei Vertragsbeendigung der Fachperson
  (KoopV § 9 Abs. 8, AVV § 10) – Umfang, Format, Berechtigungsprüfung;
  **Admin-Bereich „Datenschutz & Datenbereinigung“** (Fallliste,
  Blockeranzeige, Dry-Run-Ansicht, autorisierte Bestätigung, Audit);
  **Bereinigungsprüfungen Februar/April** als manuelle Kontrollläufe
  (kein Cronjob); Schutz gesetzlicher Belege (getrennt, unverändert);
  externe Kopien (Google Calendar, Resend, sevDesk, Backups) gemäß
  Löschkonzept Abschnitt 6; Beendigungsszenarien (abgelehnt, nicht
  zustande gekommen, abgeschlossen, Plattformende Klient:in/Fachperson,
  Fortsetzung außerhalb, Widerruf, Löschantrag) je eigener Auslöser.
- **Risiken:** Abrechnungsverlust, Snapshot-Invalidierung, unvollständige
  externe Löschung, Re-Identifizierung kleiner Buckets.
- **Tests:** bestehende 19 Aggregat-Tests erweitern (beide Fee-Modelle,
  fee-freie Einheiten, gemischte Quartale); Mindesttestfälle aus dem
  Löschkonzept-Implementierungsplan.

## Arbeitspaket 6 – Sicherheit und Tests

- **Rollen/Berechtigungen:** RLS-Review für neue Tabellen
  (Vertragskonditionen, Aggregate, ggf. Herkunftskennzeichen); kein
  Browserzugriff auf Abrechnungs-/Vertragsdaten; Admin-Abrechnung ohne
  Freigabe nur service-seitig mit Audit.
- **Constraints:** Checks für Vergütungsanlage, Statusperioden ohne
  Überlappung, fee-freie Kennzeichnung; Idempotenzschlüssel der
  Aggregate.
- **Einwilligungsnachweise:** versionierte Speicherung aller vier
  Bestätigungen, Nachweisabruf, Widerrufspfad.
- **Schutz sensibler Daten:** keine Situationsangaben in E-Mails,
  Kalendereinträgen, Logs (Prüfliste gegen `form-submit`-Mails,
  Kalendertitel, Serverlogs).
- **Historische Abrechnungskompatibilität:** Regressionssuite für alte
  Quartale (Beträge byte-identisch), sevDesk unverändert,
  Quartalsfreigaben-Status unverändert.
- **Kalenderintegration:** `POISE VERFÜGBAR`-Invarianten,
  Reschedule-Regeln unverändert testen.
- **Migrationsstrategie:** additive Migrationen, Preflight-SQL (Vorbild
  `scripts/privacy-p0-schema-preflight.sql`), Readiness-Gates wie
  `coachQuarterWorkflowReadiness` für neue Schreibpfade; produktive
  Ausführung nur nach gesonderter Freigabe (manueller SQL-Editor-Workflow).
- **Rollback-Strategie:** Feature-Gates pro Arbeitspaket; alte Logik
  bleibt bis Abnahme parallel aktiv (Schattenläufe und Vergleich vor
  Umschaltung der Abrechnungsquelle); dokumentierte Abschaltreihenfolge.

## Empfohlene Umsetzungsreihenfolge

1. **Entscheidungen/Recht:** A2-Entscheidung, Einwilligungstexte,
   Rollenmatrix-/AVV-Bestätigung, Steuerfragen AT/DE, Felderforderlichkeit
   (Geburtsdatum/Anschrift/Beschäftigungsgrad), DSFA-Prüfung.
2. **AP 4 (lokal, Schattenlauf):** Konditionsmodell + Anlage-B-Logik mit
   synthetischen Tests; keine Produktivumstellung.
3. **AP 2:** Formular-Umbau inkl. Einwilligungsmanagement und
   Score-Bereinigung (abhängig von 1).
4. **AP 3:** Dashboard-Texte, freiwillige Angaben, eigenständige
   Klient:innen.
5. **AP 1:** Veröffentlichung AGB/Datenschutzerklärung synchron zur
   Formularumstellung.
6. **AP 5:** Aggregat-Anpassung, Export, Admin-Bereinigungsbereich,
   kontrollierte Löschprozesse (nach Rechts-/Steuerfreigabe).
7. **AP 6:** begleitend ab Schritt 2; Abnahme vor jeder
   Produktivfreigabe.
