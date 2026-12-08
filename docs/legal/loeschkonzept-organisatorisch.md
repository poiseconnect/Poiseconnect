# Poise Connect – Organisatorisches Löschkonzept (Betriebsfassung)

**Status: finalisierte organisatorische Fassung zur Inkraftsetzung
durch die Betreiberin, vorbehaltlich der rechtlichen und steuerlichen
Bestätigung der in Abschnitt 6 vorgeschlagenen Fristen. Stand:
7. Dezember 2026.** Dieses Dokument ist die betriebliche Umsetzung des
[Lösch- und Aufbewahrungskonzepts](./loeschkonzept-entwurf.md)
(fachliche Analyse je Datenkategorie) und des
[technischen Implementierungsplans](./loeschkonzept-implementierungsplan.md).
Es unterscheidet verbindlich zwischen dem, was **heute manuell möglich**
ist, dem, was **technisch noch fehlt**, der **zukünftigen
automatisierten Bereinigung** und den **gesetzlichen
Aufbewahrungspflichten**. Es startet keinen automatischen Prozess und
erlaubt keine Löschung ohne die in Abschnitt 2 beschriebenen Freigaben.

## 1. Geltung, Rollen und Grundsätze

- Gilt für Poise Connect (app.mypoise.de). Website und Shop benötigen
  eigene Regeln (siehe Datenschutzerklärung, Abschnitte B und D).
- **Zuständig für Entscheidungen** über Löschungen ist die Betreiberin
  (Geschäftsführung); die Bearbeitung von Betroffenenanfragen läuft
   über [hallo@mypoise.de](mailto:hallo@mypoise.de) durch die
   Geschäftsführung. Eine feste Vertretung und ein dokumentierter
   Prozess zur Sicherung der Monatsfrist nach Art. 12 DSGVO sind noch
   festzulegen.
- Soweit Poise Daten im Auftrag einer Fachperson verarbeitet
  (Honorarrechnungen, eigenständig gewonnene Klient:innen), richten
  sich Löschung und Rückgabe zusätzlich nach deren Weisungen und der
  [Auftragsverarbeitungsvereinbarung](./auftragsverarbeitungsvereinbarung-entwurf.md),
  § 10.
- Widerruf, Löschbegehren, Betreuungsende und Fristablauf sind
  **getrennte Auslöser** (Löschkonzept, Abschnitte 1 und 2.11). Ein
  Widerruf wird unverzüglich erfasst und beendet die
  einwilligungsabhängige weitere Verarbeitung; er löscht nicht
  automatisch. Ein Löschbegehren wird nach Art. 17 DSGVO innerhalb der
  Fristen des Art. 12 DSGVO (grundsätzlich ein Monat) bearbeitet.
- Status wie `beendet` oder `papierkorb`, geschlossene Unterhaltungen
  und abgelaufene Zugänge sind **keine Löschung**.
- Kalenderregel: `POISE VERFÜGBAR`-Blöcke werden durch keinen
  Löschvorgang verändert; nur konkrete Kliententermine werden
  behandelt. `sessions` bleibt führende Abrechnungsquelle; keine
  Kaskadenlöschung über Sitzungen oder Rechnungen.

## 2. Bereits heute mögliche manuelle Löschprozesse

Die technische Endlöschroute der Anwendung ist deaktiviert
(`503 REQUEST_DELETE_DISABLED`). Bis zur Bereitstellung der Funktionen
aus Abschnitt 3 gilt folgender **manueller Prozess**; jede Löschung
erfolgt durch die Betreiberin oder eine ausdrücklich beauftragte Person,
nie automatisiert:

### 2.1 Eingang und Prüfung (alle Auslöser)

1. Eingang (E-Mail an hallo@mypoise.de oder interner Anlass)
   dokumentieren: Datum, Auslöser (Widerruf / Löschbegehren /
   Betreuungsende / Fristablauf), betroffene Person, Umfang. Keine
   unnötigen sensiblen Inhalte in die Dokumentation übernehmen.
2. Identität angemessen prüfen (z. B. Antwort an die hinterlegte
   E-Mail-Adresse).
3. Je Datenkategorie prüfen (Checkliste = Löschkonzept, Abschnitte
   2.1–2.11): Zweck beendet? Aufbewahrungspflicht (Abschnitt 5)?
   Offene Termine, offene Abrechnung, offene Rechnungen?
4. Bei Blockern (offene Abrechnung, unklare Zuordnung, laufende
   Vorgänge): nur die unabhängig löschbaren Teile behandeln, Rest mit
   Grund, Umfang und Wiedervorlagetermin dokumentieren. **Niemals
   Erfolg melden, der nicht je Speicherort belegt ist.**

### 2.2 Heute durchführbare manuelle Schritte

