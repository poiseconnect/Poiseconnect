# Poise Connect – Lösch- und Aufbewahrungskonzept

**Arbeitsstand: 6. Dezember 2026. Entwurf, nicht freigegeben.** Dieses
Konzept betrifft Poise Connect; Website- und Shop-Daten benötigen eigene
Regeln. Es basiert auf bereits vorhandener Dokumentation und einzelnen
lokalen Statusnachweisen, nicht auf einer erneuten Gesamtprüfung oder einem
Produktivzugriff. Es begründet weder eine Freigabe zur Löschung noch eine
automatische Löschroutine. Neue Geschäftsgrundlage sind die
[AGB Dezember 2026](./agb-dezember-2026-aktualisiert.md) und der
[Kooperations- und Plattformdienstleistungsvertrag](./kooperationsvertrag-dezember-2026-aktualisiert.md)
mit den Vergütungsanlagen A (Deutschland, prozentuale Service Fee) und
B (Österreich, fixe terminabhängige Service Fee). Soweit Poise Daten im
Auftrag der Fachperson verarbeitet (siehe
[Rollenmatrix](./datenschutz-rollenmatrix.md)), richten sich Löschung und
Rückgabe zusätzlich nach deren Weisungen und der
[Auftragsverarbeitungsvereinbarung](./auftragsverarbeitungsvereinbarung-entwurf.md).

Die nachfolgenden Löschkriterien sind **vorläufige Vorschläge** und vor
Anwendung rechtlich und fachlich zu prüfen. Die gesetzliche Grundfrist für
bestimmte Abgabenunterlagen wird unten mit Quelle genannt; ihre
Anwendbarkeit auf konkrete Daten und weitere Fristen oder Prüfabstände
sind nicht freigegeben. Ein allgemeiner Hinweis auf eine Pflicht
rechtfertigt nicht die Aufbewahrung vollständiger Anfrageinhalte.

Nach bestätigter Auskunft der Betreiberin speichert Poise Connect keine
therapeutischen oder psychologischen Sitzungsnotizen und keine
Behandlungsdokumentation. Die Plattform speichert organisatorische
Sitzungs- und Termindaten, insbesondere Termine, Dauer, Fachpersonenzuordnung
und abrechnungsrelevante Sitzungsinformationen. Organisatorische Angaben
können dennoch einen Gesundheitsbezug erkennen lassen; sie sind gegebenenfalls
als Gesundheitsdaten nach Art. 9 DSGVO zu behandeln. Frei eingegebene
Anfrage- und Nachrichteninhalte können ebenfalls Gesundheitsdaten enthalten.
Eine gegebenenfalls außerhalb der Plattform geführte Dokumentation einer
Fachperson wird nicht durch dieses Konzept geregelt; die jeweilige
Verantwortlichkeit ist gesondert zu beurteilen.

## 1. Grundsätze und technischer Stand

- Für jede Datenkategorie sind Zweck, Rechtsgrundlage nach Art. 6 DSGVO und
  bei besonderen Kategorien zusätzlich Art. 9 DSGVO, Verantwortlichkeit,
  Speicherort, Fristbeginn und Löschkriterium verbindlich festzulegen.
  Eine Einwilligung wird nicht automatisch durch eine andere Rechtsgrundlage
  ersetzt.
- Widerruf, Löschbegehren, Abbruch, Vermittlungsende und Ablauf eines
  Zwecks sind **unterschiedliche Auslöser**. Ein Widerruf wirkt für die
  Zukunft, löscht aber vorhandene Daten technisch nicht automatisch. Ein
  Löschbegehren ist unter Berücksichtigung der gesetzlichen Voraussetzungen
  und Fristen zu bearbeiten; entgegenstehende Pflichten oder Ansprüche sind
  konkret zu prüfen, nicht pauschal zu unterstellen.
- Sofern zulässige Aufbewahrung nötig ist, nur erforderliche Daten für den
  festgelegten Zweck mit eingeschränktem Zugriff vorhalten. Sperrung,
  Pseudonymisierung und Archivierung sind keine Löschung; nur tatsächlich
  irreversible Anonymisierung beendet den Personenbezug.
