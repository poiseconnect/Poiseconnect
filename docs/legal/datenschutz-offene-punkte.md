# Offene Punkte zur gemeinsamen Datenschutzerklärung

**Freigabestatus: nicht veröffentlichungsreif.** Die Website-Erklärung vom
19. Oktober 2026 und die Shopify-Erklärung vom 1. November 2026 wurden von
der Betreiberin als Text bereitgestellt. Sie beschreiben frühere Angaben,
belegen aber für sich allein keine aktuelle Konfiguration oder Verträge.
Der Entwurf ist sprachlich konsolidiert; rechtliche und tatsächliche
Bestätigung bleibt erforderlich.

## Unternehmensdaten und Verantwortlichkeiten

### Zwingend vor Veröffentlichung

1. **Verantwortliche Stelle:** Bestätigen, ob die Poise by Linda Leinweber
   GmbH für alle drei Domains verantwortlich ist, und die ladungsfähige
   Anschrift, Telefon, Datenschutzkontakt sowie gegebenenfalls
   Datenschutzbeauftragte bestätigen. Die Shop-Angaben enthalten eine
   abweichende Bezeichnung und Anschrift für die Inhaltsverantwortung.
   **Relevant:** Art. 13 und 14 DSGVO. **Grundlagen:** bereitgestellte
   Website-Erklärung, [Shop-Impressum](https://shop.mypoise.de/policies/legal-notice),
   `app/lib/healthDataConsentShared.js`.
2. **Poise, Fachpersonen und Shopify:** Die tatsächliche Verantwortung je
   Vermittlung, Weitergabe, Betreuung, Termin, Zahlung und Shopify-Funktion
   sowie gegebenenfalls die wesentlichen Inhalte einer Art.-26-Vereinbarung
   festlegen. **Relevant:** korrekte Information über Verantwortliche,
   Empfänger und Betroffenenrechte. **Grundlagen:** bereitgestellte
   Erklärungen; `docs/privacy-handover-architecture-decision.md`.

### Spätere Optimierungen

- Keine unabhängig von den Freigabepunkten nachgewiesenen Optimierungen.

## Website und Marketing

### Zwingend vor Veröffentlichung

1. **Tatsächliche Website-Dienste:** Aktuellen Einsatz und
   Konfiguration von WordPress/Elementor, Raidboxes, Complianz,
   Burst Statistics, OMGF/Google Fonts, WP Forms, reCAPTCHA und eingebetteten
   YouTube-, Instagram-, TikTok- oder Pinterest-Inhalten bestätigen.
   Datenkategorien, Empfänger, Rechtsgrundlage, Ladezeitpunkt,
   Einwilligungs- und Widerrufsweg sowie Fristen je tatsächlich aktivem
   Dienst ergänzen. Die Erkennung einzelner Komponenten in der früheren
   Erklärung beweist keinen aktuellen Datentransfer. **Relevant:** Art. 6,
   7 und 13 DSGVO sowie § 165 Abs. 3 TKG 2021. **Grundlagen:** bereitgestellte
   Website-Erklärung, Abschnitte 4–5; `docs/privacy-audit-closeout.md`,
   Abschnitte 9–10.
2. **Newsletter und digitale Angebote:** Bestätigen, welche Formulare,
   Listen und Automationen ActiveCampaign beziehungsweise Klaviyo nutzen;
   Migrationsstand, Altbestände, Einwilligungsnachweis, gegebenenfalls
   Double-Opt-in, Tracking, Abmeldung und Sperrlisten klären. Der
   ältere Website-Text nennt Klaviyo als aktiv und ActiveCampaign als
   geplant; die Betreiberin nennt ActiveCampaign inzwischen für Marketing,
   nicht aber den konkreten Website-Datenfluss. ManyChat, OnePage, Zapier,
   ablefy, WebinarJam und Zoom nur nach Bestätigung von aktivem Angebot,
   Datenfluss und Rechtsgrundlage aufnehmen. **Relevant:** Art. 6, 7 und
   13 DSGVO, §§ 165 und 174 TKG 2021. **Grundlagen:** bereitgestellte
   Website-Erklärung, Abschnitte 6 und 12–13; `docs/privacy-audit-closeout.md`.

### Spätere Optimierungen

- Keine unabhängig von den Freigabepunkten nachgewiesenen Optimierungen.

## Poise Connect und Gesundheitsdaten

### Zwingend vor Veröffentlichung

1. **Anfrage, Matching und Coachwechsel:** Art.-6- und Art.-9-Grundlage,
   Umfang der ausdrücklichen Einwilligung, Empfänger, Weitergabe beim
   Wechsel und Umgang mit bisherigen Nachrichten für die tatsächlich
   genutzten Abläufe festlegen. Prüfen, ob Art. 22 DSGVO relevante
   automatisierte Entscheidungen vorliegen und gegebenenfalls Logik,
   Tragweite und Folgen erläutern. **Relevant:** Transparenz und
   Rechtmäßigkeit sensibler Verarbeitung. **Grundlagen:**
   `app/lib/healthDataConsentShared.js`,
   `docs/privacy-handover-architecture-decision.md` und
   `docs/privacy-p0-remediation-plan.md`; die Zielarchitektur ist kein
   Nachweis des aktuellen Produktivzustands.
2. **Widerruf, Klaviyo und optionale Funktionen:** Den praktischen
   Widerrufs- und Löschprozess einschließlich Empfänger- und
   Dienstleisterkopien sowie die Folgen für laufende Anfragen bestätigen.
   Historische Klaviyo-Kontakte, Abmeldeweg und Verarbeitung getrennt von
   den abgeschalteten App-Neuanmeldungen prüfen. Tatsächlich aktive
   App-Cookies, externe Inhalte, Erinnerungen und Wiederansprachen mit
   Rechtsgrundlage und Empfängern erfassen. **Relevant:** Art. 7, 9 und
   13–17 DSGVO und elektronische Werbung. **Grundlagen:** bereitgestellte
   Website-Erklärung; `AI_CONTEXT.md`; `docs/privacy-audit-closeout.md`;
   bestätigte produktive Klaviyo-Deaktivierung.
3. **Organisatorische Termine und Abrechnung:** Die Betreiberin bestätigt,
   dass Poise Connect keine therapeutischen oder psychologischen
   Sitzungsnotizen und keine Behandlungsdokumentation speichert. Welche
   organisatorischen Termin- und abrechnungsrelevanten Sitzungsfelder
   tatsächlich getrennt werden können, wann der jeweilige Zweck endet und
   welche Art.-9-Ausnahme bei erkennbarem Gesundheitsbezug gilt, ist
   festzulegen. Berufsrechtliche Dokumentationspflichten selbstständiger
   Fachpersonen nicht pauschal auf Poise übertragen. **Grundlagen:**
   Betreiberbestätigung und [Löschkonzept-Entwurf](./loeschkonzept-entwurf.md),
   Abschnitte 2.6–2.7.
4. **Betreuungsabschluss und Datenminimierung:** Kriterien für endgültigen
   Abschluss, Aggregatfelder, rechtlich und steuerlich erforderliche
   Restdaten, Korrekturverfahren, historische Snapshot-IDs und Zugriffsschutz
   verbindlich entscheiden. Die Geschäftsentscheidung schließt die
   Aufbewahrung von Kontaktangaben für Wiederbuchung sowie eine dauerhafte
   Klient:innen-zu-Sitzung-Zuordnung aus, sofern letztere nicht konkret
   erforderlich ist. Unabhängige Newsletterbestände und gesetzlich
   erforderliche personenbezogene Rechnungsbelege sind gesondert zu
   beurteilen. **Relevant:** Art. 5, 6, 9 und 17 DSGVO und konkrete
   Aufbewahrungspflichten. **Grundlagen:**
   [Implementierungsplan](./loeschkonzept-implementierungsplan.md),
   insbesondere Abschnitte 2–4; Geschäftsentscheidung vom 03.12.2026.
5. **Aggregat, Jahresläufe und mögliche Zweijahresfrist:** Steuerberatung
   und Rechtsberatung müssen bestätigen, ob clientreferenzfreie
   Coach-/Quartalsaggregate (Zahl, Zeitraum, erforderlicher Tarif,
   Honorar, Provision und Status) für konkrete Bücher, Belege,
   Korrekturen und Nachfragen ausreichen, und ob einzelne Leistungsdaten
   oder Klient:innenzuordnungen gesetzlich notwendig sind. Die gewünschten
   Februar-/April-Läufe sind organisatorische Bereinigungstermine, keine
   gesetzlichen Fristen; frühere Löschung nach abgeschlossenem
   Abrechnungszweck ist das Ziel. Eine zweijährige Aufbewahrung einzelner
   Klient:innen-Sitzungszuordnungen darf nur nach konkretem Nachweis eines
   notwendigen Zwecks und rechtlicher Prüfung als eng begrenzte Ausnahme
   festgelegt werden; eine pauschale Zweijahresfrist ist nicht belegt.
   **Relevant:** Art. 5 Abs. 1 lit. e DSGVO, Art. 17 DSGVO,
   § 132 BAO und einschlägige steuerliche/unternehmensrechtliche Pflichten.
   **Grundlagen:** [Löschkonzept](./loeschkonzept-entwurf.md), Abschnitt
   2.7, und [Implementierungsplan](./loeschkonzept-implementierungsplan.md),
   Abschnitte 3–4.

### Spätere Optimierungen

- Keine unabhängig von den Freigabepunkten nachgewiesenen Optimierungen.

## Shopify und Fulfillment

### Zwingend vor Veröffentlichung

1. **Bestellung und Abwicklung:** Die Betreiberin bestätigt PayPal,
   Kreditkarte, Klarna und Shopify Payments. Für österreichische Shops
   werden Karten laut Shopify bei Aktivierung von Shopify Payments
   automatisch aktiviert; Klarna kann dort über Shopify Payments
   angeboten werden. Die konkrete Zuordnung der Kartenzahlung und
   Klarna-Integration im Shop ist damit noch nicht unabhängig bestätigt.
   Shopify Payments ist ein Abwicklungsdienst, keine weitere Kartenart.
   Zuständige juristische Personen und Rollen je Zahlungsweg sowie
   Billbee-Anbindung, Versand-/Fulfillmentdienstleister und Datenumfang
   bestätigen. Die Shop-AGB nennen auch Amazon Payments; eine aktuelle
   Nutzung wurde nicht bestätigt. **Relevant:** Art. 13 und 14 DSGVO.
   **Grundlagen:** bereitgestellte Shop-Erklärung;
   [Shop-AGB](https://shop.mypoise.de/policies/terms-of-service) und
   [Versandbedingungen](https://shop.mypoise.de/policies/shipping-policy);
   [Shopify Payments Österreich](https://help.shopify.com/de/manual/payments/shopify-payments/supported-countries/austria/payment-methods),
   [Klarna für Shopify Payments](https://help.shopify.com/de/manual/payments/shopify-payments/local-payment-methods/klarna)
   und [Shopify-Payments-Bedingungen](https://www.shopify.com/at/legal/terms-shopify-payments).
2. **Shopify, Konten und Marketing:** Aktive Kundenkonten, Newsletter,
   Cookies, Werbe- und Analysefunktionen sowie händlerübergreifende
   Shopify-Funktionen mit Datenflüssen, Rechtsgrundlagen und
   Verantwortlichkeiten bestätigen. Der bisherige Shoptext beschreibt
   personalisierte Werbung und Shopify als Verantwortliche für bestimmte
   eigene Zwecke, beweist aber keine konkrete Aktivierung. Drittquellen und
   ihre Datenkategorien für Art. 14 DSGVO ermitteln. **Grundlagen:**
   bereitgestellte Shopify-Erklärung; Shop-Startseite.

### Spätere Optimierungen

- Ein Affiliate- und Empfehlungsprogramm ist ein **möglicher zukünftiger
  Verarbeitungszweck**, nicht als aktiv bestätigt. Vor einer tatsächlichen
  Einführung Zwecke, Datenflüsse, Rechtsgrundlagen, Cookies, Empfänger und
  Fristen gesondert prüfen und die öffentliche Erklärung aktualisieren.
  **Grundlage:** `docs/affiliate/foundation.md` bezeichnet das Fundament als
  nicht deployt und nicht mit Shopify verbunden.

## Dienstleister, Drittlandtransfers und Verträge

### Zwingend vor Veröffentlichung

- Für alle tatsächlich eingesetzten Anbieter, insbesondere Supabase,
  Vercel, Google Calendar, Resend, sevDesk, Shopify und gegebenenfalls
  Website-/Marketing- und Fulfillmentdienste, die jeweilige juristische
  Einheit, Rolle, Empfängerländer und Unterauftragnehmer sowie erforderliche
  Verträge und konkrete Transfergrundlagen bestätigen. Zugang zu einer
  Kopie geeigneter Garantien nennen, soweit erforderlich. **Relevant:**
  Art. 13/14, 26, 28 und 44 ff. DSGVO. **Grundlagen:** beide bereitgestellten
  Erklärungen; `docs/privacy-audit-closeout.md`; `docs/architecture.md`.
  Weder eine allgemeine Anbietererwähnung noch ein US-Sitz belegt für sich
  allein die konkrete Transfergrundlage.

### Spätere Optimierungen

- Keine unabhängig von den Freigabepunkten nachgewiesenen Optimierungen.

## Speicherfristen und Löschung

### Zwingend vor Veröffentlichung

- Verbindliche Dauer oder hinreichend konkrete Kriterien je Kategorie
  festlegen: Website- und App-Logs, Cookies und Consent-Nachweise,
  Marketing- und Sperrdaten, Entwürfe, Gesundheits- und Anfrageinformationen,
  Nachrichten, Termine, Sitzungen, Konten, Bestellungen, Zahlungs- und
  Versanddaten, Rechnungen, Providerkopien und Backups. Gesetzliche
  Aufbewahrung und tatsächlich umsetzbare Löschung gesondert belegen.
  **Relevant:** Art. 5 Abs. 1 lit. e, Art. 13/14 und Art. 17 DSGVO.
  **Grundlagen:** beide bereitgestellten Erklärungen;
  `docs/privacy-p0-remediation-plan.md` und
  `docs/operations/database-backup.md`; keine konkrete Frist ist allein
  daraus produktiv bestätigt.
- Der [Entwurf des Lösch- und Aufbewahrungskonzepts](./loeschkonzept-entwurf.md)
  enthält vorläufige Kriterien und die noch fehlenden Rechts- und
  Technikentscheidungen für Poise Connect. Vor Verwendung in der
  Datenschutzerklärung müssen insbesondere die dortigen Fristen,
  Widerrufsfolgen, Zuständigkeiten und externen Löschwege bestätigt werden.
  Die lokale Endlöschroute ist deaktiviert; ein produktiver durchgängiger
  Löschablauf ist nicht nachgewiesen.
- Für einschlägige Bücher, Aufzeichnungen und zugehörige Belege nennt
  § 132 BAO grundsätzlich sieben Jahre, gegebenenfalls länger bei
  relevanten anhängigen Abgabenverfahren. Für Poise steuerlich relevante
  Sitzungsfelder, Fristbeginn und Ausnahmen sind mit der Steuerberatung
  zu bestätigen. Eine pauschale Übertragung auf alle Termine, Anfragen
  oder Nachrichten ist nicht belegt. Für ausschließlich organisatorische
  Termindaten bleibt eine geeignete eigene Löschfrist festzulegen.

### Spätere Optimierungen

- Keine unabhängig von den Freigabepunkten nachgewiesenen Optimierungen.

## Rechtsquellen

- [DSGVO](https://eur-lex.europa.eu/eli/reg/2016/679/oj/deu)
- [§ 165 TKG 2021: Cookies und vergleichbare Technologien](https://ris.bka.gv.at/eli/bgbl/i/2021/190/P165/NOR40238623)
- [§ 174 TKG 2021: elektronische Direktwerbung](https://ris.bka.gv.at/eli/bgbl/i/2021/190/P174/NOR40238632)
- [Kontakt der österreichischen Datenschutzbehörde](https://dsb.gv.at/ueber-die-datenschutzbehoerde/kontakt)
