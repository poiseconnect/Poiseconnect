# Poise Connect – Implementierungsplan für kontrollierte Datenlöschung

**Status: Entscheidungsvorlage, nicht implementiert und nicht freigegeben.
Stand: 6. Dezember 2026.**
Dieser Plan ergänzt das [Lösch- und Aufbewahrungskonzept](./loeschkonzept-entwurf.md)
auf Grundlage einer gezielten Prüfung des lokalen Arbeitsbaums und der
bestehenden Referenzen. Er ist weder eine Anweisung zur produktiven
Ausführung noch ein Nachweis einer vollständigen Produktionsinventur.
Keine produktiven Daten wurden für diesen Plan abgefragt oder verändert.
Die neue Geschäftsgrundlage (AGB Dezember 2026, Kooperationsvertrag mit
Vergütungsanlagen A/B) und deren technische Folgen sind im
[Umstellungsplan](./geschaeftsmodell-umstellung-implementierungsplan.md)
beschrieben; dessen Arbeitspaket 5 baut auf diesem Plan auf.

## 1. Ziel und Nachweisstand

Nach bestätigtem endgültigem Betreuungsende sollen nicht mehr benötigte
personenbezogene operative Daten einschließlich Name, E-Mail, Telefon,
Anfrage- und Gesundheitsinhalten, Matching, Nachrichten, nicht mehr
benötigten Terminen, Recovery-Daten und Verknüpfungen entfernt werden.
Eine E-Mail-Adresse wird **nicht für Wiederbuchung oder spätere
Kontaktaufnahme** zurückbehalten. Konkret erforderliche gesetzliche
Belege und rechtlich begründete Ausnahmen bleiben geschützt erhalten;
unabhängige Newsletter-Einwilligungen und Bestände sind separat zu prüfen.

Abrechnungsrelevante Anzahl, Leistungsdatum, Dauer, Fachperson, Stundensatz,
Honorar, Provision, Rechnungsnummer, Referenzen und tatsächlich erforderliche
Rechnungs- und Buchhaltungsdaten bleiben im erforderlichen Umfang erhalten.
Das sind nicht automatisch anonyme Daten. Poise Connect speichert nach
Betreiberbestätigung keine therapeutischen oder psychologischen
Sitzungsnotizen und keine Behandlungsdokumentation. Auch organisatorische
und abrechnungsrelevante Informationen können Gesundheitsbezug offenbaren.

**Neue Geschäftsentscheidung (03.12.2026):** Eine dauerhafte Zuordnung
zwischen Klient:in und einzelner Sitzung ist nicht gewünscht, sofern sie
nicht konkret rechtlich erforderlich ist. Klient:innenidentität soll aus
den operativen Coach-Abrechnungsdaten entfernt werden, während
Coachidentität und alle erforderlichen Buchhaltungs- und Provisionsdaten
erhalten bleiben. Das ist Zielbild, keine bestehende produktive Funktion.

**Nachweisklassen:** „Arbeitsbaum“ bezeichnet den aktuellen lokalen
Code und gegebenenfalls uncommittete Paralleländerungen, nicht den sicher
deployten Stand. „Lokal getestet“ bezeichnet dokumentierte frühere
synthetische Tests, nicht einen aktuellen Test oder Produktionsnachweis.
„Produktion bestätigt“ gilt nur für ausdrücklich dokumentierte einzelne
Feststellungen; vollständige Constraints, Laufwege, Providerkopien und
Deployments sind nicht unabhängig verifiziert. Die
[Datenbankreferenz](../generated/database-schema.md) rekonstruiert
insbesondere das Basisschema aus Code und Annahmen.

Die lokale [Endlöschroute](../../app/api/requests/delete-forever/route.js)
liefert `503 REQUEST_DELETE_DISABLED`. Der in der
[Kandidatenmigration](../../supabase/migrations/20261028010000_privacy_delete_request.sql)
beschriebene RPC sperrt die Anfrage und blockiert bei bekannten
Abhängigkeiten; er löscht bei Erfolg nur die Anfrage und zugehörige
Recovery-Challenges. [Frühere isolierte Tests](../privacy-p0-acceptance.md)
bestanden mit synthetischem Schema und Lock-Barrieren. Der Kandidat ist
kein vollständiger Löschprozess; seine Migration ist laut Referenz nicht
produktiv angewendet. Die produktive P0-Minimal-V2-Berechtigungskorrektur
ist kein Löschsystem. Eine bloße Aktivierung dieses RPC wäre unzureichend.

## 2. Betroffene Daten und Aufrufer

Die folgende Liste ist ein Arbeitsinventar, keine Bestätigung aller
Produktionsspalten, Fremdschlüssel oder vorhandener Datenkopien. Spalten
und Abhängigkeiten siehe [Schema](../generated/database-schema.md) und
[Abhängigkeiten](../generated/database-dependencies.md).