- Die technische Endlöschung ist nicht als produktiv verfügbar bestätigt:
  Die [aktuelle lokale Route](../../app/api/requests/delete-forever/route.js)
  antwortet mit `503 REQUEST_DELETE_DISABLED`. Ein erweiterter Löschpfad
  wurde laut [P0-Abnahme](../privacy-p0-acceptance.md) isoliert getestet;
  seine Migration ist laut
  [Datenbankreferenz](../generated/database-schema.md) nicht angewendet.
  Historische Beschreibungen einer direkten Löschung betreffen einen
  früheren Stand. Der tatsächliche Produktionspfad ist nicht unabhängig
  verifiziert.
- Die produktive P0-Minimal-V2-Korrektur betrifft Berechtigungen und
  Messaging-Policies; sie ist **kein Lösch- oder Aufbewahrungssystem**.
  Vgl. [Produktionsabschluss](../privacy-p0-minimal-v2-production-readiness.md).
- Ein Papierkorb-, Abschluss- oder Gesprächsstatus bedeutet nicht, dass
  Inhalte entfernt wurden. Eine geschlossene Unterhaltung oder abgelaufene
  Zugangsberechtigung ist ebenfalls keine Löschung.

## 2. Kategorien und vorläufige Löschkriterien

### 2.1 Nicht abgeschlossene Anfrageentwürfe

- **Zweck:** Fortsetzung eines begonnenen Formulars und gegebenenfalls
  Rückkehr über einen sicheren Wiederherstellungsweg.
- **Mögliche Aufbewahrungspflichten:** Keine allgemeine Pflicht für einen
  unvollendeten Entwurf nachgewiesen; gesondert zu prüfen sind ein
  rechtmäßig erforderlicher Einwilligungsnachweis oder konkrete Ansprüche.
- **Vorschlag:** Abbruch, Widerruf, Löschbegehren oder seit der letzten
  relevanten Aktivität nicht fortgesetzter Entwurf löst eine Prüfung aus.
  Nach einer **noch festzulegenden, vorläufigen und rechtlich zu prüfenden
  Inaktivitätsfrist** nicht mehr benötigte Entwurfsdaten löschen;
  Nachweise und Recovery-Daten getrennt beurteilen. Fristbeginn und
  tatsächliche Aktivität sind zu definieren.
- **Technik:** Draft und reguläre Anfrage liegen laut
  [P0-Plan](../privacy-p0-remediation-plan.md) in derselben Tabelle.
  Ein allgemeiner produktiver Draft-Purge ist nicht nachgewiesen.
  Recovery-Challenges und Queue haben eigene Lebenszyklen; ein
  abgelaufener Zugang beweist keine sofortige Entfernung aller Queue-Daten.
- **Offen:** Inaktivitätsdefinition, zulässige Dauer, Behandlung aktiver
  Recovery-Jobs, Widerrufsfolgen, Providerkopien und sichere Löschmöglichkeit.

### 2.2 Nicht vermittelte Anfragen

- **Zweck:** Bearbeitung, Auswahl einer Fachperson, Kommunikation und
  Nachweis des Bearbeitungsstands.
- **Mögliche Aufbewahrungspflichten:** Keine pauschale Pflicht für
  sämtliche Anfrageinhalte belegt; konkrete Vertrags-, Nachweis- und
  Anspruchslagen sind im Einzelfall zu prüfen.
- **Vorschlag:** Ablehnung, Rückzug, endgültig erfolglose Vermittlung oder
  Löschbegehren führt zur Prüfung. Nach Ende des jeweiligen Zwecks und
  einer **vorläufig festzulegenden, rechtlich zu prüfenden Frist** nicht
  benötigte Inhalte und Verknüpfungen entfernen; begründete Ausnahmen nur
  für erforderliche Daten dokumentieren.
- **Technik:** Statusänderung oder Papierkorb löscht nicht. Der
  dokumentierte frühere direkte Löschversuch konnte durch Messaging- und
  Re-Engagement-Abhängigkeiten blockiert werden; aktueller Produktivstand
  und vollständige Fremdschlüssel sind nicht bestätigt.
- **Offen:** Wann Vermittlung endgültig beendet ist, Rechtsgrundlagen für
  erneute Kontaktaufnahme, Datenumfang, Frist, Aufbewahrungsausnahmen und
  Behandlung zugehöriger Kommunikationsdaten.

### 2.3 Abgeschlossene Anfragen und Betreuungen

- **Zweck:** Abschluss der Vermittlung, erforderliche Betreuung,
  Terminabwicklung, Kommunikation und gegebenenfalls Abrechnung.
