# 02 HSK-Prüfung für Comics

**Nutzen:** Neue Manga-Folgen treffen wirklich das gewünschte HSK-Level, weil ein Programm jedes Wort nachzählt.

**Umfang:** klein

**Voraussetzung:** keine. Die Comics sind eingebaut.

## Prompt für Claude Code

```text
Baue ein Werkzeug, das Comic-Dialoge auf ein HSK-Level prüft.

Lies zuerst README.md (Abschnitt "Comics"), in apps/web/src: data/comics.json,
logic/comics.ts, logic/comics.test.ts, logic/text.ts, views/Comic.tsx, und als
Vorbild für ein Werkzeug tools/examples/build.mjs.

- Aufruf in apps/web: npm run comic:check -- <Folgen-ID oder Drehbuch.json>
- Worttrennung über trenne() und worte() aus logic/comics.ts, Stufen aus dict.json.
  Keine eigene Worttrennung.
- Ergänze in comics.json und im Typ Folge:
  "hsk": Ziel-Level
  "extra": erlaubte schwerere Wörter, höchstens 3
  "namen": Eigennamen, die nicht geprüft werden
- Ein Drehbuch ist eine Folge ohne Bilder und Blasenpositionen: nur Titel, Sprecher,
  Sätze, Übersetzungen, hsk, extra und namen. Lege ein Beispiel unter docs/manga ab.
- Ausgabe: jedes Wort mit Stufe, Anteil bis zum Ziel-Level, Zahl der verschiedenen
  Wörter.
- Fehler mit Exit-Code 1: ein Wort über dem Level, das nicht in "extra" steht, ein
  Wort ohne HSK-Stufe, das weder in "extra" noch in "namen" steht, oder mehr als 3
  Wörter in "extra".
- Trag die Pilotfolge als HSK 2 ein, mit extra: 发, 消息, 回头.
- comics.test.ts prüft damit alle Folgen. Folgen ohne Panels überspringen.
- Zeig das HSK-Level auf der Serienseite an.

Ergänze den Abschnitt "Neue Folge anlegen" in README.md um die Schritte davor:
Drehbuch mit 4 bis 6 Bildern schreiben, prüfen und umschreiben, von einem
Muttersprachler gegenlesen lassen, erst dann Bilder ohne Text erzeugen.

VORGEHEN
Zeig mir zuerst einen kurzen Plan und warte auf mein Okay. Weicht der Code von
dieser Beschreibung ab, gilt der Code. Sag mir die Abweichung im Plan.
Arbeite auf dem Branch "comic-hsk" in kleinen Commits. Nicht pushen, nicht nach main
mergen: Ein Push auf main veröffentlicht die App. Halte dich an die Ordner aus
der README (logic ohne Oberfläche, Ansichten in views, Bausteine in ui), deutsche
Oberfläche, CSS-Variablen für Farben, keine neuen Abhängigkeiten.
Am Ende müssen in apps/web npm run format:check, npm test, npm run build und
npm run e2e durchlaufen. dist wie bisher neu bauen und mit einchecken.
Sag mir zum Schluss, was ich selbst prüfen soll.
```

## Danach selbst prüfen

- [ ] Ein absichtlich zu schweres Wort eintragen: Meldet das Werkzeug den Fehler?