| Schritt | Wie | Hinweise |
|---|---|---|
| Widerruf erfassen | Widerrufszeitpunkt zum Einwilligungsnachweis dokumentieren; Anfrage nicht weiterbearbeiten | technisch vorhanden; Inhalte bleiben bis zur Löschentscheidung gespeichert |
| Anfrage aus operativer Sicht nehmen | Status `papierkorb` setzen | keine Löschung, nur Sichtbarkeit; Schutz vor versehentlicher Weiterbearbeitung |
| Datenbanklöschung einzelner Datensätze | manuell über den Supabase-SQL-Editor durch die Betreiberin, nach dokumentierter Freigabe, in geprüfter Fremdschlüssel-Reihenfolge (Nachrichten → Recovery → Termine/Slots → Anfrage) | nur nach Prüfung 2.1; vorher Export der gesetzlich aufzubewahrenden Belege; keine `sessions`-Löschung abgerechneter Sitzungen |
| Kliententermin im Google Calendar löschen | manuell im Kalender der Fachperson/Poise | `POISE VERFÜGBAR` unangetastet; zugehörigen `blocked_slots`-Eintrag mitbehandeln |
| Klaviyo-Altkontakt löschen/sperren | WordPress-Plugin deaktiviert; Shopify-App noch installiert; Kontakte und Automationen dort vor Löschung/Deaktivierung prüfen **[F4 offen]** | unabhängige Rechtsgrundlage Newsletter beachten; keine Übermittlung allein aus Installation ableiten |
| ActiveCampaign-Kontakt löschen/sperren | manuell in ActiveCampaign | Sperrliste für Abmeldungen erhalten |
| Resend-Kopien | DPA nennt primäre Verarbeitung in den USA und EU-SCC; konkrete Aufbewahrungsfrist im Konto/Vertrag prüfen **[F7]**; bereits zugestellte E-Mails sind nicht rückholbar | Grenzen der Löschung gegenüber der betroffenen Person transparent machen |
| Fachperson informieren | bei berechtigtem Löschbegehren die beteiligte Fachperson als eigenständige Verantwortliche informieren | keine Löschung ihrer eigenen Kopien behaupten |
| Antwort an betroffene Person | Ergebnis, Teilablehnungen (mit Grund) und Grenzen (z. B. Backups, Belege) mitteilen | Frist Art. 12 DSGVO |

### 2.3 Grenzen des manuellen Prozesses

- **Backups:** gelöschte Datensätze können in Datenbanksicherungen bis
   zum Ablauf der Rotation fortbestehen. Supabase veröffentlicht tägliche
   Backupfenster von 7 Tagen (Pro), 14 Tagen (Team) und bis zu 30 Tagen
   (Enterprise); Tarif, PITR-Status und tatsächliche Rotation des
   Poise-Projekts bleiben **[F7: kontoabhängig zu bestätigen]**. Nach
   einem Restore ist die Löschung anhand der
  Dokumentation nachzuziehen.
- **Snapshots:** Quartalsfreigabe-Snapshots enthalten derzeit
  Session-/Anfrage-IDs; sie werden im manuellen Prozess **nicht**
  verändert (Abrechnungsintegrität). Behandlung erst mit Abschnitt 4.
- **Keine Massenläufe:** Der manuelle Prozess ist für Einzelfälle
  (Betroffenenrechte, abgeschlossene Einzelvorgänge) geeignet, nicht
  für die systematische Bereinigung des Bestands.

## 3. Noch fehlende technische Funktionen

Vor produktiver Nutzung jeweils gesonderte Freigabe erforderlich
(Umstellungsplan, Arbeitspaket 5):

1. **Kontrollierte Endlöschroute** (Reaktivierung/Ersatz des
   deaktivierten Löschpfads mit Blockerprüfung, Audit und
   Teilzustandsverwaltung).
2. **Clientreferenzfreie Abrechnungsaggregate** je Coach/Quartal
   (Vorbereitung auf Branch `feat/coach-quarter-aggregates`, Commit
   `786d5f6`; Erweiterung um die Vergütungsanlagen-Dimension offen).
3. **Entfernen der Klient:innen-zu-Sitzung-Zuordnung** nach Abschluss
   und Abrechnung (inklusive Snapshot-Umstellung und Anpassung der
   Rechnungs-/Billing-APIs).
4. **Datenexport für Fachpersonen** bei Vertragsende (AVV § 10;
   bis dahin manueller Auszug).
5. **Admin-Bereich „Datenschutz & Datenbereinigung“** (Fallliste,
   Blockeranzeige, Dry-Run, autorisierte Bestätigung, Audit).
6. **Automatischer Draft-Purge** nach Inaktivitätsfrist (2.1 des
   Löschkonzepts); derzeit kein produktiver Purge nachgewiesen.
7. **Nachweis-/Widerrufspfad** für alle künftigen getrennten
   Bestätigungen (AGB, Datenschutz, Art. 9, Newsletter).

## 4. Zukünftige automatisierte Datenbereinigung

Nach Bereitstellung der Funktionen aus Abschnitt 3:

- **Regelablauf:** Betreuungsabschluss bestätigen → Blockerprüfung
  (offene Termine/Abrechnung/sevDesk) → Aggregat bilden und gegen
  bestehende Abrechnung verifizieren → operative Klient:innendaten und
  Einzelzuordnungen löschen → externe Kopien (Kalender, E-Mail)
  kontrolliert behandeln → Ergebnis je Speicherort dokumentieren.