- **Mögliche Aufbewahrungspflichten:** Für einzelne Rechnungs- und
  Buchhaltungsbelege können gesetzliche Pflichten bestehen.
  Dokumentationspflichten einer selbstständigen Fachperson sind nicht
  pauschal auf Poise oder die gesamte Plattformanfrage zu übertragen.
- **Vorschlag:** Ende der Betreuung beziehungsweise des jeweiligen
  Verarbeitungszwecks als Ausgangspunkt; nach Ablauf der **noch
  festzulegenden und rechtlich zu prüfenden Frist** nur erforderliche
  Belege und begründete Anspruchsdaten separat vorhalten, übrige
  Anfrageinhalte löschen. Offene Termine, Erstattungen und Ansprüche vor
  einer Löschung prüfen.
- **Geschäftsentscheidung für das Zielverfahren:** Nach bestätigtem
  endgültigem Betreuungsabschluss nicht mehr benötigte Kontaktdaten,
  Anfrage-, Gesundheits- und Matchingdaten, Nachrichten, Termine,
  Recovery-Daten und operative Verknüpfungen entfernen. Keine E-Mail
  für spätere Kontaktaufnahme oder Wiederbuchung zurückbehalten;
  konkret erforderliche Belege und unabhängige Newsletterbestände getrennt
  behandeln. Der
  [Implementierungsplan](./loeschkonzept-implementierungsplan.md)
  beschreibt Voraussetzungen und Blocker; dies ist noch nicht produktiv
  umgesetzt. Betroffenenrechte bleiben davon unabhängig.
- **Zeitpunkt:** Sobald Abschluss, relevante Sitzungen und die für die
  erforderliche Abrechnung nötigen Quartalsvorgänge nachweisbar finalisiert
  sind, soll die personenbezogene operative Zuordnung entfernt werden.
  Sie darf nicht nur wegen eines jährlichen Bereinigungstermins bis Februar
  oder April aufbewahrt werden. Eine konkrete gesetzliche Pflicht oder
  ungelöste Abrechnungs-/Korrekturanforderung kann einzelne Felder
  ausnehmen; dies ist je Fall zu dokumentieren.
- **Technik:** Status `beendet` ist keine Löschung. Ein durchgängiger
  produktiver Löschablauf über Anfragen, externe Kopien und Abhängigkeiten
  ist nicht nachgewiesen. Das Zielverfahren ist eine zeitlich begrenzte
  Erfassung der für den Betreuungs- und Abrechnungsprozess nötigen
  Sessionzuordnung und anschließende Aggregation ohne Klient:innen-ID.
- **Offen:** Verbindliches Betreuungsende, Rolle von Poise und der
  Fachperson, rechtlich ausreichende Abrechnungsaggregate, sachgerechte
  Fristen, zulässige getrennte Archivierung, Snapshot-Behandlung und
  Behandlung offener Vorgänge.

### 2.4 Gesundheits- und Matchingdaten

- **Zweck:** Bearbeitung und Vermittlung der Anfrage sowie passende Auswahl
  und gegebenenfalls Weiterbetreuung. Anliegen, Freitexte, Bewertungen und
  abgeleitete Informationen können Gesundheitsdaten enthalten.
- **Mögliche Aufbewahrungspflichten:** Keine generelle Pflicht zur
  Aufbewahrung aller Matching- und Gesundheitsfelder nachgewiesen.
  Für Poise geltende Pflichten, Nachweisinteressen und Ansprüche jeweils
  zweck- und verantwortlichenbezogen rechtlich prüfen; Pflichten von
  Fachpersonen nicht automatisch übertragen.
- **Vorschlag:** Widerruf, Löschbegehren, Wegfall des Vermittlungs- oder
  Betreuungszwecks oder Ablauf einer **noch nicht bestimmten, vorläufigen
  Frist** löst eine Prüfung aus. Ohne bestätigte weitere Rechtsgrundlage
  und Art.-9-Ausnahme nicht benötigte Gesundheits- und Matchingdaten
  einschließlich Kopien und abgeleiteter Werte löschen; notwendige
  Abrechnungs- und Nachweisdaten getrennt minimieren.
- **Technik:** Laut bestehender Dokumentation setzt der Widerruf einen
  Widerrufszeitpunkt, entfernt aber nicht automatisch gespeicherte Inhalte.
  Historische Handover-Pfade können Kopien erzeugen. Ein vollständiger
  produktiver feld- und kopienübergreifender Löschpfad ist nicht belegt.
