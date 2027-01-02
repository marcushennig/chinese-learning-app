# Features

Jedes Feature hat eine eigene Datei mit einem fertigen Prompt für Claude Code. Die Prompts passen zum Stand vom 1. Januar 2027 (`eceabb3`).

| Nr. | Feature | Nutzen | Umfang | Braucht | Status |
|---|---|---|---|---|---|
| 01 | [HSK-Test](01-hsk-test.md) | Hören und Lesen unabhängig messen | groß | – | fertig, zu prüfen |
| 02 | [HSK-Prüfung für Comics](02-comic-hsk-pruefung.md) | Neue Folgen treffen das Level | klein | – | fertig, zu prüfen |
| 03 | [Mitmach-Comics](03-mitmach-comics.md) | Entscheiden und selbst tippen | mittel | am besten 02 | fertig, zu prüfen |
| 04 | [Familienstimmen](04-familien-stimmen.md) | Blasen selbst einsprechen | mittel | – | fertig, zu prüfen |
| 05 | [Chat-Geschichten](05-chat-geschichten.md) | Lesen wie im Handychat | mittel | – | fertig, zu prüfen |
| 06 | [Auf jedem Gerät weitermachen](06-weitermachen.md) | Immer an der letzten Stelle starten | groß | am besten 07 | fertig, zu prüfen |
| 07 | [Weniger Datenverbrauch](07-daten-sparen.md) | Nichts doppelt laden | mittel | – | fertig, zu prüfen |

Status: offen, als Nächstes, in Arbeit, fertig, verworfen

Alle sieben sind zusammen auf dem Branch `alle-features` umgesetzt. „Zu prüfen“ heißt: Die Listen „Danach selbst prüfen“ in den Dateien stehen noch aus, vor allem auf dem iPhone und mit einem Muttersprachler.

## So setzt du ein Feature um

1. Den letzten Stand sichern: `git status` zeigt keine offenen Änderungen.
2. Claude Code im Projektordner starten und eingeben:

   ```
   Lies docs/features/01-hsk-test.md und setze den Prompt darin um.
   ```

3. Den Plan lesen und freigeben.
4. Lokal ausprobieren: `docker compose up --build -d` oder in `apps/web` `npm run dev`.
5. Die Liste „Danach selbst prüfen“ abarbeiten.
6. Erst dann nach `main` mergen und pushen. Damit geht die neue Version online.
7. Den Status in der Tabelle ändern.

Immer nur ein Feature gleichzeitig umsetzen, sonst kommen sich die Änderungen in die Quere.

## Ideen ohne Prompt

- [ ]

## Vorlage für ein neues Feature

Als `NN-name.md` speichern und oben in die Tabelle eintragen.

````
# NN Name

**Nutzen:** Was hast du davon?
**Umfang:** klein, mittel oder groß
**Voraussetzung:** Was muss schon da sein?

## Prompt für Claude Code

```
Baue ...

Lies zuerst README.md und ... Heißt etwas anders als hier beschrieben, gilt der Code.

- Was soll passieren?
- Was soll ausdrücklich nicht passieren?
- Welche Tests sollen es absichern?

Zeig mir zuerst einen kurzen Plan und warte auf mein Okay. Arbeite auf dem Branch
"name". Nicht pushen. format:check, alle Tests und npm run build müssen durchlaufen.
```

## Danach selbst prüfen

- [ ] ...
````
