# 01 HSK-Test

**Nutzen:** Ein Probetest im HSK-Stil misst Hören und Lesen unabhängig vom täglichen Lernen. So siehst du, ob die Schätzung der App stimmt.

**Umfang:** groß, in zwei Schritten: zuerst Kurztest, dann voller Umfang mit Tippen

**Voraussetzung:** keine. Beispielsätze und Aufnahmen sind schon in der App.

## Prompt für Claude Code

```text
Baue in apps/web einen Probetest im HSK-Stil mit eigenem Tab "Test".

Lies zuerst README.md, apps/api/src/events.js und in apps/web/src: app/App.tsx,
app/nav.ts, ui/ui.tsx, ui/level.tsx, ui/charts.tsx, views/Stats.tsx,
views/Home.tsx, logic/core.ts, logic/text.ts, logic/examples-data.ts,
logic/sentences.ts und services/speech.ts.

NAVIGATION
- Am Handy bleiben es fünf Tabs: Heute, Lesen, Wörter, Grammatik, Test. "Test"
  ersetzt dort "Statistik". In der Seitenleiste am Computer stehen beide.
- Die Statistik samt Rangliste bleibt erhalten. Am Handy erreicht man sie über die
  HSK-Karte auf "Heute" (gibt es schon) und über einen Link im Tab "Test". Dort
  bekommt sie einen Zurück-Knopf zu der Ansicht, aus der man kam.
- Neue Ansichten in View (ui.tsx) und in VIEWS (nav.ts) eintragen. Passe die
  vorhandenen e2e-Tests an, die den Tab "Statistik" benutzen.
- Der Tab zeigt: Test starten mit vorgeschlagener Stufe (next aus level(),
  höchstens 3), letztes Ergebnis, Verlauf mit Fehlerbalken.
- Während eines Tests sind Tab-Leiste, Wortsuche und Tastenkürzel der Suche aus.
  Abbrechen nur mit Rückfrage, auch über "Zurück" im Browser. Ein abgebrochener
  Test wird nicht gespeichert.
- Ist Feature 06 (Weitermachen) schon eingebaut, schließt sich der laufende Test daran
  an und lässt sich auf einem anderen Gerät fortsetzen. Sonst beginnt er nach dem
  Neuladen von vorn.

SCHRITT 1: KURZTEST
- 20 Aufgaben für HSK 1 bis 3: zuerst 10 Hören, dann 10 Lesen.
- Kein Pinyin, kein Wörterbuch, keine Rückmeldung während des Tests.
- Jede Aufgabe hat genau drei Antworten, davon genau eine richtig.
- Hören: 4 Wörter und 4 Sätze anhören und die deutsche Bedeutung wählen (beides
  automatisch), dazu 2 kurze Dialoge mit Frage (aus tests.json).
- Lesen: 4 Wörter und 3 Sätze lesen und die deutsche Bedeutung wählen (beides
  automatisch), dazu 3 Aufgaben aus tests.json: Lücke füllen, passende Antwort
  finden oder Frage zu einem kurzen Text.
- Höchstens zweimal abspielen. Ton über say() aus services/speech.ts: Für fast alle
  Wörter dieser Stufen gibt es echte Aufnahmen, Sätze spricht das Gerät. Meldet
  useSpeech() missing, das vor dem Start sagen und nur den Leseteil anbieten.

AUFGABENVORRAT
- Automatische Sätze kommen aus loadExamples() und extraSentences(). Dort gibt es
  allein für HSK 1 bis 3 über 1000 Sätze mit Übersetzung, in denen jedes Wort
  höchstens HSK 3 ist.
- Falsche Antworten bei Sätzen: Übersetzungen anderer Sätze ähnlicher Länge aus
  derselben Stufe. Keine nehmen, deren chinesischer Satz fast gleich ist.
- Falsche Antworten bei Wörtern: gleiche Stufe, ähnliche Art. Keine Bedeutung, die
  sich mit der richtigen überschneidet.
- Lege src/data/tests.json an: je Stufe 10 Dialoge und 15 Leseaufgaben für HSK 1
  bis 3, also 75. Schreibe sie selbst. Kopiere keine offiziellen HSK-Aufgaben.
- Felder: kurze ID, Stufe, Teil, Art, chinesischer Text, Frage, richtige Antwort,
  zwei falsche Antworten, geprüftes Wort, deutsche Übersetzung und ein kurzer Satz,
  warum die Antwort stimmt.
- Nur Wörter bis zur Stufe der Aufgabe, geprüft mit segment(). Eigennamen sind
  erlaubt, wenn sie in einer festen Liste stehen.

AUSWAHL
- Zufällig, aber geschichtet: feste Zahl je Art wie oben. Mindestens die Hälfte der
  geprüften Wörter stammt aus der gewählten Stufe, der Rest darunter. Bei Sätzen
  zählt das schwerste Wort.
- Aufgaben aus den letzten drei Tests ausschließen. Reicht der Vorrat nicht, die am
  längsten nicht gezeigten zuerst nehmen.
- Der Lernstand darf die Auswahl nicht beeinflussen.
- Auch die Reihenfolge der Antworten mischen.
- Zufall über einen Startwert (seed), damit sich jeder Test nachstellen lässt.

AUSWERTUNG (reine Funktionen in logic)
- Hören, Lesen und gesamt getrennt: k richtige von n.
- Um Ratetreffer bereinigt: p = (k/n - 1/3) / (2/3), begrenzt auf 0 bis 1.
- Unsicherheit: Wilson-Intervall (1 Sigma) für k/n, dann genauso umgerechnet und
  begrenzt. So ist sie auch bei 0 oder n Richtigen nicht null.
- Erwartung der App: Mittelwert von recall() über die geprüften Wörter, berechnet
  vor dem Test. Zeige Messung und Erwartung nebeneinander. Liegt die Erwartung
  außerhalb von zwei Sigma, steht dort ein Hinweis, sonst "passt zusammen".
- Die Schätzung aus level() bleibt unverändert und ist eine andere Größe. Erkläre
  den Unterschied in einem kurzen Satz.
- Danach alle Aufgaben mit eigener und richtiger Antwort, Pinyin, Übersetzung und,
  falls vorhanden, Begründung. Falsch beantwortete Wörter mit einem Tipp zum Lernen
  übernehmen ("add" mit dem Satz als Fundstelle), nie automatisch.
- Hinweis auf Start- und Ergebnisseite: "Übungstest, kein offizielles
  HSK-Ergebnis".

SPEICHERN
- Neue Ereignisart "test" mit Stufe, Art (kurz oder voll), seed, Aufgaben-IDs,
  richtig oder falsch je Aufgabe und Erwartung der App. Ein Ereignis darf höchstens
  2000 Zeichen haben, also kurz halten.
- Die Form in SHAPE (apps/api/src/events.js) und den Typ Ev (logic/core.ts)
  ergänzen. App, Erweiterung und Server prüfen mit derselben Datei.
- Testantworten nie als "rev" speichern. Karten, Problemzeichen, Lerntage, Serie,
  Rangliste und Prognose bleiben durch einen Test unverändert.

SCHRITT 2: VOLLER UMFANG (erst nach meinem Okay zu Schritt 1)
- Zusätzlich "Voller Umfang" anbieten:
  HSK 1: 20 Hören, 20 Lesen, 40 Minuten
  HSK 2: 25 Hören, 25 Lesen, 10 Schreiben, 60 Minuten
  HSK 3: 30 Hören, 30 Lesen, 10 Schreiben, 83 Minuten
  Die Zahlen stammen aus einer Zusammenfassung der offiziellen Muster. Lege sie als
  Daten ab, damit ich sie leicht ändern kann.
- Die Arten im gleichen Verhältnis wie im Kurztest.
- Schreiben heißt hier: fehlende Zeichen mit der Pinyin-Tastatur tippen. Keine
  Handschrift, keine Ratekorrektur. 30 Aufgaben je Stufe für HSK 2 und 3.
- Zeit anzeigen, ausblendbar. Nach Ablauf weiter erlauben, aber vermerken.

TESTS
- Jede Aufgabe in tests.json: eindeutige ID, drei verschiedene Antworten, kein Wort
  über der Stufe, geprüftes Wort kommt im Text oder in der Antwort vor.
- Automatische Aufgaben über viele seeds: drei verschiedene Antworten, Stufe stimmt.
- Gleicher seed ergibt denselben Test, die Auswahlregeln werden eingehalten.
- Auswertung an Beispielen von Hand nachgerechnet, auch 0 und alle richtig.
- Ein "test"-Ereignis ändert nichts an Karten, Lerntagen und Prognose.
- Der Server nimmt "test" an, auch beim vollen Umfang unter 2000 Zeichen.
- e2e: Kurztest durchspielen, Abbruch wird nicht gespeichert, Ergebnis ist nach dem
  Neuladen da, alle neuen Ansichten passen in die Breite.

Ergänze die README um einen Abschnitt "Probetest".

VORGEHEN
Zeig mir zuerst einen kurzen Plan und warte auf mein Okay. Weicht der Code von
dieser Beschreibung ab, gilt der Code. Sag mir die Abweichung im Plan.
Arbeite auf dem Branch "hsk-test" in kleinen Commits. Nicht pushen, nicht nach main
mergen: Ein Push auf main veröffentlicht die App. Halte dich an die Ordner aus
der README (logic ohne Oberfläche, Ansichten in views, Bausteine in ui), deutsche
Oberfläche, CSS-Variablen für Farben, keine neuen Abhängigkeiten.
Am Ende müssen in apps/web npm run format:check, npm test, npm run build und
npm run e2e durchlaufen, dazu npm test in apps/api und apps/extension. dist wie bisher neu bauen und mit einchecken.
Sag mir zum Schluss, was ich selbst prüfen soll.
```

## Danach selbst prüfen

- [ ] Auf dem iPhone: Kommt der Ton, auch wenn der Stummschalter an ist?
- [ ] Ein Kurztest je Stufe: Ist wirklich immer nur eine Antwort richtig?
- [ ] Die 75 Aufgaben in `tests.json` von einem Muttersprachler gegenlesen lassen
- [ ] Abgleich: Test auf dem iPhone machen, Ergebnis auf dem Mac ansehen

## Wie genau ist das Ergebnis?

Bei 70 % richtigen Antworten beträgt die Unsicherheit ungefähr:

| Aufgaben | Unsicherheit |
|---|---|
| 10 (ein Teil im Kurztest) | ±22 Prozentpunkte |
| 20 (Kurztest gesamt) | ±15 Prozentpunkte |
| 40 (HSK 1, voller Umfang) | ±11 Prozentpunkte |

Hören und Lesen lassen sich im einzelnen Kurztest also nur grob vergleichen. Erst der Verlauf über mehrere Tests zeigt einen echten Unterschied.