- **Offen:** Reichweite der Einwilligung, zulässige Zwecke nach Widerruf,
  Rechtsgrundlage und Empfänger bei Coachwechsel, Kopieninventar sowie
  Fristen und wirksame Zugriffsbeschränkung.

### 2.5 Nachrichten

- **Zweck:** Kommunikation zwischen Klient:innen, Poise und Fachpersonen
  sowie gegebenenfalls Zustellungs- und Bearbeitungsnachweis.
- **Mögliche Aufbewahrungspflichten:** Eine pauschale Pflicht für sämtliche
  Nachrichtentexte ist nicht belegt; konkrete gesetzliche oder
  nachweisbezogene Anforderungen sind nach Inhalt und Zweck zu prüfen.
- **Vorschlag:** Nach Ende des Kommunikationszwecks und einer **noch
  festzulegenden, rechtlich zu prüfenden Frist** nicht mehr erforderliche
  Inhalte entfernen. Nachrichtentexte und technische Zustellereignisse
  getrennt beurteilen. Freitexte können Gesundheitsdaten enthalten.
- **Technik:** Conversations können geschlossen werden, Inhalte bleiben
  laut [Bestandsaufnahme](../privacy-audit-closeout.md) gespeichert.
  Ein Ablaufdatum allein belegt keinen Purge. Resend-Kopien werden nicht
  durch eine Anfrage-Statusänderung entfernt; Produktionsstand prüfen.
- **Offen:** Fristen und Ausnahmen je Nachrichtenart, Art.-9-Grundlage,
  Umgang mit Empfängerkopien und nachweisbarer Providerlöschung.

### 2.6 Organisatorische Termindaten

- **Zweck:** Verfügbarkeit, Buchung, Bestätigung, Änderung und Absage von
  Terminen; hierzu gehören Terminzeit, Dauer und Fachpersonenzuordnung.
- **Mögliche Aufbewahrungspflichten:** Eine allgemeine gesetzliche
  Mindestfrist für sämtliche rein organisatorischen Termine ist nicht
  nachgewiesen. Soweit ein konkreter Datensatz zugleich ein gesetzlich
  aufzubewahrender Buchungsbeleg oder dessen notwendiger Bestandteil ist,
  ist er nach Abschnitt 2.7 zu prüfen; nicht jeder Kalendereintrag ist
  automatisch ein solcher Beleg.
- **Vorschlag:** Nach Ende der Terminorganisation und gegebenenfalls
  einer **noch festzulegenden, vorläufigen und rechtlich zu prüfenden
  Frist** Daten entfernen, die weder für offene Vorgänge noch aufgrund
  eines konkret belegten Aufbewahrungsgrundes benötigt werden.
  Vorhandene Kalender- und Benachrichtigungskopien separat einbeziehen.
- **Technik:** Laut [P0-Plan](../privacy-p0-remediation-plan.md) können
  einzelne Termin-/Absageprozesse konkrete Kalendereinträge behandeln;
  eine vollständige produktive Löschsynchronisierung ist nicht belegt.
  Verfügbarkeitsblöcke sind unverändert zu lassen.
- **Offen:** Ende des organisatorischen Zwecks, Zeitraum, tatsächliche
  externe Kopien und Löschmöglichkeiten sowie Art.-9-Ausnahme, wenn die
  Verknüpfung von Termin und Fachperson Gesundheit erkennen lässt.

### 2.7 Abrechnungsrelevante Sitzungsdaten

- **Zweck:** Nachvollziehbare Abrechnung erbrachter Sitzungen, etwa anhand
  von Termin, Dauer, Fachpersonenzuordnung und erforderlichen
  Abrechnungsinformationen; keine therapeutische Dokumentation.
- **Mögliche Aufbewahrungspflichten:** § 132 BAO sieht für erfasste
  Bücher, Aufzeichnungen und zugehörige Belege grundsätzlich
  **sieben Jahre** vor; bei relevanten anhängigen Abgabenverfahren kann
  eine längere Aufbewahrung nötig sein. Die Frist wird grundsätzlich
  ab dem Ende des Kalenderjahres der letzten relevanten Eintragung
  berechnet. Ob eine konkrete Sitzungsinformation ein solcher
  aufbewahrungspflichtiger Datensatz ist, ist gesondert steuerrechtlich
  zu prüfen. Dies ist keine pauschale Siebenjahresfrist für alle
  Sitzungsdaten oder Kalenderkopien.
