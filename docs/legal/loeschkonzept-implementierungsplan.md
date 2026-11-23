# Poise Connect – Implementierungsplan für kontrollierte Datenlöschung

**Status: Entscheidungsvorlage, nicht implementiert und nicht freigegeben.**
Dieser Plan ergänzt das [Lösch- und Aufbewahrungskonzept](./loeschkonzept-entwurf.md)
auf Grundlage einer gezielten Prüfung des lokalen Arbeitsbaums und der
bestehenden Referenzen. Er ist weder eine Anweisung zur produktiven
Ausführung noch ein Nachweis einer vollständigen Produktionsinventur.
Keine produktiven Daten wurden für diesen Plan abgefragt oder verändert.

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
| `anfragen`: Identität, Kontaktdaten, `booking_token`, `anliegen`, Gesundheits-/Matchingfelder, `assigned_therapist_id`, `invoice_with_vat`, `beschaeftigungsgrad`, Draft-/Terminangaben | Formular, [Dashboard](../../app/api/dashboard/requests/route.js), [Abschluss](../../app/api/finish-coaching/route.js), Matching, Coachwechsel, Billing. Basisschema/FKs unvollständig bestätigt. | Operative Identität, Token, Inhalte und Verknüpfungen entfernen; nur tatsächlich erforderliche Billing-Felder geschützt erhalten oder in alternative Billing-Quelle übertragen. Kein stiller Default. |
| `sessions`: `anfrage_id`, `therapist_id`, `date`, `duration_min`, `price`, `commission`, `payout`, `google_event_id` | Führende Abrechnungsquelle; [Admin-Billing](../../app/api/admin/billing-sessions/route.js), [Coach-Billing](../../app/api/therapist/billing-sessions/route.js), [Sitzungsanlage](../../app/api/add-session/route.js). `therapist_id` kann Mitglieds- oder User-ID sein. | Erforderliche abrechenbare Sitzungsdaten und historische Zuordnung erhalten. Organisatorische und technische Kopien getrennt prüfen; nicht pauschal Sitzungen löschen oder vollständig sieben Jahre aufbewahren. |
| `invoices`: `anfrage_id`, Rechnungsnummer, Positionen, Anschrift, Name, E-Mail, Beträge | [Laden](../../app/api/invoices/load/route.js), [Speichern](../../app/api/invoices/save/route.js), Versand; Laden und Speichern benötigen im Arbeitsbaum eine Anfrage. | Gesetzlich und konkret erforderliche Belege unverändert geschützt erhalten. Eine darin erforderliche Kontaktangabe dient nicht Wiederansprache; überflüssige Angaben nur nach rechtlicher und technischer Prüfung behandeln. |
| `coach_invoices`, `coach_quarter_releases`, gegebenenfalls `coach_invoice_sevdesk_claims` und `coach_invoice_admin_decisions`; Snapshots/JSON | [Coach-Berechnung](../../app/lib/coachBilling.js), [Quartalsfreigabe](../../app/api/therapist/quarter-release/route.js), [sevDesk-Erstellung](../../app/api/sevdesk/create-and-send-coach-invoice/route.js). Quelländerungen können Freigaben veralten lassen; Snapshots können Referenzen und personenbezogene Inhalte enthalten. Einzelne Workflow-Erweiterungen sind nur Arbeitsbaumstand. | Belege, Summen, Referenzen und erforderliche nachvollziehbare Quellen erhalten. Snapshot-Inhalt und Korrekturbedarf feldweise prüfen; keine bestehenden sevDesk-Rechnungen verändern oder löschen. |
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

**Empfehlung zur Prüfung:** Option A zunächst bevorzugen, wenn
Datenschutzrecht, reales Schema und eine verbindliche Feld-/Zugriffsmatrix
die geforderte Minimierung erlauben. Falls eine Hülle unzulässige
Personenbezüge oder gefährliche operative Zugriffe dauerhaft erhält,
Option B wählen. Vor Entscheidung konkrete Felder, Rechnungsnachweis,
Nullability, historische Coachwechsel, Reports und Korrekturpfade mit
synthetischen Daten vergleichen. Das Pauschallöschen des Parent-Datensatzes
ohne Anpassung ist wegen Billing- und FK-Abhängigkeiten verworfen.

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

**ENTSCHEIDUNG ERFORDERLICH:** Option, Feldmatrix, Rechte, Fristen und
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
3. Option und minimale Feld-/Rollenmatrix freigeben; Auswirkungen auf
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