| Bestand und Bezug | Relevante Nutzung und Abhängigkeit | Ziel nach Einzelfallprüfung |
|---|---|---|
| `anfragen`: Identität, Kontaktdaten, `booking_token`, Anfrage-/Gesundheits-/Matchingfelder, `assigned_therapist_id`, `invoice_with_vat`, `beschaeftigungsgrad`, Draft-/Terminangaben | Formular, [Dashboard](../../app/api/dashboard/requests/route.js), [Abschluss](../../app/api/finish-coaching/route.js), Matching, Coachwechsel und Billing. Basisschema/FKs unvollständig bestätigt. | Nach endgültigem Abschluss und erfolgreicher Übergabe erforderlicher Aggregatwerte operative Inhalte, Identität, Tokens und unnötige Verknüpfungen zeitnah löschen. Keine pauschale `billing_only`-Anfrage als Standard. |
| `sessions`: `anfrage_id`, `therapist_id`, `date`, `duration_min`, `price`, `commission`, `payout`, `google_event_id` | Gegenwärtige führende Quelle; [Admin-Billing](../../app/api/admin/billing-sessions/route.js), [Coach-Billing](../../app/api/therapist/billing-sessions/route.js), [Sitzungsanlage](../../app/api/add-session/route.js). `therapist_id` kann Mitglieds- oder User-ID sein. | Bis Termin-/Abrechnungsabschluss operativ nutzen. Danach Sessionwerte ohne Anfrage-/Session-/Kalenderreferenz in ein Coach-Quartalsaggregat überführen; erst nach Vergleich und Freigabe den Personenbezug aus `sessions` lösen oder den nicht mehr benötigten operativen Datensatz löschen. |
| `invoices`: `anfrage_id`, Rechnungsnummer, Positionen, Anschrift, Name, E-Mail, Beträge | [Laden](../../app/api/invoices/load/route.js), [Speichern](../../app/api/invoices/save/route.js), Versand; derzeitige Routen benötigen im Arbeitsbaum eine Anfrage. | Gesetzlich erforderliche, personenbezogene Rechnungsbelege unverändert und zweckgebunden erhalten. Sie getrennt von operativen Daten archivieren; nicht anonymisieren oder für Wiederansprache nutzen. Nicht gesetzlich erforderliche Verknüpfungen nach Rechtsprüfung entfernen. |
| `coach_invoices`, `coach_quarter_releases`, gegebenenfalls `coach_invoice_sevdesk_claims` und `coach_invoice_admin_decisions`; Snapshots/JSON | [Coach-Berechnung](../../app/lib/coachBilling.js), [Quartalsfreigabe](../../app/api/therapist/quarter-release/route.js), [sevDesk-Erstellung](../../app/api/sevdesk/create-and-send-coach-invoice/route.js). Quelländerungen können Freigaben veralten lassen; aktuelle Snapshots enthalten Session-/Anfragebezüge. Einzelne Workflow-Erweiterungen sind nur Arbeitsbaumstand. | Coachidentität, bestätigte Summen, Provisionssätze, Abrechnungsstatus und Rechnungsreferenzen erhalten. Künftige Snapshots nur mit clientreferenzfreien Aggregaten; historische Beträge, Freigaben und sevDesk-Rechnungen nicht neu berechnen oder inhaltlich ändern. Bestehende Anfrage-/Session-IDs in Snapshots separat rechtlich und technisch behandeln. |
| `blocked_slots`, `appointment_proposals`, frühere Proposal-Felder `request_id`/`proposed_at` | [Buchung](../../app/api/booking/book/route.js), [Vorschläge](../../app/api/send-proposals/route.js), [Bestätigung](../../app/api/confirm-proposal/route.js), [Absage](../../app/api/client/appointment/cancel/route.js), Erinnerungs- und Ablaufjobs. Basisschema und Altformen prüfen. | Offene Vorgänge zuerst klären; danach nicht erforderliche personenbezogene Slots und Vorschläge bereinigen. `blocked_slots` ist keine Abrechnungsquelle. |
| `request_conversations`, `request_messages` | [Conversation-API](../../app/api/messages/conversations/route.js) und [Inbound](../../app/lib/messaging/inbound.js)/[Outbound](../../app/lib/messaging/outbound.js). Lokale Definitionen: Anfrage- und zusammengesetzte Conversation-FKs `ON DELETE RESTRICT`; Aliase, Inhalte und Provider-IDs. | Versand/Empfang sperren, Alias widerrufen, Inhalte und nicht erforderliche Metadaten unter Beachtung konkreter Ausnahmen entfernen; FK-konforme Reihenfolge nach Schemaabgleich. Schließen allein löscht nicht. |
| `request_message_events` | Provider-Event-ID und Idempotenz, kein direkter Anfrage-/Conversation-FK; Inbound-Verarbeitung. | Zuordnung und Aufbewahrungsgrund prüfen; nicht pauschal als anfragebezogen löschen oder für automatisch bereinigt halten. Replay-Schutz und dessen begrenzte Dauer gesondert gestalten. |
| `anfragen_reengagement_log` | [Admin-Reengagement](../../app/api/admin-reengage/route.js), `anfrage_id` mit lokalem `RESTRICT`, auch `queued`/`unknown`; laut Referenz kein DELETE-Grant. | Offene/unklare Zustellung klären, nicht erforderliche Einträge nach genehmigter Zugriffslösung entfernen oder begründet minimieren; keine Schutzrechte umgehen. |
| `client_link_recovery`, `client_link_recovery_queue`, `client_link_recovery_limits`; Draft-Felder | [Recovery](../../app/lib/clientLinkRecovery.js), [Queue-Job](../../app/api/cron/client-link-recovery/route.js). Challenge hat lokal `CASCADE`, Queue `request_id` als Text sowie E-Mail und verschlüsseltes Secret; Rate-Limit-Keys gesondert. Legacy-Proposals, fehlende oder fehlerhafte Zuordnung möglich. | Tokens/Challenges ungültig machen, Queue einschließlich laufender Claims und Legacy-Zuordnung bereinigen; Limits und Hashes auf Personenbezug und notwendigen Replay-/Missbrauchsschutz prüfen. Unzuordenbare Jobs nicht still übergehen. |
| `anfrage_health_data_consents` und, soweit später vorhanden, `request_health_authorizations`, `request_care_assignments`, `request_care_transfers`, `request_care_operations` | [Consent-Logik](../../app/lib/healthDataConsent.js); Consent-`request_id` ohne FK, auch vor Anfrage möglich. P0-Care-Tabellen und deren `RESTRICT`-FKs sind laut Referenz nicht produktiv. | Nachweise und Historie je Zweck/Frist minimieren oder löschen; vorab verlässliche Zuordnung einschließlich nicht verknüpfter Belege klären. FK-Reihenfolge und Erhalt notwendiger Nachweise ausdrücklich entscheiden. |

Einzelne weitere relevante Aufrufer sind [Rechnungsversand](../../app/api/invoices/send/route.js),
[Statuswechsel](../../app/api/requests/update-status/route.js),
[Terminerinnerungen](../../app/api/reminder/route.js),
[Proposal-Ablauf](../../app/api/cron/expire-proposals/route.js) und
[Draft-Recovery](../../app/lib/draftRecovery.js). Eine abschließende
Call-Site-, Trigger-, Rechte- und Spalteninventur muss gegen den dann
tatsächlich deployten Commit und das reale Schema erfolgen.

## 3. Abschluss und unabhängige Auslöser