- **Geschäftsziel:** Coachidentität, Zahl der durchgeführten
  kostenpflichtigen Termine, Quartal, Tätigkeitsland, gültige
  Vergütungsanlage samt Vertrags-/Vergütungsversion, Kooperationsstatus,
  je nach Modell erforderlicher Tarif beziehungsweise fixe Service Fee je
  Termin, Honorar-/Bemessungswerte (nur Anlage A), Provisions-/Fee-Satz
  und -Betrag, Abrechnungsstatus und Rechnungsreferenzen für notwendige
  Buchhaltung erhalten. Eine dauerhafte
  Klient:innen-zu-Einzelsitzung-Verknüpfung ist
  nicht gewünscht, sofern sie nicht konkret erforderlich ist.
- **Vergütungsmodelle:** Für die österreichische fixe terminabhängige
  Service Fee (Anlage B) sind individuelles Beratungshonorar und
  Sitzungsdauer für Poises eigene Abrechnung nicht erforderlich; für die
  deutsche honorarabhängige Service Fee (Anlage A) bleibt die
  Netto-Bemessungsgrundlage erforderlich. Kostenlose Erstgespräche,
  unentgeltliche Einheiten und abgesagte oder nicht durchgeführte
  Termine sind gebührenfrei und dürfen in keiner Fee-Zählung erscheinen.
  Neue Modelle gelten nur ab dem jeweils wirksamen Vertragsbeginn; keine
  rückwirkende Veränderung historischer Abrechnungen. Welche
  Einzelterminnachweise als Grundaufzeichnungen gesetzlich erhalten
  bleiben müssen, ist steuerlich offen.
- **Vorschlag:** Nach Abschluss des Betreuungsvorgangs und der
  zugehörigen Quartalsabrechnung die notwendigen Finanzwerte in
  clientreferenzfreie Coach-/Quartalsaggregate überführen und die
  operative Einzelzuordnung entfernen. Aggregation muss alle erforderlichen
  Gebühren-, Umsatzsteuer- und Provisionsgruppen erhalten, darf aber keine
  Klient:innen-ID, Session-ID, exakten Sitzungstage, Kalenderreferenz oder
  rückverknüpfbare Hashes enthalten. Bis zur abgeschlossenen Prüfung nicht
  automatisch als anonym bezeichnen. Eine dauerhafte Detail-Einzelzeile
  ist nicht die Standardlösung.
- **Bereinigungstermine:** Anfang Februar Q1–Q3 des Vorjahres und im April
  Q4 des Vorjahres sind gewünschte organisatorische Kontroll-/Nachläufe
  (z. B. Februar 2027: Q1–Q3 2026; April 2027: Q4 2026), keine
  gesetzlichen Fristen und keine Mindestaufbewahrung. Wenn die
  erforderliche Abrechnung früher endgültig abgeschlossen ist, soll die
  nicht mehr erforderliche Klient:innenreferenz früher entfernt werden.
- **Zweijahresalternative:** Für eine pauschale zweijährige Speicherung
  einzelner Klient:innen-Sitzungszuordnungen ist bisher weder eine
  konkrete gesetzliche Pflicht noch eine notwendige Korrekturgrundlage
  belegt. Nur eine rechtlich geprüfte, tatsächlich notwendige Ausnahme
  rechtfertigt eine befristete Einzelfallaufbewahrung mit minimalem
  Umfang, beschränktem Zugriff, begründetem Fristbeginn und Reviewtermin.
  Ist der Zweck erfüllt, gilt die kürzere Frist.
- **Rechnungen:** Personenbezogene Angaben, die in einem gesetzlich
  erforderlichen Rechnungsbeleg enthalten sein müssen, bleiben im
  Originalbeleg unverändert und zweckgebunden gespeichert. Die
  grundsätzlich siebenjährige Frist des § 132 BAO (gegebenenfalls länger)
  wird nicht pauschal auf operative Anfrage-, Kalender- oder
  Einzelsitzungszuordnungen übertragen; Anwendbarkeit und Fristbeginn je
  Beleg sind steuerlich zu bestätigen.
