# 03 Mitmach-Comics

**Nutzen:** Man liest nicht nur, sondern entscheidet mit und tippt Antworten selbst. Das macht Comics für Jugendliche spannender und übt das Tippen.

**Umfang:** mittel

**Voraussetzung:** keine. Am besten nach Feature 02.

## Prompt für Claude Code

```text
Erweitere die Comics um zwei Mitmach-Elemente: Entscheidungen und leere
Sprechblasen.

Lies zuerst README.md (Abschnitt "Comics") und in apps/web/src: views/Comic.tsx,
data/comics.json, logic/comics.ts, logic/comics.test.ts, logic/core.ts und die
Tipp-Übung in views/Learn.tsx.

ENTSCHEIDUNG
- Nach einem Panel stehen zwei chinesische Antworten zur Wahl. Jedes Wort lässt sich
  wie gewohnt antippen und nachschlagen, ein eigener Knopf wählt die Antwort.
- Jede Antwort führt zu anderen Panels. Danach laufen die Wege wieder zusammen oder
  enden mit eigenem Schluss. Keine Antwort ist "falsch".
- Nach dem Ende kann man den anderen Weg lesen.

LEERE SPRECHBLASE
- Die Blase zeigt auf Deutsch, was die Figur sagen soll. Man tippt den chinesischen
  Satz mit der Tastatur des Geräts.
- Vergleiche mit align() wie in der Tipp-Übung und markiere abweichende Zeichen.
  Mehrere richtige Sätze sind je Blase möglich.
- Nach zwei Versuchen oder über "Zeigen" erscheint die Lösung. Danach steht der
  richtige Satz in der Blase und die Folge geht weiter.
- Diese Antworten ändern den Lernstand nicht, also kein "typ" und kein "rev".

DATEN
- Erweitere comics.json und die Typen so, dass bestehende Folgen ohne Änderung
  weiterlaufen.
- Lege für die Tests eine Beispielfolge aus den Bildern der Pilotfolge an, die für
  Nutzer nicht sichtbar ist. Neue Bilder liefere ich später.
- "Fertig gelesen" gilt, wenn ein Weg bis zum Ende gelesen ist. Es bleibt bei
  gelesenAls() und dem Ereignis "read", freigabe() ändert sich nicht.

TESTS
- Jeder Weg endet, kein Panel ist unerreichbar, keine Schleife.
- Richtige, abweichende und alternative Eingaben werden richtig erkannt.
- Die Pilotfolge verhält sich wie vorher.
- e2e: beide Wege lesen, leere Blase richtig und falsch ausfüllen. Bei 360 und
  390 px Breite ragt nichts heraus.

VORGEHEN
Zeig mir zuerst einen kurzen Plan und warte auf mein Okay. Weicht der Code von
dieser Beschreibung ab, gilt der Code. Sag mir die Abweichung im Plan.
Arbeite auf dem Branch "mitmach-comics" in kleinen Commits. Nicht pushen, nicht nach main
mergen: Ein Push auf main veröffentlicht die App. Halte dich an die Ordner aus
der README (logic ohne Oberfläche, Ansichten in views, Bausteine in ui), deutsche
Oberfläche, CSS-Variablen für Farben, keine neuen Abhängigkeiten.
Am Ende müssen in apps/web npm run format:check, npm test, npm run build und
npm run e2e durchlaufen. dist wie bisher neu bauen und mit einchecken.
Sag mir zum Schluss, was ich selbst prüfen soll.
```

## Danach selbst prüfen

- [ ] Auf dem iPhone mit der Pinyin-Tastatur tippen: Bleibt das Eingabefeld sichtbar?
- [ ] Neue Folge mit zwei Wegen schreiben und Bilder erzeugen
