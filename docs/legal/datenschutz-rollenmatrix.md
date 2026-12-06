# Poise – Datenschutzrechtliche Rollenmatrix (Entwurf)

**Arbeitsstand: 6. Dezember 2026. Entwurf, nicht rechtlich geprüft und
nicht freigegeben.** Grundlage sind die
[AGB Dezember 2026](./agb-dezember-2026-aktualisiert.md), der
[Kooperations- und Plattformdienstleistungsvertrag](./kooperationsvertrag-dezember-2026-aktualisiert.md)
mit Anlagen A/B sowie die tatsächliche technische Architektur von
Poise Connect. Die Einstufungen sind **Vorschläge anhand der tatsächlichen
Zwecke und Entscheidungsmöglichkeiten**; sie sind vor Verwendung in
Verträgen oder der Datenschutzerklärung rechtlich zu bestätigen. Eine
pauschale Einstufung sämtlicher Vorgänge als Auftragsverarbeitung ist
ausdrücklich nicht vorgesehen.

## 1. Grundsätze der Einordnung

- **Poise als eigenständige Verantwortliche:** überall dort, wo Poise
  Zwecke und Mittel selbst bestimmt – insbesondere Betrieb der öffentlichen
  Plattform, Entgegennahme und Organisation von Anfragen vor Übergabe an
  die ausgewählte Fachperson, eigene Service-Fee-Abrechnung, eigenes
  Marketing und Plattformsicherheit.
- **Fachperson als eigenständige Verantwortliche:** für die Durchführung
  der Beratung, die eigene fachliche Einschätzung, die eigene
  Honorargestaltung, die eigene berufliche Dokumentation außerhalb von
  Poise Connect und die Einhaltung eigener Verschwiegenheitspflichten
  (Kooperationsvertrag § 6, § 7).
- **Poise als Auftragsverarbeiterin (Art. 28 DSGVO):** dort, wo Poise
  personenbezogene Daten ausschließlich im Auftrag und nach Weisung der
  Fachperson verarbeitet – insbesondere bei der Verwaltung eigenständig
  gewonnener Klient:innen und bei der administrativen Unterstützung der
  Rechnungsstellung der Fachperson an ihre Klient:innen.
- **Gemeinsame Verantwortlichkeit (Art. 26 DSGVO):** nur, wenn Zwecke und
  Mittel tatsächlich gemeinsam festgelegt werden. Kandidaten sind unten
  gekennzeichnet; keine Einstufung ist bestätigt.

Beratungsverträge kommen unmittelbar zwischen Fachperson und Klient:in
zustande (AGB § 2, § 7); Poise erbringt keine Beratungsleistungen und
erhält keinen Einblick in vertrauliche Gesprächsinhalte
(Kooperationsvertrag § 6 Abs. 5).

## 2. Matrix je Verarbeitungsvorgang

Legende: V = eigenständige Verantwortliche, AV = Auftragsverarbeitung
durch Poise für die Fachperson, GV? = gemeinsame Verantwortlichkeit zu
prüfen. Alle Zeilen: **rechtlich nicht bestätigt**.