- **Technik:** `sessions` ist die führende Quelle für abrechenbare
  Sitzungen. Ein feld- oder datensatzbezogener Lösch- und Archivierungsweg
  einschließlich Rechnungsbezug ist produktiv nicht belegt; keine
  pauschale Kaskadenlöschung. Abrechnungsberechnung und Rechnungszugriffe
  hängen im lokalen Arbeitsbaum teilweise von `anfragen` ab; eine
  Entfernung oder Minimierung erfordert daher kompatible Anpassungen und
  Nachweise wie im
  [Implementierungsplan](./loeschkonzept-implementierungsplan.md).
  Quartalssnapshots enthalten laut Repository-Modell derzeit individuelle
  Session-/Anfrage-IDs und sind daher noch keine clientreferenzfreie
  Aggregation. Freigegebene Beträge und sevDesk-Rechnungen dürfen nicht
  verändert werden; eine Entfernung alter IDs aus Snapshots benötigt eine
  separate Rechts-/Datenintegritätsentscheidung.
- **Offen:** Steuerlich relevante Felder, konkrete Fristberechnung und
  Ausnahmen, Gruppierung der Aggregate, rechtlich ausreichende Nachweise,
  Korrekturweg, Snapshot-Redaktion, Reidentifizierungsrisiko, Zugriffsschutz
  und gegebenenfalls Art.-9-Ausnahme. Dieselbe Information kann mehreren
  Zwecken dienen und ist je Zweck zu prüfen.

### 2.8 Einwilligungs- und Widerrufsnachweise

- **Zweck:** Dokumentation einer erteilten oder widerrufenen Einwilligung
  und erforderlicher Nachweis gegenüber betroffenen Personen oder Behörden.
- **Mögliche Aufbewahrungspflichten:** Die Rechenschafts- und
  Nachweispflicht ist zweckbezogen zu berücksichtigen; eine konkrete
  pauschale gesetzliche Nachweisfrist ist hier nicht festgestellt.
- **Vorschlag:** Nachweisumfang auf erforderliche Version, Zeitpunkt,
  Widerruf und datensparsame Zuordnung begrenzen. Nach Ende des
  nachgewiesenen Zwecks und Ablauf einer **noch festzulegenden, rechtlich
  zu prüfenden Nachweisfrist** löschen oder irreversibel anonymisieren.
  Löschung der Anfrage und Fortbestand des Belegs ausdrücklich abstimmen.
- **Technik:** Version, Tokenhash und Zeitpunkte sind laut
  [Bestandsaufnahme](../privacy-audit-closeout.md) vorgesehen. Eine
  lokale Migration enthält keine Fremdschlüsselkaskade für den Beleg;
  ein produktiver Aufbewahrungs- oder Löschprozess ist nicht nachgewiesen.
- **Offen:** Belegtextarchiv, Zuordnung ohne unnötige Gesundheitsdaten,
  Nachweisdauer, Lösch- und Widerrufspfad und Behandlung verwaister Belege.

### 2.9 Rechnungs- und Buchhaltungsdaten

- **Zweck:** Rechnungserstellung, Zahlungsabwicklung, Buchführung,
  Steuerpflichten und erforderliche Nachweise.
- **Mögliche Aufbewahrungspflichten:** Für einschlägige Bücher,
  Aufzeichnungen und zugehörige Belege gilt grundsätzlich die
  Siebenjahresfrist des § 132 BAO; Fristbeginn und mögliche Verlängerung
  siehe Abschnitt 2.7. Weitere Pflichten können je Belegart bestehen.
  Anwendbarkeit und Ausnahmen sind mit Steuer- und Rechtsberatung
  zu bestätigen.
- **Vorschlag:** Erforderliche Rechnungs- und Buchungsdaten getrennt von
  detaillierten Gesundheitsangaben aufbewahren. Nach Ablauf der konkret
  bestätigten Pflicht und sonstiger begründeter Anforderungen löschen oder
  irreversibel anonymisieren; bis dahin Zugriff zweckgebunden begrenzen.
  Eine zusätzliche Frist ist **noch nicht festgelegt**.
- Coachbezogene Quartalssummen, Honorare, Provisionsdaten und
  Rechnungsstatus sollen getrennt von Klient:innenidentität erhalten
  bleiben. Gesetzlich erforderliche personenbezogene Daten auf
  Klient:innenrechnungen bleiben unverändert im Beleg; andere
  Abrechnungsaggregate enthalten nach Zielbild keine identifizierenden
  Klient:innenreferenzen.
- **Technik:** Rechnungs- und Sitzungsdaten sowie gegebenenfalls sevDesk
  bilden getrennte Ablage- beziehungsweise Abrechnungswege. Ein
  vollständiger produktiver Archivierungs- und Löschprozess einschließlich
  externer Belege und Kopien ist nicht belegt.
