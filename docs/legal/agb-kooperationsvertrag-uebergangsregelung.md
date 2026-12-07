# AGB und Kooperationsvertrag – Veröffentlichung, Versand und Übergangsregelung

**Status: Entscheidungs- und Prüfvorlage. Stand: 7. Dezember 2026.
Nicht rechtlich geprüft.** Grundlage:
[AGB Dezember 2026](./agb-dezember-2026-aktualisiert.md),
[Kooperations- und Plattformdienstleistungsvertrag mit Anlagen A/B](./kooperationsvertrag-dezember-2026-aktualisiert.md),
[Umstellungsplan](./geschaeftsmodell-umstellung-implementierungsplan.md)
(Befund 0, Abweichungen A1–A4) sowie der am 7. Dezember 2026 gegen
`origin/main` verifizierte Produktivstand. **Die Vertragsdokumente
selbst wurden nicht verändert**; Änderungsvorschläge stehen gesammelt
in Abschnitt 5.

## 1. Leitfrage und Ergebnis

**Frage:** Können die aktualisierten AGB und Kooperationsverträge
bereits veröffentlicht beziehungsweise versendet werden, wenn die
technische Umstellung erst anschließend erfolgt?

**Ergebnis (Kurzfassung):**

- **Kooperationsvertrag: ja.** Er kann nach anwaltlicher Prüfung sofort
  versendet und unterzeichnet werden, wenn ein **zukünftiger
  Vertragsbeginn** vereinbart wird (Empfehlung: einheitlich zu einem
  Quartalsbeginn) und die Übergangsbestimmungen aus Abschnitt 4
  aufgenommen werden. Bis zum Vertragsbeginn gilt die bisherige
  Grundlage unverändert weiter (§ 10 Abs. 6 des neuen Vertrags stützt
  das bereits).
- **AGB: ja, mit zukünftigem Geltungsdatum.** Eine Veröffentlichung
  „gültig ab [Datum]“ ist möglich. Die AGB dürfen aber erst an dem Tag
  **in Geltung treten**, an dem das Formular die in Abschnitt 2.2
  genannten Mindestanpassungen erhalten hat – sonst beschreiben sie
  eine Plattform, die so nicht existiert, und können mangels
  Bestätigungsmöglichkeit gar nicht wirksam einbezogen werden.

## 2. AGB

### 2.1 Einbeziehung und Geltung

- AGB § 2 und § 15: Es gilt die zum Zeitpunkt des Vertragsabschlusses
  gültige, unter `mypoise.de/agb` abrufbare Fassung; Nutzer:innen
  erkennen die AGB **durch ausdrückliche Bestätigung** an. Die AGB
  wirken damit nur für neue Vorgänge ab Geltungsbeginn; bestehende
  Vorgänge bleiben bei der bisherigen Grundlage („Änderungen bestehender
  Vertragsverhältnisse … nach Maßgabe der gesetzlichen Vorschriften“).
- **Befund Produktivstand:** Das produktive Anfrageformular enthält
  derzeit **keine AGB-Bestätigungs-Checkbox** (nur Kenntnisnahme der
  Datenschutzerklärung, Online-Setting, Selbstgefährdungs-Hinweis,
  optionale Erinnerung). Eine „ausdrückliche Bestätigung“ im Sinne von
  § 15 ist technisch nicht möglich, bevor die Checkbox ergänzt ist.

### 2.2 Mindestvoraussetzungen vor Geltungsbeginn der AGB

Zwingend, weil die AGB sonst inhaltlich unzutreffend wären oder nicht
einbezogen werden können:

1. **AGB-Checkbox** mit Verlinkung der Fassung und versioniertem
   Nachweis (Teil von Arbeitspaket 2).
2. **Abweichung A3 beheben:** AGB § 5 sagt, die Auswahl sei „nicht auf
   die durch die Orientierungsfunktion angezeigten Fachpersonen
   beschränkt“. Produktiv werden nur Fachpersonen mit Themenwert > 0
   angezeigt. Vor Geltungsbeginn vollständige Liste anzeigen oder einen
   gleichwertigen Auswahlweg schaffen.