`status = beendet` ist **kein ausreichender Abschlussnachweis**:
Die lokale Abschlussroute schließt eine Conversation, setzt den Status und
versucht eine Feedback-Mail; sie prüft nicht die Abrechnung. Auch ein
allgemeiner Statuswechsel kann `beendet` setzen. Eine Rückkehr in aktive
Zustände und parallel laufende Jobs müssen berücksichtigt werden.

Für den **Ablauf nach Betreuungsende** muss eine ausdrücklich autorisierte
Person den endgültigen Abschluss je Vorgang bestätigen. Eine technische
Vorprüfung muss gleichzeitig und erneut unmittelbar vor der Bereinigung
mindestens feststellen:

1. Keine offenen oder zukünftigen Termine, Buchungen, Slots, Vorschläge,
   Absagen, Kalendersynchronisationen oder noch laufenden Care-, Messaging-,
   Recovery-, Erinnerungs- und Versandoperationen; unklare Zuordnung blockiert.
2. Jede relevante erbrachte Sitzung und jeder frühere Coach sind erfasst;
   Sitzungsanzahl, Datum, Dauer, Preise, Steuerbehandlung, Provision und
   Rechnungszuordnung sind nachvollziehbar. Nicht abgerechnete Leistungen,
   offene Rechnungen, Erstattungen und bekannte Korrekturen blockieren,
   soweit für die jeweilige Datenkategorie erforderlich.
3. Für **alle betroffenen Coaches und Quartale**, soweit der jeweilige
   Workflow anwendbar ist, ist die erforderliche Abrechnung abgeschlossen
   und die Quelle konsistent; `released` allein genügt nicht: Snapshot,
   Version und aktuelle Quelle vergleichen. Fehlende oder `stale` Freigaben
   und noch offene Drafts blockieren, bis ein rechtlich und fachlich
   freigegebener Ausnahmeweg anhand des tatsächlich eingesetzten Workflows
   entschieden ist. Keine Freigabe erfinden.
4. Bei sevDesk `creating`, `creation_unknown`, `sending`, `send_unknown`,
   ungelösten Fehlern, offenen Claims, unbekanntem Status oder
   unentschiedenen Korrekturen stoppen und separat abstimmen. Ein
   vermeintlich abgeschlossener externer Vorgang ist zu belegen; bereits
   bestehende Rechnungen bleiben unverändert.
5. Je Kategorie liegen Löschgrund, Rechtsgrundlage und bei Gesundheitsbezug
   Art.-9-Ausnahme für jeden Aufbewahrungsrest, Frist/Prüftermin,
   Verantwortliche und Kopienbehandlung vor. Unbekannte Abhängigkeiten,
   fehlende Rechte oder fehlende Prüfgrundlage sind Blocker, kein Erfolg.

Diese Billing-Blocker dürfen **nicht** zur pauschalen Verzögerung von
Betroffenenrechten führen. Widerruf, ausdrückliches Löschbegehren,
abgebrochener Draft und endgültig nicht vermittelte Anfrage haben eigene
Auslöser, Zuständigkeiten und Prüfkriterien ohne Betreuungsabschluss.
Widerruf unverzüglich erfassen und einwilligungsabhängige weitere
Verarbeitung unterbinden; ein Löschbegehren separat nach Art. 17 und den
Antwortfristen des Art. 12 DSGVO bearbeiten. Rechtlich begründete
Ausnahmen je Datenteil prüfen und mitteilen. Unabhängig löschbare Daten
dürfen nicht unnötig wegen einzelner zurückzuhaltender Belege blockiert
werden; bei unklarer sicherer technischer Trennung manuell und fristgerecht
eskalieren statt eine Gesamtlöschung oder Erfolg vorzutäuschen.

## 4. Architekturentscheidung

| Option | Nutzen | Nachteile und Voraussetzungen |
|---|---|---|
| A: streng minimierte, geschützte Anfrage-/Billing-Hülle | Vorhandene `sessions.anfrage_id`- und Rechnungsbezüge können grundsätzlich bestehen bleiben; weniger unmittelbare Umstellung der Datenbeziehungen. | Zeile bleibt personenbezogen bzw. pseudonym; nullable/Constraints und alle Leser müssen geprüft werden. Gesundheits- und Kontaktdaten dürfen nicht wegen der Hülle bestehen bleiben. Ehemalige Anfrage darf nicht in operativen Dashboards, Matching, Recovery oder Versand erscheinen; Zugriff und Löschende der Hülle gesondert sichern. |
| B: getrennte minimale Billing-Referenz und angepasste Aufrufer | Klarere Trennung und Löschung der operativen Anfrage möglich, sofern alle Abhängigkeiten gelöst sind. | Größere Schema-, FK-, RPC-, RLS- und API-Änderung; historische Zugriffsrechte, Rechnungsansichten und Korrekturen müssen sicher erhalten bleiben. `sessions` bleibt führend; ein Snapshot allein ersetzt diese Quelle nicht. |

**Optionenvergleich:** Die empfohlene Zielrichtung ist die in 4.1
beschriebene Aggregation mit anschließender Entfernung von
Klient:innen-/Einzelsitzungsreferenzen. Sie ist datensparsamer als Option A
(`billing_only`-Hülle) und erhält Coach-Quartalswerte, braucht aber
Änderungen an der bisherigen `sessions`-Source-of-Truth, Snapshots,
Korrekturpfaden und Invoice-APIs. Die Hülle bleibt eine mögliche
Übergangslösung nur während offener Abrechnung oder falls eine konkret
belegte Pflicht den Bezug erfordert; nicht als Dauerziel. Aggregation darf
nicht die Pflicht zur unveränderten Aufbewahrung gesetzlicher
Rechnungsbelege umgehen. Vor Entscheidung sind Feldmatrix, rechtliche
Nachweise, bestehendes reales Schema, historische Coachwechsel, Reports
und Korrekturpfade synthetisch zu vergleichen. Pauschales Löschen des
Parent-Datensatzes ohne vorherige Aggregation und API-/FK-Anpassung ist
verworfen.