- **Offen:** Anwendbare Pflichten je Beleg und Rolle, Fristbeginn,
  Verlängerungstatbestände, notwendige Sitzungsfelder, sevDesk-/E-Mail-
  Kopien und dokumentierte Löschung nach Fristablauf.

### 2.10 Technische Protokolle und Backups

- **Zweck:** Betriebs- und Missbrauchsschutz, Fehlerdiagnose,
  Nachvollziehbarkeit und Wiederherstellung.
- **Mögliche Aufbewahrungspflichten:** Für einzelne Nachweise oder
  Sicherheitsvorgänge können rechtliche Anforderungen bestehen; eine
  allgemeine Pflicht zur unbegrenzten Speicherung aller Logs oder Backups
  ist nicht nachgewiesen.
- **Vorschlag:** Logs nach jeweiligem Sicherheits- oder Betriebszweck
  minimieren und nach einer **noch festzulegenden, rechtlich zu prüfenden
  Frist** löschen. Backups nach freigegebenem Rotationsplan auslaufen
  lassen; Wiederherstellung nur kontrolliert und dokumentiert. Bereits
  wirksam gelöschte Daten dürfen nach einem Restore nicht unkontrolliert
  wieder für die laufende Verarbeitung verfügbar werden; eine sichere
  Nachbearbeitung ist vorher festzulegen.
- **Technik:** Ein manuelles Sicherungs- und Wiederherstellungsverfahren
  ist [dokumentiert](../operations/database-backup.md); aktuelle produktive
  Backup- und Providerretention sowie selektive Löschbarkeit sind dadurch
  nicht belegt. Recovery-Bereinigung ist laut älterem Audit teilweise
  opportunistisch; fehlgeschlagene Queue-Einträge und
  Re-Engagement-/Eventprotokolle benötigen eigene Regeln.
- **Offen:** Tatsächliche Log-, Backup-, Export- und Anbieterfristen,
  eingeschränkter Zugriff, Löschbarkeit, Behandlung gescheiterter Jobs,
  nicht zuordenbarer Events, Restore-Nachbearbeitung und Nachweisführung.

### 2.11 Beendigungsszenarien als getrennte Auslöser

Die folgenden Szenarien haben jeweils eigene Auslöser, Zuständigkeiten
und Prüfkriterien; keines ersetzt ein anderes:

- **Abgelehnte Anfragen** und **nicht zustande gekommene
  Beratungsverhältnisse:** Behandlung nach Abschnitt 2.2; keine
  Abrechnungsblocker, da keine kostenpflichtigen Einheiten entstanden
  sind.
- **Abgeschlossene Beratungsverhältnisse:** Behandlung nach
  Abschnitten 2.3 und 2.7 (Aggregation, dann Entfernen der operativen
  Zuordnung).
- **Beendigung der Plattformnutzung durch Klient:innen:** Die Beendigung
  berührt das Beratungsverhältnis mit der Fachperson nicht (AGB § 14);
  Poise prüft die eigenen Zwecke und löscht nicht mehr Benötigtes.
- **Beendigung des Kooperationsvertrags durch die Fachperson:** Zugang,
  Profil und Kennzeichnung enden (Kooperationsvertrag § 9). Poise
  ermöglicht den Export der für die Fachperson erforderlichen Daten und
  löscht im Auftrag verarbeitete Daten nach Weisung beziehungsweise
  AVV § 10; eigene Service-Fee-Belege von Poise bleiben nach diesem
  Konzept erhalten. Offene Abrechnungen bis Vertragsende abschließen;
  für danach außerhalb erbrachte Leistungen fällt keine Service Fee an
  und es entstehen keine neuen Daten.
- **Fortsetzung eines Beratungsverhältnisses außerhalb von Poise:**
  Keine weitere operative Verarbeitung durch Poise; Übergabe an die
  Fachperson im zulässigen Umfang, danach Löschprüfung der
  Plattformdaten.
- **Widerruf einer Einwilligung** und **datenschutzrechtliche
  Löschanträge:** eigene Auslöser nach Abschnitt 3; nicht durch
  Abrechnungs- oder Beendigungsprüfungen verzögern, soweit Daten
  unabhängig löschbar sind.

Offene Abrechnungen dürfen nicht automatisch die Löschung sämtlicher
hierfür nicht benötigter personenbezogener Daten verhindern. Bei
Auftragsverarbeitung sind die Weisungen der jeweiligen Verantwortlichen
und Art. 28 DSGVO zu berücksichtigen; externe Datenkopien, Backups,
Kalender, E-Mail-Dienstleister und gesetzliche Belegarchive sind je
Szenario einzubeziehen (Abschnitt 2.10 und
[Implementierungsplan](./loeschkonzept-implementierungsplan.md),
Abschnitt 6).