3. **Abweichung A1 beheben oder AGB-Text anpassen:** AGB § 5/§ 10
   beschreiben einen Abgleich der „selbst ausgewählten Themengebiete“
   mit den Themenschwerpunkten. Produktiv fließen zusätzlich
   Leidensdruck, Diagnose, Ausbildungsrolle und das interne
   Qualifikationsmerkmal ein. Entweder Score vor Geltungsbeginn
   bereinigen (empfohlen, siehe Bewertung in der
   [Statusübersicht](./rechtsdokumente-status-uebersicht.md)) oder die
   AGB-Formulierung erweitern (Änderungsvorschlag 5.1).

Nicht zwingend vor Geltungsbeginn: UI-Begriffe (A4), Dashboard-Texte,
Export, Aggregate – diese betreffen das Verhältnis zu Fachpersonen oder
interne Abläufe.

### 2.3 Empfohlener Ablauf

1. Anwaltliche Prüfung der AGB-Fassung (inklusive der redaktionellen
   Hinweise in 5.3).
2. Veröffentlichung auf WordPress mit klarem Hinweis: „Diese Fassung
   gilt ab dem [Datum F12]. Bis dahin gilt die Fassung vom [Datum der
   aktuellen Fassung].“
3. Geltungsbeginn am Tag der Formularumstellung (AGB-Checkbox + A1/A3).
4. Gleichzeitig: Ersetzung der Ist-Datenschutzerklärung durch die
   [Ziel-Fassung](./datenschutzerklaerung-ziel-fassung.md).

## 3. Kooperationsvertrag mit Anlagen A/B

Der Vertrag kann vor der technischen Umstellung versendet und
unterzeichnet werden. Wirksamkeit und Risiken je Prüfpunkt:

### 3.1 Bestehende Beratungsverhältnisse

Unkritisch. Beratungsverträge bestehen unmittelbar zwischen Fachperson
und Klient:in (§ 1 Abs. 4) und werden vom neuen Kooperationsvertrag
nicht berührt. Zu regeln ist nur die **Abrechnungsseite**: Für laufende
Beratungsverhältnisse gilt ab Vertragsbeginn die neue Vergütungsanlage
für **ab diesem Zeitpunkt erbrachte** kostenpflichtige Termine
(Leistungsdatum-Prinzip, Zeitzone Europe/Vienna – entspricht der
bestehenden Abrechnungslogik). Übergangsbestimmung Abschnitt 4 Nr. 3.

### 3.2 Historische Abrechnungen

Geschützt durch § 10 Abs. 6 Satz 2 („Bereits entstandene Rechte und
Ansprüche bleiben unberührt“). Die Übergangsbestimmung sollte
klarstellen: Leistungszeiträume vor dem Vertragsbeginn werden
ausschließlich nach der bisherigen Vereinbarung abgerechnet; bereits
freigegebene Quartale, erstellte Rechnungen und sevDesk-Belege bleiben
unverändert. Das deckt sich mit dem technischen Historienschutz
(Umstellungsplan AP 4 Nr. 6).

### 3.3 Unterschiedliche Vertragsbeginnzeitpunkte

Hauptrisiko: **gemischte Quartale** (altes Provisionsmodell und neue
Anlage im selben Quartal) und ein langer Parallelbetrieb zweier
Modelle. Empfehlung:

- **Einheitlicher Vertragsbeginn für alle Fachpersonen zu einem
  Quartalsbeginn** (z. B. 1. April 2027 oder 1. Juli 2027, abhängig vom
  Abschluss von Arbeitspaket 4 – Entscheidung F12).
- Falls individuelle Termine unvermeidbar sind: Klausel „Vertragsbeginn
  ist jeweils der Beginn des auf die Unterzeichnung folgenden
  Abrechnungsquartals“ (Änderungsvorschlag 5.2 a). Dann bleibt jedes
  Quartal je Fachperson eindeutig einem Modell zugeordnet.