Insbesondere liest `calculateCoachBundles` im Arbeitsbaum
`session.anfragen.invoice_with_vat === true` und
`beschaeftigungsgrad`. Ein fehlender Parent kann still als „ohne USt.“
beziehungsweise „Berufstätig“ erscheinen. Eine künftige Lösung muss
erforderliche Werte explizit erhalten oder auf eine nachgewiesene Quelle
umstellen und bei fehlenden Werten **sichtbar blockieren**. Auch
Controlling und Rechnungsladen/-speichern anpassen. Historische
Coachzuordnung und die zum Leistungsdatum maßgebliche Provisionslogik
dürfen nicht verändert werden; für aktuell produktive Regeln und
Migrationsstand ist ein separater Abgleich nötig.

### 4.1 Zielstruktur: zeitlich begrenzte Sitzung → aggregierte Coach-Abrechnung

Empfohlen wird **keine dauerhafte `billing_only`-Anfrage**, sondern ein
stufenweiser Datenfluss: Solange ein Vorgang aktiv ist, bleiben bestehende
Anfrage- und Sitzungsbeziehungen für Buchung und Abrechnung bestehen. Nach
Betreuungsabschluss, vollständiger Erfassung und der erforderlichen
Quartalsabrechnung wird ein clientreferenzfreies Aggregat je Coach und
Abrechnungsgruppe gesichert. Danach werden nicht mehr benötigte operative
Anfrageinhalte und die Zuordnung zur Einzelsitzung entfernt. Gesetzlich
erforderliche Klient:innenrechnungen bleiben als getrennte, geschützte
Belege unverändert erhalten. Ein eventuell vorhandener interner
`invoices.anfrage_id`-Fremdschlüssel muss für die Anfragebereinigung
gesondert entkoppelt werden, ohne den Beleginhalt zu verändern und nur
nach Rechts- und Schemafreigabe. Ist die
endgültige Abrechnung vor dem jährlichen Bereinigungslauf abgeschlossen,
ist die Bereinigung nicht bis Februar/April aufzuschieben.

Vorgeschlagene relationale Tabelle, vorbehaltlich Schema-, Steuer- und
Rechtsprüfung:

```text
coach_quarter_billing_aggregates
  id                         UUID PK
  coach_id                   UUID FK -> team_members.id
  billing_year               INTEGER
  billing_quarter            INTEGER
  fee_model                  Vergütungsanlage (prozentual-DE | fix-AT)
                             samt Vertrags-/Vergütungsversion
  bundle_key                 ENUM/CHECK der verwendeten Coach-Rechnung
  employment_group           nur falls für Rechnungsposition erforderlich
  client_tax_treatment       nur erforderliche VAT-Berechnungsklasse
  commission_rate            angewandter Satz (nur Anlage A, je Position)
  service_fee_per_session    fixer Satz je Termin (nur Anlage B)
  coach_tax_rate             falls zur Reproduktion der Berechnung nötig
  session_count              INTEGER (nur kostenpflichtige, tatsächlich
                             durchgeführte Termine; fee-freie Einheiten
                             erscheinen nicht)
  total_duration_min         INTEGER (nur Anlage A, falls erforderlich)
  service_rate               erforderlicher Stundensatz/Tarif (Anlage A)
  client_fee_total           NUMERIC (nur Anlage A)
  coach_honorarium_total     NUMERIC (nur Anlage A)
  poise_commission_total     NUMERIC (Fee-Betrag beider Modelle)
  calculation_version        TEXT
  currency                   TEXT
  finalized_at               TIMESTAMPTZ
  correction_state           kontrollierter Status
  Idempotenzschlüssel: Coach + Periode + Modell + Bundle + freigegebene
  Gruppierungsdimensionen (keine Client-/Session-ID oder daraus
  abgeleiteter Hash)
```

**Stand der lokalen Vorbereitung:** Auf dem Branch
`feat/coach-quarter-aggregates` (Commit `786d5f6`) existieren ein
additiver Migrationsentwurf
(`supabase/migrations/20261203000000_coach_quarter_billing_aggregates.sql`),
die Bibliothek `app/lib/coachQuarterAggregates.js` (Aggregation über die
bestehende Rechnungslogik, Vergleichsfunktion, idempotenter
Replace-Plan, Dry-Run mit Blockern) und 19 synthetische Tests. Diese
Vorbereitung bildet das bisherige prozentuale Modell ab; die Dimension
`fee_model` samt Anlage-B-Logik (fixe Termin-Fee, keine Honorar-/
Dauerpflichtfelder) ist gemäß Umstellungsplan Arbeitspaket 4/5 noch zu
ergänzen. Nichts davon ist produktiv ausgeführt.

`service_rate` und die Honorarbegriffe müssen vor Schemafreigabe anhand
der aktuellen `sessions.price`, `commission`, `payout`- und
Rechnungspositionen fachlich eindeutig zugeordnet werden; die Feldnamen
behaupten keine noch ungeprüfte Gleichheit mit diesen Bestandsfeldern.
Die tatsächlichen Gruppierungsfelder müssen die bestehenden
Rechnungspositionen exakt reproduzieren (u. a. Bundle, Tarif/Preis,
notwendige Steuerklasse und Provisionssatz), aber nicht mehr Informationen
als nötig enthalten. Die Provisionsrate wird aus dem konkreten
Leistungszeitpunkt in `Europe/Vienna` und der damals gültigen
Coach-Statusperiode berechnet und im finalisierten Aggregat festgehalten:
vor Q4 2026 grundsätzlich 30 %, ab Q4 Partner 30 % und Netzwerk 25 %.
Ab dem jeweils wirksamen Vertragsbeginn der neuen Kooperationsverträge
gilt stattdessen die vereinbarte Vergütungsanlage (Deutschland:
Netzwerk 25 %/Partner 30 % des Nettohonorars; Österreich: fix
37,50 €/45,00 € netto je kostenpflichtigem Termin); frühere
Leistungszeiträume bleiben unverändert nach der alten Logik abgerechnet.
Spätere Statusänderungen dürfen das Aggregat nicht neu berechnen.