| Verarbeitungsvorgang | Vorgeschlagene Rolle Poise | Rolle Fachperson | Anmerkungen und offene Punkte |
|---|---|---|---|
| Öffentliche Website mypoise.de (Betrieb, Logs, Cookies, Newsletter) | V | – | Poise bestimmt Zwecke/Mittel allein. |
| Öffentliche Fachpersonenprofile (Erstellung, Pflege, Darstellung inkl. Netzwerk-/Partnerkennzeichnung) | V | Lieferantin der Inhalte, für Richtigkeit verantwortlich (KoopV § 7 Abs. 1) | Veröffentlichung im Rahmen des Kooperationsvertrags; GV? nur falls gemeinsame Zweckfestlegung festgestellt wird. |
| Such-, Filter- und thematische Orientierungsfunktion (Themenabgleich, Sortierung) | V | – | Poise legt Logik und Darstellung fest (AGB § 5, KoopV § 2.1, § 4). Fachpersonen liefern Themengewichte. Produktivstand enthält derzeit zusätzliche Faktoren; siehe [Umstellungsplan](./geschaeftsmodell-umstellung-implementierungsplan.md), AP 1/AP 2. |
| Kontaktaufnahme/Anfrageformular (Entgegennahme, Entwurf, Einwilligungen, temporäre Speicherung) | V | – | Bis zur Übermittlung an die ausgewählte Fachperson allein Poise. Einwilligungsmanagement liegt bei Poise. |
| Übermittlung der Anfrage an die ausgewählte Fachperson | V (für die Übermittlung) | V (ab Erhalt für eigene Bearbeitung) | Getrennte Verantwortlichkeiten („Controller-zu-Controller“) als Arbeitsannahme; ausdrückliche Einwilligung für Art.-9-Daten vor Übermittlung (AGB § 10). GV? rechtlich prüfen. |
| Anfragebearbeitung in Poise Connect (Status, Organisation, Admin-Sicht) | V | V für eigene fachliche Entscheidungen | Zweckgebundener administrativer Zugriff von Poise; Umfang des Admin-Zugriffs auf sensible Inhalte minimieren (siehe Umstellungsplan AP 3). |
| Terminbuchung, Kalenderintegration (Google Calendar), Erinnerungen | V (Plattformorganisation) | V (eigene Terminwahrnehmung) | AV-Einstufung denkbar, wenn Kalenderführung als reine Hilfstätigkeit für die Fachperson bewertet wird; rechtlich entscheiden. Keine sensiblen Inhalte in Kalendereinträgen. |
| Onlinegespräche (technische Infrastruktur/Videolink) | V (Bereitstellung) | V (Durchführung/Inhalte) | Tatsächlich genutzten Videodienst bestätigen; Poise ohne Zugriff auf Gesprächsinhalte. |
| Administrative Sitzungsdokumentation (Termin, Dauer, Zuordnung, abrechnungsrelevante Angaben) | V (für eigene Service-Fee-Zwecke); AV-Anteile prüfen | V (eigene Honorar-/Terminverwaltung) | Dieselben Felder dienen mehreren Zwecken; je Zweck trennen (siehe Abschnitt 3). Keine fachlichen Sitzungsnotizen in Poise Connect. |
| Rechnungsstellung der Fachperson an Klient:innen über Poise Connect (`invoices`) | **AV** | **V** | Poise unterstützt administrativ; Honorar, Inhalt und Versandentscheidung liegen bei der Fachperson. Weisungs-, Export- und Löschregeln in der [AVV](./auftragsverarbeitungsvereinbarung-entwurf.md). Gesetzliche Belegaufbewahrung der Fachperson beachten. |
| Service-Fee-Abrechnung Poise → Fachperson (Quartalsabrechnung, sevDesk) | **V** | Betroffene/Vertragspartnerin | Eigenes berechtigtes Abrechnungsinteresse und gesetzliche Pflichten von Poise. Datenminimierung je Vergütungsmodell (Anlage A/B); siehe Abschnitt 4. |
| Technischer Support | V | – | Zugriff nur anlassbezogen und protokolliert. |
| Gruppenangebote (Anmeldung über Plattform) | V (Kontaktvermittlung) | V (Durchführung, Teilnehmendenverwaltung) | Nur als aktive Verarbeitung beschreiben, wenn produktiv genutzt; derzeit kein produktiver Nachweis einer Gruppenfunktion in Poise Connect. |
| Supervision und kollegialer Austausch (Partnerstatus) | V (Organisation, Teilnahme) | V (eigene Fallverantwortung) | Grundsatz: anonymisierte Fallinformationen. Falls ausnahmsweise personenbezogene Falldaten: eigene Rechtsgrundlage, Verschwiegenheit, ggf. Einwilligung der Klient:in erforderlich; Regelung offen. |
| Verwaltung eigenständig gewonnener Klient:innen in Poise Connect | **AV** (für die Klient:innendaten) + V (für die eigene Service-Fee-Zählung) | **V** | Fachperson bringt eigene Klient:innen ein, holt Einwilligungen ein und informiert nach Art. 13/14; Poise verarbeitet im Auftrag. Für die Service-Fee benötigt Poise nur die abrechnungsrelevanten Angaben. Siehe Abschnitt 4 und AVV. |
| Beendigung der Zusammenarbeit, Datenexport (KoopV § 9 Abs. 8) | AV (Export für die Fachperson) + V (eigene Belege) | V | Export-/Löschprozess noch nicht implementiert; siehe Umstellungsplan AP 5. |
| Newsletter (Website/Shop, ActiveCampaign) | V | – | Unabhängige Einwilligung; nicht aus Betreuung ableiten. |
| Onlineshop shop.mypoise.de | V | – | Unverändert; durch die Geschäftsmodellumstellung nicht betroffen. |