- **Kontrolltermine:** Anfang **Februar** (Quartale 1–3 des Vorjahres)
  und im **April** (Quartal 4 des Vorjahres) finden manuelle
  Kontroll-/Nachläufe statt (z. B. Februar 2027: Q1–Q3 2026). Sie sind
  organisatorische Termine, **keine Mindestaufbewahrung**: Ist die
  Abrechnung früher abgeschlossen, wird früher gelöscht. Kein Cronjob;
  jeder Lauf wird manuell ausgelöst und dokumentiert.
- **Keine Automatisierung ohne Abnahme:** synthetische Tests,
  Blockerverhalten und Restore-Regeln gemäß Implementierungsplan,
  Abschnitte 5–7, sind Voraussetzung.

## 5. Gesetzliche Aufbewahrungspflichten

| Kategorie | Pflicht | Frist | Status |
|---|---|---|---|
| Bücher, Aufzeichnungen, Rechnungen und zugehörige Belege (Klient:innenrechnungen der Fachpersonen über Poise Connect, Service-Fee-Rechnungen von Poise, sevDesk-Belege) | § 132 BAO | grundsätzlich **7 Jahre** ab Ende des Kalenderjahres der letzten Eintragung; länger bei anhängigen Abgabenverfahren | anwendbare Felder und Fristbeginn **steuerlich zu bestätigen** |
| Abrechnungsrelevante Sitzungsinformationen als Grundaufzeichnung | § 132 BAO (möglich) | wie oben | **steuerlich zu bestätigen**, welche Einzelterminnachweise Grundaufzeichnungen sind |
| Einwilligungs-/Widerrufsnachweise | Rechenschaftspflicht Art. 5 Abs. 2, 7 Abs. 1 DSGVO | keine gesetzliche Pauschalfrist; Vorschlag Abschnitt 6 | rechtlich zu bestätigen |
| Nachweise elektronischer Werbung/Abmeldungen (Sperrliste) | § 174 TKG 2021 i. V. m. Nachweisinteresse | Sperrdaten dauerhaft minimal | rechtlich zu bestätigen |
| Übrige operative Daten (Anfragen, Nachrichten, Termine, Entwürfe) | **keine pauschale gesetzliche Aufbewahrungspflicht nachgewiesen** | nach Zweckende löschen (Abschnitt 6) | Ausnahmen nur je Einzelfall dokumentiert |

Berufsrechtliche Dokumentationspflichten der selbstständigen
Fachpersonen betreffen deren eigene Verantwortung und werden nicht auf
Poise übertragen.

## 6. Vorgeschlagene Regelfristen (zur Bestätigung – F10)

Vorschläge für die rechtliche Prüfung; bis zur Bestätigung werden sie
nicht in die veröffentlichte Datenschutzerklärung übernommen:

| Kategorie | Fristvorschlag | Fristbeginn |
|---|---|---|
| Nicht abgeschlossene Formularentwürfe | 6 Monate | letzte Aktivität |
| Nicht vermittelte / abgelehnte Anfragen | 12 Monate | endgültige Erfolglosigkeit bzw. Ablehnung |
| Abgeschlossene Betreuungen: operative Inhalte, Gesundheits- und Matchingdaten, Nachrichten, Terminzuordnungen | zeitnah nach Abschluss **und** endgültiger Quartalsabrechnung, spätestens zum nächsten Kontrolltermin (Abschnitt 4) | bestätigter Abschluss |
| Rein organisatorische Termindaten ohne Abrechnungsbezug | 12 Monate | Terminende |
| Einwilligungs-/Widerrufsnachweise | 3 Jahre | Ende der nachzuweisenden Verarbeitung |
| Server-/Zugriffsprotokolle | Zielwert maximal 90 Tage; technische Umsetzung und Vercel-Log-Retention sind konto-/tarifabhängig und noch nicht bestätigt **[F7]** | Protokollierung |
| Datenbank-Backups | Anbieterfenster tarifabhängig; tatsächliche Rotation/PITR gemäß **[F7]** | Sicherung |
| Belege nach § 132 BAO | 7 Jahre (Abschnitt 5) | Ende des Kalenderjahres |

## 7. Inkraftsetzung

1. Betreiberin bestätigt die Prozessrollen (Abschnitt 1), die
   Klaviyo-Restbestände (F4), tatsächliche Provider-Retention (F7) und
   die Vertretungs-/Fristensicherung (F9).
2. Rechtsberatung bestätigt die Fristen (Abschnitt 6) und die
   Nachweisregeln; Steuerberatung bestätigt Abschnitt 5.
3. Danach: Übernahme der bestätigten Fristen in die veröffentlichte
   Datenschutzerklärung (Platzhalter F10/F7) und Inkraftsetzung dieses
   Konzepts als Betriebsanweisung.
4. Jede spätere technische Automatisierung (Abschnitte 3–4) benötigt
   eine eigene Freigabe; dieses Konzept ersetzt sie nicht.