Das Aggregat enthält ausdrücklich **keine** Klient:innen-ID, `anfrage_id`,
`sessions.id`, exakte Leistungszeitpunkte, Kalenderevent-ID, Namen,
Kontaktdaten, Nachrichtendaten oder Hashes/Token, die eine Zuordnung
ermöglichen. Quartal, aggregierte Anzahl/Dauer, relevante Sätze/Beträge,
Coach und unvermeidbare Abrechnungsgruppen bleiben. Bei notwendigen
Korrekturen wird nach Freigabe ein gesonderter Coach-/Quartals-
Korrektureintrag mit Betrag, Buchungsbezug und nicht-klient:innenbezogenem
Grund geführt; er überschreibt weder freigegebene Abrechnungen noch eine
sevDesk-Rechnung.

| Datenklasse nach der Trennung | Inhalt und Ziel |
|---|---|
| Operative Klient:innendaten | Anfrageidentität, Kontakt-, Gesundheits-/Matchingdaten, Nachrichten, Recovery und nicht mehr benötigte Termine: nach Zweckende/Abschluss und erfüllten Sicherheitsprüfungen löschen; kein Vorrat für Wiederbuchung. |
| Personenbezogene Rechnungsbelege | Die konkrete Klient:innenrechnung und Felder, die gesetzlich auf dem Beleg erforderlich sind: im Original unverändert, getrennt und zugriffsbeschränkt aufbewahren. Nicht Teil des coachbezogenen Aggregats. |
| Coach-Abrechnungsdaten | Coach-ID, Periode, Anzahl/Dauer, notwendige Preis-/Steuergruppen, Historien-Provisionsrate, Honorar/Provision, Quartalsfreigabe und Rechnung-/sevDesk-Referenzen: solange konkret erforderlich speichern, ohne dauerhaften Client-/Session-Link. |
| Anonyme Auswertungsdaten | Nur Daten, deren Zuordnung zu Personen nach dokumentierter Prüfung irreversibel ausgeschlossen ist. Bis dahin gelten auch reduzierte oder aggregierte Daten als personenbezogen/pseudonymisiert; bei kleinen Gruppen zusätzliche Aggregation oder keine Veröffentlichung. |

Der interne Fremdschlüssel einer Rechnung zur operativen Anfrage kann
verhindern, dass `anfragen` gelöscht wird. Vor der Bereinigung sind deshalb
Beleginhalt und technischer Join getrennt zu behandeln: Der
gesetzlich erforderliche Beleg bleibt unverändert; eine nicht mehr
erforderliche interne Zuordnung darf nur mit bestätigter FK-/API-
Anpassung gelöst werden. Wenn das die Rechnung oder ihren vorgeschriebenen
Nachweis ändern würde, ist die Löschung zu stoppen und eine
rechtlich freigegebene Archivlösung zu entscheiden. Nicht stillschweigend
FK-Felder nullen oder invoice rows umschreiben.

Die Struktur ist nicht automatisch anonym: Ein Coach, ein kleiner
Abrechnungsbucket, ein seltener Tarif oder eine Kombination mit Kalendern
oder externen Unterlagen könnte eine Person indirekt erkennen lassen.
Bis eine dokumentierte Reidentifizierungsprüfung die Irreversibilität
bestätigt, sind Aggregate als personenbezogen oder zumindest
pseudonymisierungsbedürftig zu behandeln und zugriffsbeschränkt
aufzubewahren. Wo die gesetzliche Rechnung eine Klient:innenidentität
erfordert, bleibt diese nur auf dem geschützten Beleg und in dessen
konkret erforderlichen Verknüpfung; sie darf nicht aus dem Aggregat
rekonstruierbar sein.

Für historische `coach_quarter_releases.snapshot` ist eine einmalige
Inventur erforderlich: Die dokumentierte Snapshot-Funktion enthält
`sessions.id`, Leistungsdatum, `sessions.anfrage_id`, `anfragen.id`,
VAT-/Gruppierungsklassen sowie Coach-Steuerprofil. Bereits freigegebene
Quartale und Rechnungen dürfen weder neu berechnet noch in Betrag,
Provisionssatz, Status oder sevDesk-Referenz verändert werden. Entfernen
von alten Identifikatoren aus einem gespeicherten Snapshot wäre dennoch
eine Datenänderung und darf nur nach rechtlicher Freigabe mit einem
versionierten, geprüften Redaktionsverfahren erfolgen, das die freigegebenen
Finanzwerte byte-/fachlich nachweisbar erhält. Bis zu dieser Entscheidung
dürfen Altsnapshots nicht als anonym oder clientreferenzfrei bezeichnet
werden.

**Aggregation versus Einzelzeilen:** Aggregierte Coach-/Quartalsdaten sind
die bevorzugte langfristige Form, wenn sie die gesetzlichen Aufzeichnungen,
Steuerprüfung, Rechnungskorrekturen und den Abgleich bereits ausgestellter
Belege ausreichend belegen. Klient:innenfreie Einzelsitzungszeilen ohne
direkte ID bleiben wegen exaktem Datum, Coach, Dauer und Kalender-
Gegenwissen potenziell reidentifizierbar und liefern keinen automatischen
Anonymitätsgewinn. Sie kommen nur für konkret erforderliche, begrenzte
Korrekturzwecke in Betracht, mit festgelegter Frist und ohne persistente
Zuordnung zu einer Klient:innen- oder Session-ID. Eine pauschale
Zweijahresfrist ist nicht belegt; wenn eine konkrete Korrektur-/Anspruchs-
grundlage eine begrenzte Retention tatsächlich verlangt, nur die nötigen
Fälle/Felder speichern, Zweck und Löschdatum dokumentieren und regelmäßig
überprüfen. Sonst gilt die kürzere Löschung nach Abschluss und
Abrechnungsabgleich.

**ENTSCHEIDUNG ERFORDERLICH:** Aggregationsfelder, ausreichende
Abrechnungsnachweise, Historienbehandlung, Rechte, Fristen und
Verantwortlichkeiten durch Produkt, Datenschutz und Steuerberatung
freigeben; die Empfehlung ist keine Implementierungsfreigabe.

## 5. Vorgeschlagener kontrollierter Ablauf

1. **Berechtigung und Identifikation:** Betroffenenbezug und Auftrag
   verlässlich prüfen; nur ausdrücklich berechtigte serverseitige Akteure.
   Einen minimalen, zugriffsbeschränkten Bearbeitungsfall mit Zweck,
   Kategorien, Entscheidung, Prüftermin und nicht sensiblen Ergebniscodes
   anlegen. Keine Nachrichtentexte, Gesundheitsdaten, Tokens oder
   vollständigen Request-Bodies protokollieren. Personenbezug von
   Fall-ID/Hash anerkennen und deren eigene Retention festlegen.
