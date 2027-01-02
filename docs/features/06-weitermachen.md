# 06 Auf jedem Gerät weitermachen

**Nutzen:** Die App startet immer dort, wo du aufgehört hast, auch auf einem anderen Gerät. Mitten in einer Übung siehst du dieselbe Karte im selben Zustand.

**Umfang:** groß, in zwei Schritten: zuerst auf demselben Gerät, dann zwischen Geräten

**Voraussetzung:** keine. Am besten vor Feature 01, dann kann der HSK-Test die Übergabe gleich mitbenutzen.

## Ausgangslage

- Antworten werden schon abgeglichen, aber erst 5 Sekunden nach der letzten Antwort.
- Die geöffnete Ansicht steht nur im Browserverlauf des Geräts (`app/nav.ts`).
- Der Stand einer Lerneinheit steht nur im Arbeitsspeicher von `views/Learn.tsx`: Kartenliste, Position, aufgedeckt oder nicht, getippter Text. Beim Neuladen wird die Liste neu berechnet.

## So soll es sich verhalten

| Situation | Verhalten |
|---|---|
| App neu starten | Letzte Ansicht, letzte Übung, gleiche Stelle |
| Laptop weglegen, Handy öffnen | Das Handy zeigt genau die Karte vom Laptop |
| Auf dem Handy bist du gerade selbst aktiv | Nichts springt um. Ein Hinweis bietet an, den anderen Stand zu übernehmen |
| Kein Netz | Letzter Stand dieses Geräts |
| Übung älter als 24 Stunden | Start auf „Heute“ mit „Fortsetzen“ oder „Neu beginnen“, weil inzwischen andere Karten fällig sind |

Die 24 Stunden sind ein Vorschlag. Ändere die Zahl im Prompt, wenn du etwas anderes willst.

## Prompt für Claude Code