## 3. Vorgeschlagener Umgang mit einem Löschbegehren

**Entwurf, kein ausführbares Betriebsverfahren:**

1. Zuständigkeit und Identität angemessen prüfen; Zeitpunkt, Umfang und
   betroffene Datenkategorien datensparsam dokumentieren. Gesetzliche
   Antwortpflichten und Fristen berücksichtigen.
2. Zweck, Rechtsgrundlage und etwaige konkrete Aufbewahrungsgründe je
   Kategorie prüfen; Widerruf und Löschbegehren getrennt behandeln.
   Berechtigte Ausnahmen mit Grund, Umfang, zuständiger Person und
   nächstem Prüfzeitpunkt festhalten.
3. Zugehörige Anfragen, Kopien, Nachrichten, Recovery-Jobs, Termine,
   Einwilligungsnachweise und externe Empfänger identifizieren. Bei
   unbekannten Abhängigkeiten, laufenden Buchungen, Rechtsunsicherheit
   oder fehlender Löschmöglichkeit **nicht Erfolg melden**, sondern
   verantwortlich eskalieren.
4. Nach freigegebener Entscheidung betroffene interne und externe Daten
   durch jeweils berechtigte Stellen behandeln; Ergebnis je Speicherort
   nachhalten. Empfängerbenachrichtigung nach Art. 19 DSGVO prüfen.
   Bereits versandte E-Mails und unabhängige Kopien anderer Verantwortlicher
   können nicht pauschal zurückgerufen werden.
5. Abschluss, Teilablehnung oder Verzögerung nachvollziehbar und ohne
   unnötige sensible Inhalte dokumentieren; betroffene Person entsprechend
   den gesetzlichen Anforderungen informieren.

Kalenderbehandlung muss konkrete Kliententermine und freie Verfügbarkeiten
unterscheiden. `POISE VERFÜGBAR`-Blöcke dürfen nicht durch einen
Löschvorgang verändert werden. `sessions` bleibt die führende Quelle für
abrechenbare Sitzungen; weder Sitzungen noch Rechnungen dürfen pauschal
kaskadierend entfernt werden.

## 4. Freigabebedingungen

Vor Umsetzung oder Übernahme von Fristen in die öffentliche Erklärung:

1. Verantwortliche und Rechtsberatung legen Rechtsgrundlagen, konkrete
   Löschfristen beziehungsweise überprüfbare Kriterien, Fristbeginn,
   Ausnahmegründe und Widerrufsfolgen je Kategorie fest.
2. Steuerberatung bestätigt die für Poise einschlägigen Belegpflichten.
   Berufsrechtliche Pflichten selbstständiger Fachpersonen sind getrennt
   und nicht pauschal als Poise-Pflicht zu beurteilen.
3. Zuständige Betreiber bestätigen den tatsächlichen Produktionsstand,
   Abhängigkeiten und Löschmöglichkeiten einschließlich Supabase, Vercel,
   Google Calendar, Resend, sevDesk, weiterer Empfänger und Backups.
4. Ein späterer technischer Ablauf benötigt separate Freigabe, synthetische
   Tests, verlässliche Fehler- und Blockerbehandlung sowie überprüfbare
   Betriebs- und Restore-Regeln. Dieser Entwurf startet keinen Job.

## Quellen

- [Datenschutz-Bestandsaufnahme und Löschmatrix](../privacy-audit-closeout.md)
- [P0-Remediation und Löschabhängigkeiten](../privacy-p0-remediation-plan.md)
- [P0-Abnahme: lokal getesteter Kandidat](../privacy-p0-acceptance.md)
- [Produktionsabschluss P0-Minimal-V2](../privacy-p0-minimal-v2-production-readiness.md)
- [Datenbankreferenz](../generated/database-schema.md) und
  [Backup-Verfahren](../operations/database-backup.md)
- [DSGVO, insbesondere Art. 5, 6, 9, 17 und 19](https://eur-lex.europa.eu/eli/reg/2016/679/oj/deu)
- [§ 132 BAO, RIS](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10003940&Paragraf=132)
- [Aufbewahrungspflichten und Fristbeginn, WKO](https://www.wko.at/steuern/aufbewahrungspflichten-faq)
