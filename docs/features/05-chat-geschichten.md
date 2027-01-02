# 05 Chat-Geschichten

**Nutzen:** Geschichten laufen wie ein Handychat ab, Nachricht für Nachricht. Das ist Jugendlichen vertraut, übt Alltagssprache und braucht fast keine Bilder.

**Umfang:** mittel

**Voraussetzung:** keine

## Prompt für Claude Code

```text
Baue im Tab "Lesen" eine neue Art von Geschichte: einen Chat, der Nachricht für
Nachricht erscheint.

Lies zuerst README.md und in apps/web/src: views/Read.tsx, views/Comic.tsx,
ui/WordSheet.tsx, logic/comics.ts, logic/text.ts, content/stories.ts, app/App.tsx,
app/nav.ts.

ABLAUF
- Ein Tipp zeigt die nächste Nachricht. Davor kurz "schreibt ...", höchstens eine
  Sekunde, und gar nicht, wenn im System "Bewegung reduzieren" an ist.
- Links die anderen, rechts die Hauptfigur. Eigenes, schlichtes Aussehen. Keine
  Logos, Farben oder Symbole bekannter Messenger übernehmen.
- Jedes Wort lässt sich antippen wie im Comic, "DE" übersetzt die Nachricht.
  WordSheet, segment(), look() und status() wiederverwenden.
- Der Pinyin-Schalter gilt wie beim Lesen.
- Am Ende "Fertig gelesen", gespeichert als "read" mit x = "chat:<ID>". Keine neue
  Ereignisart.
- Neue Ansichten in View (ui.tsx) und VIEWS (nav.ts) eintragen. Die Geschichte läuft
  ohne Tab-Leiste wie ein Comic.

INHALT
- Datei src/data/chats.json mit ID, Titel, HSK-Level, Personen, Nachrichten samt
  deutscher Übersetzung und "gloss" wie in den Comics.
- Drei kurze Geschichten mit je 12 bis 20 Nachrichten: HSK 1, 2 und 3. Themen, die zu
  Jugendlichen passen: Schule, Freunde, ein kleines Rätsel. Harmlos und ohne echte
  Personen oder Marken.
- Nur Wörter bis zum Level, dazu höchstens 3 schwerere, die in einer Liste "extra"
  stehen. Umgangssprache nur, wenn sie allgemein üblich ist, mit kurzer Erklärung.

TESTS
- Jede Nachricht hat Text, Person und Übersetzung.
- Kein Wort über dem Level außer in "extra", jedes Wort hat eine Bedeutung.
- e2e: eine Geschichte zu Ende lesen, Wort und Satz antippen, alles passt bei 360 und
  390 px in die Breite.

Trag in der README ein, dass die Texte noch von einem Muttersprachler geprüft werden
müssen, und dass chats.json wie comics.json von Hand gepflegt wird.

VORGEHEN
Zeig mir zuerst einen kurzen Plan und warte auf mein Okay. Weicht der Code von
dieser Beschreibung ab, gilt der Code. Sag mir die Abweichung im Plan.
Arbeite auf dem Branch "chat-geschichten" in kleinen Commits. Nicht pushen, nicht nach main
mergen: Ein Push auf main veröffentlicht die App. Halte dich an die Ordner aus
der README (logic ohne Oberfläche, Ansichten in views, Bausteine in ui), deutsche
Oberfläche, CSS-Variablen für Farben, keine neuen Abhängigkeiten.
Am Ende müssen in apps/web npm run format:check, npm test, npm run build und
npm run e2e durchlaufen. dist wie bisher neu bauen und mit einchecken.
Sag mir zum Schluss, was ich selbst prüfen soll.
```

## Danach selbst prüfen

- [ ] Von einem Muttersprachler lesen lassen: Schreiben Jugendliche wirklich so?