2. **Inventur und Freeze:** Betroffene Anfrage(n), frühere Fachpersonen,
   Belege und externe Kopien eindeutig identifizieren. Einen dauerhaften
   Lösch-/Prüfstatus mit Versions- und Idempotenzschlüssel vorsehen.
   Alle Schreib- und Versandpfade einschließlich Webhooks, RPCs, Jobs,
   Recovery und Billing serverseitig kontrollieren; bereits begonnene
   Operationen drainieren oder als Blocker behandeln. Keine Guards oder
   Berechtigungen deaktivieren. Solange nicht alle Pfade denselben
   Schutz durchsetzen, keine Freigabe.
3. **Prüfung und Entscheidung:** Abschluss bzw. unabhängigen Anlass und
   die Bedingungen aus Abschnitt 3 je Kategorie prüfen. Eine Vorschau
   zeigt lediglich Kategorien, Blockercodes und erforderliche Entscheidungen
   ohne unnötige Inhalte. Autorisierte explizite Bestätigung; bei Konflikt,
   unvollständiger Inventur oder fehlendem Rechtsentscheid keine
   irreversible Mutation für die betroffene Kategorie.
4. **Externe Kopien kontrolliert behandeln:** Für konkret zugeordnete
   Kliententermine Kalenderzustand prüfen und nur nach Entscheidung
   bereinigen; Verfügbarkeitsblöcke `POISE VERFÜGBAR` niemals ändern oder
   löschen. Google-Fehler, fehlende Zuordnung und unbekanntes Ergebnis
   erzeugen einen sichtbaren offenen Schritt. E-Mail-Empfänger und
   Resend-Kopien sind nicht automatisch zurückrufbar: rechtlich und
   technisch mögliche Maßnahmen, Antwort und Grenzen dokumentieren.
   Fachpersonen als gegebenenfalls eigenständig Verantwortliche über
   zutreffende Anträge informieren, ohne eine Löschung ihrer Kopien zu
   behaupten. Newsletterbestände nur anhand ihrer eigenständigen
   Rechtsgrundlage und des konkreten Antrags bearbeiten.
5. **DB-Bereinigung:** Erst nach überprüften Voraussetzungen eine
   autorisierte, transaktionale, versionsgeprüfte und idempotente
   DB-Operation für die freigegebenen Kategorien durchführen. Anfrage,
   verknüpfte Zeilen und betroffene Billing-Quellen mit konsistenter
   Lock-Reihenfolge schützen; Inserts, Queue-Claims und neue externe
   Aktionen müssen dieselbe Sperr-/Versionsdisziplin einhalten.
   Abhängigkeiten in geprüfter FK-Reihenfolge behandeln, Billing-Daten
   gegen Referenzwerte verifizieren; Fehler oder unbekannte Constraints
   rollen die jeweilige DB-Transaktion zurück. Keine Annahme einer
   atomaren Transaktion über Supabase und externe Dienste.
6. **Teilzustände und Wiederaufnahme:** Persistente, minimale Zustände
   für Prüfung, extern ausstehend/unklar, DB-bereinigt, Nachprüfung und
   abgeschlossen vorsehen. Absturz, Timeout oder Wiederholung dürfen
   weder doppelte externe Effekte noch Wiederherstellung von Daten
   verursachen. Vor erneutem Versuch externen Ist-Zustand zuverlässig
   feststellen; bei unbekanntem Ergebnis manuell klären. Erfolg pro
   Speicherort nur nach überprüfbarem Nachweis; ausstehende Backups,
   Provider- und Empfängerkopien transparent als solche ausweisen.
7. **Nachkontrolle und Restore:** Operative Such-/Versandpfade, erlaubte
   Billing-Ansichten, Rechnungssummen und Providerantworten kontrollieren.
   Backup-Rotation, Zugriff, Fristen und Restore-Nachbearbeitung vorab
   festlegen. Ein datensparsames, befristetes Löschregister oder anderes
   geeignetes Verfahren muss Wiederaufleben nach Restore verhindern,
   ohne unnötig Identitäten unbegrenzt zu speichern. Backup-Löschung und
   externe Löschung nicht ohne Nachweis als erfolgt melden.

Die gewünschten Läufe **Anfang Februar (Q1–Q3 des Vorjahres)** und **im
April (Q4 des Vorjahres)** sind manuelle Kontroll-/Nachlauftermine, zum
Beispiel Februar 2027 für Q1–Q3 2026 und April 2027 für Q4 2026. Sie sind
weder gesetzliche Aufbewahrungsfristen noch eine Erlaubnis, eine bereits
früher nicht mehr benötigte Identitätsverknüpfung bis dahin zu behalten.
Nach bestandenem Fallabschluss und Quartals-/sevDesk-Abgleich soll der
autorisierte Löschschritt zeitnah erfolgen. Die Jahresläufe prüfen
übersehene oder damals belegbar blockierte Fälle erneut; dies beschreibt
keinen aktivierten Cronjob.

## 6. Externe Systeme und Datenkopien

- **Supabase:** aktive Daten, Logs, Exporte und Backups getrennt inventarisieren;
  Provider-Retention, selektive Löschbarkeit, Regions-/Zugriffs- und
  Restore-Verfahren sind zu bestätigen. IDs und Snapshots bleiben bei
  Rückverknüpfbarkeit personenbezogen.
- **Google Calendar:** Kliententermine und etwaige Teilnehmendenkopien
  getrennt von Verfügbarkeitsblöcken prüfen; Löschung eines konkreten
  Ereignisses beweist nicht automatisch Löschung aller Empfängerkopien.
- **Resend und E-Mail:** Versandmetadaten, Inhalte, Aufbewahrung,
  Löschmöglichkeiten und Postfächer einschließlich Fachpersonen klären.
  Bereits ausgelieferte E-Mails sind nicht pauschal rückholbar.
- **sevDesk:** Rechnungen und bestehende Belege nicht verändern oder
  löschen. Zugehörige Kontakte, Exporte und Aufbewahrung gesondert
  inventarisieren; keine Änderung ohne gesonderte Entscheidung.