- Technisch muss die Abrechnung die je Leistungsdatum gültige
  Vergütungsanlage auflösen (geplante Vertragskonditionstabelle,
  Umstellungsplan AP 4 Nr. 1); vor dem jeweiligen Vertragsbeginn gilt
  unverändert die bisherige Logik.

### 3.4 Neue Service-Fee-Modelle (Anlagen A/B)

- **Anlage A (DE, 25 %/30 % des Nettohonorars):** entspricht strukturell
  der bestehenden prozentualen Berechnung; technisch sofort abbildbar.
  Offen: Zuordnung Netzwerk/Partner je Fachperson und
  Reverse-Charge-Bestätigung durch die Steuerberatung.
- **Anlage B (AT, fix 37,50 €/45,00 € netto je Termin):** existiert
  technisch **nicht** (Umstellungsplan AP 4 Nr. 3). Vor dem ersten
  unter neuem Vertrag abzurechnenden Quartal muss entweder die
  Anlage-B-Logik produktiv und getestet sein oder eine dokumentierte
  **manuelle Übergangsabrechnung** vereinbart werden (Anzahl
  kostenpflichtiger Termine × fixer Satz; die Terminzählung liefert
  Poise Connect bereits heute). Empfehlung: Vertragsbeginn erst nach
  AP-4-Schattenlauf; sonst manuelle Abrechnung ausdrücklich in die
  Übergangsbestimmung aufnehmen (Abschnitt 4 Nr. 5).
- **Gebührenfreie Einheiten** (§ 5 Abs. 6): Die heutige Berechnung
  behandelt Termine mit Preis ≤ 0 als Fehler statt als „fee-frei“;
  dieser Punkt ist vor der ersten Abrechnung nach neuem Vertrag zu
  lösen (AP 4 Nr. 4) oder im manuellen Übergang zu berücksichtigen.
- **Umsatzsteuer:** AT-Pfad derzeit 20 %, DE Reverse-Charge – beides
  durch die Steuerberatung für die neuen Modelle bestätigen lassen.

### 3.5 Thematische Orientierungsfunktion

§ 2.1 und § 4 beschreiben einen rein thematischen Abgleich. Produktiv
weicht die Funktion ab (A1–A3). Liegt der Vertragsbeginn vor
Arbeitspaket 2, beschreibt der Vertrag eine Leistung unzutreffend.
Lösung: Übergangsbestimmung Abschnitt 4 Nr. 6 (Funktionen werden bis
zur Umstellung in der bestehenden Form erbracht) **oder**
Vertragsbeginn nach AP 2. Da die Fachpersonen durch die Ist-Funktion
nicht benachteiligt werden, ist die Übergangsbestimmung vertretbar;
anwaltlich bestätigen lassen.

### 3.6 Eigenständig gewonnene Klient:innen

§ 4 Abs. 6 setzt eine Anlagefunktion voraus, die noch nicht
implementiert ist (AP 3). Folgen:

- Die Service Fee fällt ohnehin nur für „über Poise Connect
  abgewickelte“ Termine an (§ 5 Abs. 4); ohne Anlagefunktion entsteht
  insoweit weder Pflicht noch Fee – kein rechtliches Problem, aber eine
  Erwartungslücke.
- Übergangsbestimmung Abschnitt 4 Nr. 7: Funktion wird schrittweise
  bereitgestellt; bis dahin keine Dokumentationspflicht nach § 4 Abs. 8
  für eigenständig gewonnene Klient:innen.
- **Gleichzeitig mit der Bereitstellung** muss die
  [Auftragsverarbeitungsvereinbarung](./auftragsverarbeitungsvereinbarung-entwurf.md)
  abgeschlossen sein (Poise verarbeitet diese Klient:innendaten im
  Auftrag der Fachperson). Empfehlung: AVV von Anfang an mit dem
  Kooperationsvertrag versenden (§ 7 Abs. 8 sieht das vor).