## 3. Mehrfachzwecke derselben Daten

Administrative Sitzungs- und Termindaten dienen gleichzeitig:

1. der Organisation des Beratungsverhältnisses (Poise als Verantwortliche
   für die Plattformorganisation, Fachperson als Verantwortliche für ihre
   Terminwahrnehmung),
2. der Rechnungsstellung der Fachperson (Poise als Auftragsverarbeiterin),
3. der eigenen Service-Fee-Abrechnung von Poise (Poise als
   Verantwortliche).

Jeder Zweck ist getrennt zu beurteilen; der Wegfall eines Zwecks
rechtfertigt nicht automatisch die weitere Speicherung für die anderen.
Das [Löschkonzept](./loeschkonzept-entwurf.md) ordnet die Fristen je
Zweck zu.

## 4. Datenminimierung bei der Service-Fee (Anlage A/B)

Für die **eigene** Service-Fee-Abrechnung von Poise sind nach Zielbild
erforderlich (je Vergütungsanlage):

| Datum | Anlage A (DE, prozentual) | Anlage B (AT, fix je Termin) |
|---|---|---|
| Identität der Fachperson | erforderlich | erforderlich |
| Tätigkeitsland, Vertrags-/Vergütungsversion, Kooperationsstatus (historisch gültig) | erforderlich | erforderlich |
| Abrechnungsquartal | erforderlich | erforderlich |
| Anzahl tatsächlich durchgeführter kostenpflichtiger Termine | erforderlich | erforderlich |
| Nettohonorar je Beratungseinheit | erforderlich (Bemessungsgrundlage) | **nicht erforderlich** |
| Sitzungsdauer | nicht erforderlich für die Fee-Berechnung; nur falls anderweitig konkret begründet | **nicht erforderlich** |
| Service Fee je Termin / Prozentsatz | erforderlich | erforderlich |
| Abrechnungsbetrag, USt-Informationen, Rechnungsreferenzen | erforderlich | erforderlich |
| Klient:innenidentität oder Klient:innen-zu-Termin-Zuordnung | nach Zielbild **nicht dauerhaft erforderlich**; gesetzliche Einzelnachweise gesondert prüfen | nach Zielbild **nicht dauerhaft erforderlich**; gesetzliche Einzelnachweise gesondert prüfen |

Welche Einzelterminnachweise steuer- oder unternehmensrechtlich erhalten
bleiben müssen (z. B. als Grundaufzeichnung zur Fee-Berechnung), ist
**offen** und mit der Steuerberatung zu klären; siehe
[offene Punkte](./datenschutz-offene-punkte.md).

## 5. Erforderliche Vereinbarungen

1. **AVV nach Art. 28 DSGVO** für die in Abschnitt 2 als AV eingestuften
   Vorgänge: [Entwurf](./auftragsverarbeitungsvereinbarung-entwurf.md).
2. **Art.-26-Vereinbarung** nur, falls die rechtliche Prüfung für einzelne
   Vorgänge (Kandidaten: Profile, Übermittlung, Terminorganisation) eine
   gemeinsame Verantwortlichkeit feststellt. Dann sind Zuständigkeiten für
   Information, Betroffenenrechte und Anlaufstelle transparent
   festzulegen; ein wesentlicher Inhalt ist den betroffenen Personen
   verfügbar zu machen.
3. **Informationspflichten:** Poise informiert nach Art. 13 DSGVO für die
   eigenen Verarbeitungen (Datenschutzerklärung A–E). Die Fachperson
   informiert für ihre eigene Verarbeitung; bei eigenständig gewonnenen
   Klient:innen liegt die Erstinformation bei der Fachperson. Für Daten,
   die Poise nicht direkt bei der betroffenen Person erhebt, ist Art. 14
   DSGVO zu beachten.

## 6. Datenschutz-Folgenabschätzung (Art. 35 DSGVO)

Wegen der umfangreichen Verarbeitung besonderer Kategorien (Angaben zur
persönlichen Situation mit möglichem Gesundheitsbezug) in Verbindung mit
der thematischen Orientierungsfunktion ist zu prüfen, ob eine
**Datenschutz-Folgenabschätzung erforderlich** ist; die Positivlisten der
österreichischen Datenschutzbehörde (DSFA-V/DSFA-AV) sind heranzuziehen.
Die Prüfung und das Ergebnis sind zu dokumentieren. **Status: offen,
nicht begonnen.**