- **Weitere Kopien:** Vercel-Logs, administrative Exporte, Support,
  Benachrichtigungen und gegebenenfalls historische Klaviyo-/andere
  Newsletterbestände auf konkreten Datenfluss prüfen. Unabhängige
  Newsletter-Einwilligungen nicht aus der Betreuung ableiten.

## 7. Umsetzungs- und Abnahmeschritte

1. Rechts- und Steuerentscheidung: aufbewahrungspflichtige Felder,
   § 132 BAO und gegebenenfalls längere Ausnahmen, Fristbeginn,
   Berechtigungen, Art.-9-Ausnahme, Ansprüche, Nachweise, Antragsfristen,
   Verantwortlichkeiten und externe Empfänger je Kategorie festlegen.
   Keine pauschale Übertragung berufsrechtlicher Pflichten der Fachpersonen.
2. Produktionszuordnung und tatsächlich deployten Commit ermitteln;
   produktives Schema, Constraints, Trigger, Policies, Rollen, RPCs,
   Providerkonfiguration und Datenflüsse nur bei konkret nachgewiesenen
   Lücken und nach gesonderter Freigabe **lesend** abgleichen. Bereits
   dokumentierte Befunde nicht als vollständigen Ist-Nachweis ausgeben.
3. Aggregation, Gruppierungsfelder, Korrekturweg und minimale
   Feld-/Rollenmatrix freigeben; Auswirkungen auf
   historische Zuordnung, Quartals- und Klient:innenrechnungen, Steuer,
   Provision und Korrekturen festlegen. Vorlagen für Datenschutzantworten
   sowie manuelle Reconciliation und Eskalation freigeben.
4. Auf separatem Branch künftige API-/UI-/Job- und gegebenenfalls
   Schemaänderungen entwerfen. Neue Migrationen, Rechte und Produktiv-
   Umsetzung benötigen ausdrückliche separate Freigaben. Das aktuelle
   Projektverzeichnis enthält parallele, teils uncommittete Arbeiten;
   sie dürfen nicht als produktiv oder als Teil dieser Aufgabe gelten.
5. Synthetische Tests und fachliche Abnahme, danach separater
   Migrations-, Rollout-, Monitoring- und Restore-Plan. Kein automatischer
   Löschjob, keine Aktivierung und keine produktive Löschung allein durch
   diesen Plan.

### Geplante technische Änderungspakete (nur Vorschlag)

1. **Schema/Quelle:** additive Aggregate-Tabelle mit `coach_id`,
   `billing_year`, `billing_quarter`, benötigter Bundle-/Tarif- und
   Steuerklassifizierung, angewandtem Provisionssatz, `session_count`,
   `total_duration_min`, abrechnungsrelevanten Summen,
   `calculation_version`, Finalisierungsstatus und fachlich notwendigem
   Audit-Metadatum. Keine Klient:innen-ID, `anfrage_id`, Session-ID,
   exaktes Datum/Uhrzeit, Kalender-ID oder Client-ID-Hash. RLS an,
   Browserzugriffe entzogen, ausschließlich notwendige Server-API-
   Berechtigungen. Eindeutigkeit/Idempotenz je Coach, Quartal und
   notwendiger Aggregationsgruppe; keine dynamischen Schlüssel, die
   einzelne Klient:innen encodieren. Historische `sessions.therapist_id`
   Werte können Coach-ID oder User-ID sein; vor Aggregation muss die
   Zuordnung eindeutig zu `team_members.id` aufgelöst werden. Unbekannte
   oder mehrdeutige Aliase blockieren statt falsch zuzuordnen.
2. **Billing-Projektion:** zentrale Berechnungsfunktion erzeugt aus
   abgeschlossenen Sessions und der zum Leistungszeitpunkt gültigen
   Statusperiode zunächst identische bisherige Einzelresultate und
   aggregiert danach dieselben Bundle-/Positionssummen. Verifiziere
   Aggregat gegen Sessions und gegen vorhandene freigegebene
   Quarter-/Invoice-Werte, bevor die Identitätsbeziehung entfernt werden
   kann. Fehlende Parent-Daten dürfen nicht als VAT=false oder
   employment-default interpretiert werden.
3. **Quartalsworkflow:** `coach_quarter_snapshot` und
   `coach_quarter_releases` auf clientreferenzfreie Aggregatversion
   umstellen; Stale-Invalidierung für noch offene Quartale beibehalten.
   Besonders zu prüfen und gezielt anzupassen sind die
   `coach_quarter_snapshot`-Funktion sowie die Session-/Anfrage-
   Invalidierung und Billing-Source-Guards aus
   `20261009000000_coach_quarter_release.sql` und
   `20261011000000_coach_invoice_creation_guards.sql`. Aggregatbildung,
   Snapshot-Freigabe und spätere Clientreferenzentfernung müssen denselben
   `lock_coach_billing`-/Versionsschutz verwenden; die auf
   `anfragen.invoice_with_vat` und `beschaeftigungsgrad` reagierenden
   Trigger können nach Trennung nicht weiter von der operativen
   Anfrageänderung abhängen. Der derzeitige Session-Delete-/Update-
   Invalidierungspfad darf eine freigegebene Abrechnung nicht bloß wegen
   des datenschutzbedingten Entfernens ihrer bereits archivierten Quelle
   auf `stale` setzen. Eine kontrollierte Finalisierungsoperation muss
   Aggregat und Abrechnungsstatus atomar unter dem Billing-Lock feststellen;
   alle übrigen Änderungen bleiben invalidierungspflichtig. Das darf nicht
   über einen ungeschützten, clientkontrollierten Bypass/Session-Flag
   erfolgen. Vorhandensein und Produktivstatus dieser Migrationen sind
   nicht aus dem Repository abzuleiten.
   Freigegebene Releases, `coach_invoices`, `billing_source_snapshot`,
   PDF/Line-Items und sevDesk-Claim-/Send-Status fachlich unverändert
   halten. Vorhandene Admin-Ausnahmen benötigen denselben expliziten
   Snapshot- und Audit-Schutz.