### 3.7 Noch nicht implementierte Funktionen (Übersicht)

| Vertragszusage | Produktivstand | Behandlung |
|---|---|---|
| Quartalsprüfung/-bestätigung durch Fachperson (§ 5 Abs. 8) | vorhanden (Quartalsfreigabe) | keine |
| Abrechnung ohne Freigabe mit Einwendungsrecht (§ 5 Abs. 9) | Admin-Weg ohne Audit-Dokumentation | vor erster Anwendung Audit-Weg umsetzen (AP 4 Nr. 5) |
| Statusdokumentation in Poise Connect (§ 3.3) | Statusperiodenmodell nur im Arbeitsbaum, nicht produktiv | vor Vertragsbeginn produktiv nehmen oder Status zunächst in Textform dokumentieren |
| Anlage eigenständig gewonnener Klient:innen (§ 4 Abs. 6) | nicht implementiert | Übergangsbestimmung Nr. 7 |
| Datenexport bei Beendigung (§ 9 Abs. 8) | nicht implementiert | Pflicht entsteht erst bei Beendigung; manueller Export als Interim zusichern (AVV § 10) |
| Anlage-B-Abrechnung (§ 5 Abs. 3) | nicht implementiert | Abschnitt 3.4 |

## 4. Vorschlag: Übergangsbestimmungen

Vorschlag für eine **gesonderte Anlage „Übergangsbestimmungen“** zum
Kooperationsvertrag (alternativ als § 11). **Textvorschlag zur
anwaltlichen Prüfung – nicht in das Vertragsdokument eingearbeitet:**

> **Übergangsbestimmungen**
>
> 1. Dieser Vertrag tritt am **[Vertragsbeginn, F12]** in Kraft
>    („Vertragsbeginn“). Der Vertragsbeginn fällt auf den Beginn eines
>    Abrechnungsquartals.
> 2. Bis zum Vertragsbeginn gilt die bisherige vertragliche Grundlage
>    der Zusammenarbeit unverändert fort.
> 3. Die Vergütungsanlage dieses Vertrages gilt für kostenpflichtige
>    Beratungstermine, die **ab dem Vertragsbeginn tatsächlich
>    durchgeführt** werden (maßgeblich ist das Leistungsdatum).
>    Leistungszeiträume vor dem Vertragsbeginn werden ausschließlich
>    nach der bisherigen Vereinbarung abgerechnet. Bereits erteilte
>    Quartalsfreigaben, erstellte Abrechnungen und Rechnungen bleiben
>    unverändert.
> 4. Der zum Vertragsbeginn vereinbarte Kooperationsstatus entspricht
>    dem zuletzt dokumentierten Status, sofern im Vertragsformular
>    nichts anderes vereinbart ist.
> 5. Soweit einzelne Abrechnungsfunktionen für die vereinbarte
>    Vergütungsanlage in Poise Connect noch nicht bereitstehen, erfolgt
>    die Abrechnung übergangsweise auf Grundlage der in Poise Connect
>    dokumentierten Termindaten in Textform; die Prüf- und
>    Einwendungsrechte der Fachperson nach § 5 bleiben unberührt.
> 6. Die in § 2 beschriebenen digitalen Funktionen werden laufend
>    weiterentwickelt. Bis zum Abschluss der angekündigten technischen
>    Umstellung werden die Such-, Filter- und Orientierungsfunktionen
>    in ihrer bestehenden Form erbracht; § 8 Abs. 3 gilt entsprechend.
> 7. Die Nutzung von Poise Connect für eigenständig gewonnene
>    Klient:innen (§ 4 Abs. 6) steht ab der Bereitstellung der
>    zugehörigen Funktion zur Verfügung; bis dahin bestehen insoweit
>    keine Dokumentationspflichten nach § 4 Abs. 8 und fällt insoweit
>    keine Service Fee an. Voraussetzung der Nutzung ist der Abschluss
>    der Vereinbarung zur Auftragsverarbeitung (§ 7 Abs. 8).

