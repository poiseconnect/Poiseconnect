# P0-Minimal-V2: Produktionsabschluss und Wiederherstellung

**Stand: 22.11.2026. Produktiv umgesetzt und anhand der unten genannten
Kontrollen verifiziert.** Quelle der Produktions- und Funktionstest-Ergebnisse
ist die Bestätigung des Betreibers; für diesen Abschluss wurden keine
Produktionsabfragen oder erneuten Tests ausgeführt.

## Umsetzung

Der Betreiber hat [privacy-p0-minimal-permissions-v2.sql](../scripts/privacy-p0-minimal-permissions-v2.sql)
am 22.11.2026 im produktiven Supabase SQL Editor auf PostgreSQL 17.6 als
`postgres` erfolgreich ausgeführt. Der ursprüngliche Draft-Hinweis im Skript
beschreibt den Stand vor der Anwendung; das Skript bleibt für die Integrität
der getesteten Datei unverändert. SHA-256:

`46d16c6b0b5e5b9545b842ab03c20ee5d15e27fb7ec859840bb08a0750dff5b2`

Die Korrektur betrifft die Berechtigungen auf `public.anfragen`,
`public.request_conversations` und `public.request_messages` und entfernt
zwei Legacy-Messaging-Policies. `sessions` wird nicht verändert; die
bestehende INSERT-Sperre wird im Skript geprüft. Die große P0-Migration
bleibt zurückgestellt.

## Bestätigte Kontrollen

| Kontrolle | Ergebnis |
|---|---|
| SELECT und MAINTAIN für `anon` und `authenticated` auf jeder der drei Tabellen | jeweils false |
| SELECT für `service_role` auf jeder der drei Tabellen | jeweils true |
| Explizite Spalten-ACLs auf den drei Tabellen | 0 |
| Die zwei entfernten Legacy-Messaging-Policies | 0 verbleibend |
| Admin-Dashboard, Matching, Coach-Dashboard und bestehendes Messaging | manuell erfolgreich geprüft |
| Lokaler PostgreSQL-17.6-Test: Ausgangszustand → V2 → Restore → Vergleich | PASS |

Der lokale Vergleich umfasste Tabellen-ACLs einschließlich Grantoren,
Grantoptionen und MAINTAIN, Spalten-ACLs, Policy-Definitionen, RLS,
`sessions` und lokale Rollenmitgliedschaften. Ein Test mit vererbtem
MAINTAIN führte zum erwarteten Abbruch und Rollback. Die Migration enthält
lokale Lock- und Statement-Timeouts von 2 beziehungsweise 15 Sekunden.

## Wiederherstellung und Einschränkungen

Das vorhandene [privacy-p0-minimal-permissions-v2-restore.sql](../scripts/privacy-p0-minimal-permissions-v2-restore.sql)
(SHA-256 `80e2ac0d1c08f59708b125b155426f1fe16a2b65c7a1122149703cb162086223`)
wurde lokal getestet, **aber nicht produktiv ausgeführt**. Es setzt unter
anderem den bestätigten Ausgangszustand, keine zwischenzeitlichen
ACL-/Policy-Änderungen und `postgres` als ursprünglichen Grantor voraus.
Vor einem produktiven Restore sind der aktuelle Zustand und die
Voraussetzungen erneut zu prüfen und eine ausdrückliche separate Freigabe
einzuholen. Der Restore würde die früheren breiten Browserrechte und die
beiden Legacy-Policies wiederherstellen.

Die Produktionsnachkontrolle belegt die oben genannten einzelnen Ergebnisse,
nicht sämtliche Rechte, Integrationen oder späteren Zustände. Die manuell
geprüften Funktionen sind kein vollständiger Regressionstest. Der zuvor auf
App-Kompatibilität geprüfte Commit war
`29ef05827c1d3601ee1bb3d6eb7822bb60637531`; die Zuordnung der produktiven
Domain zu diesem Commit wurde hier nicht unabhängig bestätigt. Die frühere
Dry-Run-Datei enthält die spätere MAINTAIN-Prüfung nicht; der erfolgreiche
erneute lokale Test verwendete die angepasste V2 mit ROLLBACK.

Die beiden SQL-Dateien sind versioniert. Ein Restore ist kein Ersatz für das
[Backup- und Wiederherstellungsverfahren](./operations/database-backup.md).