4. **APIs und Aufrufer:** `loadCoachBillingContext`,
   `calculateCoachBundles`, `controllingBilling`,
   Admin-/Coach-Billing-Routen, `invoices/load` und `invoices/save`
   auf die neue Quelle bzw. gespeicherte Rechnung umstellen. Historische
   Klient:innenrechnungen müssen anhand der unverändert aufbewahrten
   Rechnung weiterhin autorisiert les-/bearbeitbar sein, ohne eine
   operative `anfragen`-Zeile vorauszusetzen. Coach-sevDesk-Routen laden
   weiterhin ausschließlich den gespeicherten `coach_invoices`-Draft;
   bestehende externe Dokumente werden nicht neu erzeugt oder geändert.
5. **Finalisierung und Löschung:** atomarer DB-Teil sichert oder verifiziert
   Aggregat, Release-Status und Berechnungswerte unter denselben Coach-
   Billing-Locks, bevor FK-behaftete operative Kinder und `anfragen`-
   Bezug entfernt werden. Externe Systeme werden separat als kontrollierte
   Schritte mit `pending/unknown/confirmed` Status orchestriert; Fehler
   blockieren Erfolgsmeldung, nicht das Bearbeiten unabhängiger Rechte.
   Idempotenz und Parallelitätsregeln müssen neue Session-, Rechnungs-,
   Recovery- und Termin-Schreibpfade einschließen.
6. **Altbestand:** Inventur von `coach_quarter_releases.snapshot`,
   `coach_invoices.billing_source_snapshot`, `invoices`,
   Sitzungs-/Kalenderkopien und sevDesk-Referenzen. Für alte Snapshots
   separate Freigabe und getesteter Backfill/Redaktion: unveränderte
   freigegebene Beträge, Provisionssätze, Status und externe
   Rechnungsreferenzen nachweisen; bei fehlender Rechts-/Integritätsfreigabe
   stoppen. Keine pauschale Löschung über ein SQL-Kaskadenverhalten.

### Mindesttestfälle mit ausschließlich künstlichen Daten

- Abschlussstatus allein und ein erneuter Statuswechsel lösen keine
  Löschung aus; autorisierte Bestätigung und Blockerprüfung nötig.
- Offene Termine, beide Proposal-Formen, Slots, laufende Claims, Queue-Jobs
  und unklare Kalenderereignisse blockieren; der Verfügbarkeitsblock
  bleibt byte-/ereignisidentisch.
- Fehlende/`stale` Quartalsfreigabe, Snapshot-Abweichung, mehrere Coaches,
  offene Sitzungen/Rechnungen und unbekannte sevDesk-Zustände blockieren;
  freigegebene Ausnahmen nur entsprechend tatsächlichem Workflow.
- Vorher/nachher: Anzahl, Sitzung, Datum/Dauer, Coach-Aliase, Preis,
  Steuerbundle, Honorar, Provision und Rechnungsreferenzen stimmen;
  fehlende VAT-/Gruppierungsdaten verursachen Fehler statt falscher
  Standardwerte. Historische Rechnungen und Korrekturpfade bleiben lesbar
  und berechtigt; sevDesk-Belege werden nicht geändert.
- Reproduzierbarkeit: für synthetische Sessions vor Q4 2026 sowie Partner-
  und Netzwerk-Sessions ab Q4 2026 bleiben die Leistungsdatum-Rate,
  Coach-Honorar und Quartalssumme nach Entfernen aller Client-/Session-
  Referenzen exakt unverändert; Änderung späterer Statusperioden ändert
  keine finalisierten Aggregate oder Freigaben.
- Normale Änderungen an offenen Sessions/Anfragedaten markieren den
  betroffenen Quartalssnapshot weiter stale; die freigegebene,
  versionsgeprüfte Datenschutz-Finalisierung erhält dagegen exakt die
  bereits freigegebenen Summen und kann nicht von anderen Mutationen
  als Bypass missbraucht werden.
- Aggregat und Snapshot enthalten keine `anfrage_id`, `sessions.id`,
  exakten Sitzungstage, Kalender-IDs, direkten Identifikatoren oder
  rückverknüpfbare Hashes; Rechnungen bleiben unverändert. Seltene
  Bucket-Kombinationen werden auf Reidentifizierbarkeit geprüft und nicht
  ohne Nachweis als anonym klassifiziert.
- Idempotente Finalisierung erzeugt keine Doppelaggregate; ein Abbruch
  zwischen Aggregat, Release und Bereinigung hinterlässt einen sichtbaren
  Blockierzustand und kann sicher wiederaufgenommen werden. Backfill/
  Redaktion alter Snapshots erhält Freigabestatus, Beträge, Rate,
  Rechnungsreferenzen und Hash-/Integritätsnachweise gemäß freigegebenem
  Verfahren.
- Termin- und Abrechnungsabschluss vor dem jährlichen Lauf: zulässige
  Clientreferenzen werden früher entfernt; spätere Februar-/April-Läufe
  finden nichts erneut zu löschen und verändern keine Freigaben.
- Gesundheits-, Matching- und Nachrichtenfelder, Tokens und
  Recovery-Kopien sind tatsächlich entfernt; erforderliche Belege,
  unabhängige Newsletterbestände und minimal berechtigte Nachweise bleiben
  getrennt. Nicht verknüpfter Consent und unzuordenbare Events sind sichtbar.
- Widerruf, Löschantrag, Draft-Abbruch und Nichtvermittlung funktionieren
  unabhängig von `beendet`; partielle Aufbewahrung verhindert weder
  rechtzeitige Bearbeitung noch Löschung unabhängig entfernbarer Daten.
- Paralleltests: Recovery-Enqueue/Claim, Terminbuchung, Webhook,
  Nachrichtenversand, Coachwechsel, Session-/Invoice-Save und
  Löschentscheidung in beiden Reihenfolgen; keine neuen Inhalte nach
  Freeze und keine verlorenen Abrechnungsdaten.
- Unerwarteter FK, fehlende Rechte, Rollback, DB-Absturz, externe
  Timeouts/unklare Erfolge, erneuter Aufruf und Restore: kein falsches
  „vollständig gelöscht“, keine Doppelwirkung und keine unbemerkte
  Wiederherstellung. Unberechtigte erhalten keinen Zugriff.