Für die **AGB** genügt statt einer Übergangsklausel die zeitliche
Steuerung (Abschnitt 2.3); ein Übergangshinweis auf der Website
(„gültig ab …“) ist ausreichend, weil die AGB nur für ab dann
bestätigte Vorgänge gelten.

## 5. Änderungsvorschläge an den Vertragsdokumenten (separat, nicht eingearbeitet)

### 5.1 AGB (nur erforderlich, falls Geltungsbeginn **vor** der Score-Bereinigung gewünscht ist)

- § 5/§ 10: Beschreibung der Orientierungsfunktion erweitern, z. B.:
  „Die Reihenfolge kann zusätzlich berufliche Qualifikationsmerkmale
  der Fachpersonen sowie – auf Grundlage Ihrer ausdrücklichen
  Einwilligung – Ihre Angaben zur empfundenen Belastung
  berücksichtigen.“ **Empfehlung: stattdessen Score bereinigen und AGB
  unverändert lassen.**

### 5.2 Kooperationsvertrag

a) **Vertragsbeginn-Klausel** (Vertragsabschluss-Block): „Vertragsbeginn
   ist der Beginn des auf die Unterzeichnung folgenden
   Abrechnungsquartals, frühestens der [F12].“
b) **§ 5 Abs. 4 – Definition „tatsächlich durchgeführt“:** ergänzen,
   wann ein Termin als durchgeführt gilt (z. B. stattgefundene
   kostenpflichtige Beratungseinheit unabhängig von der Zahlungsart;
   kurzfristige Absagen und Ausfallhonorare ausdrücklich regeln –
   derzeit offen, ob ein verrechnetes Ausfallhonorar eine Fee auslöst).
c) **§ 7 Abs. 8 konkretisieren:** „…, insbesondere die als Anlage
   beigefügte Vereinbarung zur Auftragsverarbeitung gemäß Art. 28
   DSGVO“, damit die AVV fester Vertragsbestandteil wird.
d) **Übergangsbestimmungen** gemäß Abschnitt 4 als Anlage C aufnehmen.

### 5.3 Redaktionelle Hinweise (beide Dokumente)

- Durchgängig grammatikalisch unvollständige Formen „den Klient“ /
  „die Klient“ (z. B. AGB § 2, § 6, § 7; KoopV § 1 Abs. 4, § 4) –
  vermutlich Suchen-und-Ersetzen-Rest von „Klient:innen“.
- AGB § 1: doppelter Punkt am Ende des Aufzählungspunkts „… der
  Fachpersonen..“; AGB-Fassungsplatzhalter „\[Dezember/2026\]“ füllen.
- KoopV: Anschrift von Poise ist noch Blankofeld; Firmenbuchnummer und
  E-Mail ergänzen (Konsistenz mit AGB § 1).

## 6. Anwaltlich zu prüfende Punkte (dieses Dokument)

1. Wirksamkeit der Übergangsbestimmungen (Abschnitt 4), insbesondere
   Nr. 5 (Übergangsabrechnung in Textform) und Nr. 6
   (Leistungsbeschreibung während der Übergangsphase).
2. Einbeziehungsvoraussetzungen der AGB gegenüber Verbraucher:innen
   (ausdrückliche Bestätigung, Sprache, Transparenzgebot) und die
   Frage, ob für Bestandsklient:innen ein Informationsschreiben nötig
   ist, obwohl sich deren Rechtsverhältnis nicht verschlechtert.
3. Ausfallhonorar-/Stornokonstellationen in § 5 Abs. 4/6 (Vorschlag
   5.2 b).
4. AGB-/KoopV-Konsistenz mit der jeweils veröffentlichten
   Datenschutzerklärung zum Geltungsbeginn (Ist- vs. Ziel-Fassung).