```text
Die App soll immer im letzten Stand starten, auch nach einem Gerätewechsel. Bin ich
mitten in einer Übung, soll das andere Gerät genau diese Stelle zeigen.

Lies zuerst README.md, docs/features/06-weitermachen.md, in apps/web/src:
app/App.tsx, app/nav.ts, services/store.ts, services/store.test.ts, views/Learn.tsx,
views/Drill.tsx, views/Gram.tsx, views/Read.tsx, views/Comic.tsx, views/Place.tsx,
views/Home.tsx, logic/core.ts, logic/pairs.ts, und in apps/api/src: handler.js,
tables.js, rank.js, events.js.

GRUNDSATZ
- Der Stand ist kein Ereignis. Er beschreibt nur, wo ich gerade bin, und wird
  überschrieben statt angehängt. Lernstand, Statistik und Prognose hängen weiter
  allein von den Ereignissen ab.
- Geht der Stand verloren oder ist er unlesbar, startet die App normal auf "Heute".
  Es darf nie eine Antwort verloren gehen oder doppelt zählen.

WAS ZUM STAND GEHÖRT
- Ansicht samt "from" und voriger Ansicht, damit "Zurück" weiter stimmt.
- Lerneinheit: eine ID und Beginn der Einheit, Karten in genau dieser Reihenfolge
  samt wiederholten Karten, alle Positionen, Zähler, die gewählten Sätze, Wörter,
  Verwechslungen, Grammatik und der Text. Speichere die Auswahl selbst. Sie auf dem
  anderen Gerät neu zu berechnen, ergäbe eine andere Liste.
- Innerhalb einer Aufgabe: verdeckt, aufgedeckt oder bei der Fehlerart, getippter
  Text, gelegte Satzteile, gewählte Antwort.
- Antwortzeit: die bisher aktive Zeit mitnehmen und danach weiterzählen. Die Pause
  zwischen den Geräten zählt nicht.
- Zurücknehmen: nur die letzten 10 Schritte, kompakt mit Ereignis-IDs statt
  Promises und ganzen Kartenlisten.
- Genauso für Drill, Grammatik-Übung, Comic und Einstufung.
- Lesestelle als Absatz oder Panel, nicht in Pixeln. Auf einem anderen Bildschirm
  liegt dieselbe Stelle woanders.
- Nicht übertragen: Aufnahmen, laufender Ton, offene Wortsuche, laufende
  KI-Anfragen, halb gezeichnete Striche. Eingefügte Texte und Familienchats, die noch
  nicht gespeichert sind, verlassen das Gerät nie.

AUFBAU
- Ein gemeinsamer Baustein, an den sich jede Übung mit wenigen Zeilen anschließt,
  etwa ein Hook. Neue Übungen sollen ihn später ebenfalls benutzen können.
- Form, Prüfung und Zusammenführen als reine Funktionen in logic, mit Versionsnummer
  im Stand. Fehlende Wörter oder Texte, unbekannte Version: Stand verwerfen.
- Höchstens 20000 Zeichen.

SCHRITT 1: DASSELBE GERÄT
- Stand nach jeder Änderung in IndexedDB speichern (kv), getrennt nach Konto.
- Eine Antwort und der neue Stand werden in einer Transaktion gespeichert. Sonst
  käme nach einem Absturz dieselbe Karte noch einmal.
- Beim Start wiederherstellen, ohne dass vorher kurz "Heute" aufblitzt.
- Ohne Speicher (volatile) und in der Demo ohne Fehler weiterlaufen.
- Zwei Tabs auf einem Gerät stören sich nicht: Neuladen behält den Stand des Tabs.

SCHRITT 2: ZWISCHEN GERÄTEN (erst nach meinem Okay zu Schritt 1)
- Kein neuer Dienst. /api/sync bekommt ein freiwilliges Feld für den Stand und gibt
  den aktuellen zurück. Der Server speichert zuerst die Ereignisse, dann den Stand. So
  kennt das andere Gerät immer alle Antworten, die zum Stand gehören. Anfragen ohne
  dieses Feld funktionieren wie bisher, auch die der Browser-Erweiterung.
- Speicherung wie bei der Rangliste: eine Zeile je Nutzer in einem eigenen Bereich der
  Tabelle, die überschrieben wird. Sie darf in der Ereignisliste nie auftauchen.
- Der Server prüft Form und Größe und vergibt eine fortlaufende Nummer. Die App
  schickt die Nummer mit, auf der ihr Stand beruht. Passt sie nicht, wird nicht
  überschrieben und die App bekommt den neueren Stand. Den Vergleich mit etag
  absichern wie in count(). Nicht nach Geräteuhren entscheiden.
- Nach einer Änderung etwa 1 Sekunde warten, dann senden. Beim Verlassen der App
  (visibilitychange auf hidden, pagehide) sofort senden, mit keepalive und ohne vorher
  auf die Sitzungsprüfung zu warten. Passt es nicht in die 64-KB-Grenze von
  keepalive, normal senden.
- Läuft schon ein Abgleich, darf die letzte Änderung nicht verloren gehen. Danach
  noch einmal senden.
- Beim Start mit Netz höchstens 2 Sekunden auf den Stand vom Server warten und
  "Letzter Stand wird geladen" zeigen. Danach mit dem lokalen Stand beginnen.
- Kehre ich zu einer offenen App zurück, den Stand holen. Ist er neuer und habe ich
  seitdem nichts getippt, direkt dorthin wechseln. Sonst nur ein Hinweis: "Auf einem
  anderen Gerät ging es weiter" mit "Dort weitermachen" und "Hier bleiben".
- "Hier bleiben" macht dieses Gerät zum aktuellen Stand.
- War ein Gerät offline und hat eigene Antworten, bleiben diese immer erhalten. Nur
  die Stelle wird nach denselben Regeln gewählt.
- Gibt es für die aktuelle Karte schon eine Bewertung dieser Einheit von einem anderen
  Gerät, diese Karte überspringen.
- Ist die Übung älter als 24 Stunden, auf "Heute" starten und "Fortsetzen" oder "Neu
  beginnen" anbieten. Beim Fortsetzen Karten auslassen, die inzwischen beantwortet
  oder pausiert sind.
- Beendete Einheit: Stand ist die Ansicht danach, nicht "Geschafft".
- Schalter in den Einstellungen: "Auf allen Geräten an derselben Stelle
  weitermachen", anfangs an. Aus heißt: nur lokal merken, den Stand auf dem Server
  löschen und keinen mehr holen.
- reset() löscht den Stand auch auf dem Server, sobald Netz da ist.

TESTS
- Reine Funktionen: speichern und laden ergibt denselben Stand, kaputte und zu große
  Stände werden verworfen, bereits beantwortete Karten werden ausgelassen.
- Server: falsche Nummer überschreibt nicht, zwei gleichzeitige Anfragen, fremdes
  Konto, Anfrage ohne Stand, Ereignisliste enthält ihn nicht.
- store: Änderung während eines laufenden Abgleichs, offline, Kontowechsel.
- e2e auf einem Gerät: neu laden bei verdeckter Karte, aufgedeckter Karte, halb
  getipptem Satz und im Comic. Danach ist alles wie vorher, auch "Zurücknehmen".
- e2e mit zwei Browser-Kontexten und einem gemeinsamen nachgebauten Server: am
  Laptop-Format 3 Karten beantworten und die vierte aufdecken, im Handy-Format öffnen.
  Dort steht dieselbe vierte Karte aufgedeckt. Weitermachen, zurück zum Laptop. Jede
  Antwort zählt genau einmal.
- e2e: beide Geräte aktiv, es springt nichts um, der Hinweis erscheint.

Ergänze in der README einen Abschnitt "Weitermachen auf einem anderen Gerät" und unter
"Wo die Daten liegen", was dafür gespeichert wird.

VORGEHEN
Zeig mir zuerst einen kurzen Plan und warte auf mein Okay. Weicht der Code von
dieser Beschreibung ab, gilt der Code. Sag mir die Abweichung im Plan.
Arbeite auf dem Branch "weitermachen" in kleinen Commits. Nicht pushen, nicht nach
main mergen: Ein Push auf main veröffentlicht die App. Halte dich an die Ordner aus
der README (logic ohne Oberfläche, Ansichten in views, Bausteine in ui), deutsche
Oberfläche, CSS-Variablen für Farben, keine neuen Abhängigkeiten.
Am Ende müssen in apps/web npm run format:check, npm test, npm run build und
npm run e2e durchlaufen, dazu npm test in apps/api und apps/extension. dist wie bisher
neu bauen und mit einchecken. Sag mir zum Schluss, was ich selbst prüfen soll.
```

## Danach selbst prüfen

- [ ] Am Laptop mitten in einer Karte aufhören, dann das iPhone öffnen: gleiche Karte, gleicher Zustand?
- [ ] Umgekehrt: iPhone sperren, Laptop öffnen
- [ ] Flugmodus am iPhone, drei Karten beantworten, Netz wieder an: Zählt jede Antwort genau einmal?
- [ ] Auf beiden Geräten dasselbe Konto und dieselbe Version (Einstellungen → Über die App)

Zwischen Geräten lässt sich das erst nach der Veröffentlichung richtig testen, weil die lokale Vorschau keinen Abgleich hat.

## Grenzen

- Der Wechsel braucht auf beiden Geräten Internet. Hat das erste beim Weglegen kein Netz, zeigt das zweite die vorherige Stelle.
- iOS beendet Apps im Hintergrund manchmal sofort. Dann kann die letzte Sekunde fehlen.
