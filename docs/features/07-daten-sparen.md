# 07 Weniger Datenverbrauch

**Nutzen:** Was schon auf dem Gerät liegt, wird nicht noch einmal geladen. Die App läuft besser in schwachem Hotel-WLAN und spart mobiles Datenvolumen.

**Umfang:** mittel, in drei Schritten

**Voraussetzung:** keine. Am besten vor Feature 06, denn das gleicht öfter ab und benutzt denselben Code.

## Was heute schon gut ist

Wörterbuch, Beispielsätze, Schriften und App-Code werden einmal geladen und bleiben auf dem Gerät. Nach einem Update lädt die App nur geänderte Dateien. Aufnahmen und Strichfolgen bleiben nach dem ersten Benutzen.

## Wo Daten verschwendet werden

Gemessen am Stand `eceabb3`, der Abgleich mit dem echten Server-Code nachgestellt:

| Stelle | Heute | Ziel |
|---|---|---|
| Abgleich beim Üben: Antworten der letzten 5 Minuten kommen jedes Mal zurück | 150 KB je 60 Antworten | unter 10 KB |
| Abgleich ohne Neues: Die zuletzt gesendeten Antworten kommen immer wieder | bis 50 KB jedes Mal, nach 500 offline gesammelten Antworten | unter 1 KB |
| Rangliste mit eigenem Foto: Das Foto geht nach jeder Antwortpause mit | bis 24 KB jedes Mal | nur, wenn es sich ändert |
| Rangliste ansehen: Alle Fotos werden jedes Mal geladen | bis 24 KB je Person | nur neue Fotos |
| Comics: Alle Bilder hängen an Installation und Update. Bricht eines ab, kommt auch das Update nicht an | 260 KB je Folge | automatisch im Hintergrund, jedes Bild nur einmal |
| Update: Grammatik und Zeichenerklärungen stecken im App-Code | etwa 95 KB zu viel je Update | nur bei Änderung |
| Aufnahme beim ersten Abspielen: wird zweimal angefordert | etwa 4 KB zu viel je Wort | einmal |

## Prompt für Claude Code

```text
Die App soll sparsamer mit der Datenverbindung umgehen. Was schon auf dem Gerät liegt,
darf nicht noch einmal geladen werden.

Lies zuerst README.md, docs/features/07-daten-sparen.md, apps/api/src: handler.js,
handler.test.js, tables.js, rank.js, rank.test.js, und in apps/web: vite.config.ts,
src/services/store.ts, src/services/store.test.ts, src/services/speech.ts,
src/logic/rank.ts, src/views/Ranking.tsx, src/views/Comic.tsx, src/views/Settings.tsx.

GRUNDSATZ
- Keine Antwort darf verloren gehen oder doppelt zählen. Im Zweifel lieber ein paar
  Byte zu viel.
- Ältere App-Fassungen und die Browser-Erweiterung müssen weiter abgleichen können.
- Offline muss alles weiter gehen, was heute offline geht, auch ungelesene Comics.

SCHRITT 0: MESSEN
- Schreibe zuerst einen Test, der mit dem echten handler.js und einem nachgebauten
  Speicher 60 Antworten im Abstand von 10 Sekunden abgleicht und die Bytes zählt. Dazu
  ein Abgleich ohne neue Antworten, nachdem 500 auf einmal gesendet wurden.
- Halte die heutigen Werte im Plan fest. Am Ende stehen die Zielwerte aus der Tabelle
  als feste Grenzen im Test.

SCHRITT 1: ABGLEICH
- Der Server lässt den Zeiger absichtlich 5 Minuten zurück, damit gleichzeitige
  Schreibvorgänge anderer Geräte nicht verloren gehen. Dieser Schutz bleibt.
- Für dieses Fenster schickt die App kurz mit, welche Antworten sie schon hat. Der
  Server schickt nur die übrigen. Ohne diese Angabe verhält er sich wie bisher.
- Ist die letzte Zeile älter als das Fenster, steht der Zeiger hinter ihr. Heute steht
  er genau auf ihr, deshalb kommt sie bei jedem Abgleich wieder.
- Kein zweiter Abgleich innerhalb von 30 Sekunden, wenn es nichts zu senden gibt. Beim
  Starten und beim Netz-zurück trotzdem sofort.
- Beim Verstecken der App nur abgleichen, wenn etwas offen ist.

SCHRITT 2: RANGLISTE
- Eigenen Stand höchstens alle 5 Minuten und am Ende einer Übung senden. Abmelden von
  der Rangliste weiterhin sofort.
- Das Foto bekommt eine Kennung aus seinem Inhalt. Die App schickt das Foto nur, wenn
  der Server diese Kennung noch nicht hat. Der Server behält sonst das vorhandene.
- Die Liste enthält nur Kennungen. Die App fragt fehlende Fotos nach und merkt sie sich
  je Konto lokal. Fotos von Personen, die nicht mehr in der Liste stehen, werden
  gelöscht. Dasselbe gilt beim Abmelden von der Rangliste und bei reset().

SCHRITT 3: DATEIEN
- Comics bleiben automatisch offline verfügbar, ohne dass ich etwas antippen muss. Sie
  sollen aber Installation und Updates nicht mehr aufhalten: aus dem Vorabladen nehmen
  und nach dem Start im Hintergrund holen, ein Bild nach dem anderen, mit CacheFirst
  behalten.
- Nur laden, was noch fehlt. Nach einem Abbruch beim nächsten Start dort weitermachen,
  nicht von vorn. Bilder, die es nicht mehr gibt, löschen.
- Öffne ich eine Folge, die noch nicht da ist, kommen ihre Bilder zuerst dran. Fehlende
  Bilder ohne Netz verständlich melden.
- Die Serienseite zeigt, ob alle Folgen offline da sind oder wie viele noch fehlen.
- Bilddateien dürfen sich unter gleichem Namen nicht unbemerkt ändern: Kennung aus dem
  Inhalt an die Adresse hängen oder in den Dateinamen nehmen.
- Große Inhalte, die sich selten ändern (Grammatik, Zeichenerklärungen), in eigene
  Dateien trennen, damit ein Update nur den geänderten Code lädt. Weise das nach: zwei
  Builds mit verschiedener APP_VERSION dürfen sich nur in kleinen Dateien unterscheiden.
- Aufnahmen beim ersten Abspielen nur einmal laden. Auf dem iPhone darf das Abspielen
  nach einem Tipp dadurch nicht blockiert werden. Geht beides zusammen nicht sicher,
  lass es, wie es ist, und sag es mir.
- Prüfe nach der Veröffentlichung, ob Azure lex.csv und examples.csv komprimiert
  ausliefert. Gib mir dafür einen curl-Befehl. Falls nicht, schlag eine Lösung vor,
  ändere aber noch nichts.

EINSTELLUNGEN
- Schalter "Daten sparen", anfangs aus. An heißt: beim Üben nur alle 2 Minuten, beim
  Verlassen und am Ende abgleichen und Comics erst beim Öffnen laden. Steht der Schalter
  auf aus, kommen die Comics immer automatisch.
- Ist Feature 06 (Weitermachen) schon eingebaut, den Kartenstapel nur einmal je Einheit
  senden und danach nur die Position. Beim Verlassen der App wird immer sofort
  gesendet, auch mit "Daten sparen".

TESTS
- Zwei Geräte schreiben gleichzeitig, eines davon verspätet: Beide haben danach alle
  Antworten genau einmal.
- Abgleich mit und ohne die neue Angabe, mehr als 1000 Einträge, erste Anmeldung auf
  einem neuen Gerät, abgebrochene Antwort des Servers.
- Rangliste: Foto ändern, entfernen, abmelden, unbekannte Kennung.
- e2e: App zweimal starten, beim zweiten Mal wird keine große Datei und kein
  Comic-Bild mehr geladen. Nach dem Hintergrundladen offline gehen und eine nie geöffnete
  Folge lesen. Laden mittendrin abbrechen, neu starten: Es fehlen danach keine Bilder. Aufnahme zweimal abspielen, offline noch einmal.

Ergänze in der README einen kurzen Abschnitt "Datenverbrauch".

VORGEHEN
Zeig mir zuerst einen kurzen Plan mit den gemessenen Werten und warte auf mein Okay.
Halte nach jedem Schritt an. Weicht der Code von dieser Beschreibung ab, gilt der Code.
Sag mir die Abweichung im Plan. Arbeite auf dem Branch "daten-sparen" in kleinen
Commits. Nicht pushen, nicht nach main mergen: Ein Push auf main veröffentlicht die
App. Halte dich an die Ordner aus der README, deutsche Oberfläche, CSS-Variablen für
Farben, keine neuen Abhängigkeiten. Am Ende müssen in apps/web npm run format:check,
npm test, npm run build und npm run e2e durchlaufen, dazu npm test in apps/api und
apps/extension. dist wie bisher neu bauen und mit einchecken. Nenne mir zum Schluss die
Werte vorher und nachher und was ich selbst prüfen soll.
```

## Danach selbst prüfen

- [ ] iPhone: Aufnahme nach dem ersten Tipp hörbar?
- [ ] Zwei Geräte abwechselnd benutzen: gleiche Zahl an Antworten in der Statistik?
- [ ] Flugmodus: Lernen, Lesen und ein noch nie geöffneter Comic funktionieren
- [ ] iPhone-Einstellungen → Mobilfunk: Verbrauch vor und nach einer Lerneinheit vergleichen

## Nicht vergessen

Auf dem iPhone die App immer über den Home-Bildschirm öffnen. Safari löscht gespeicherte Daten von Webseiten, die man länger nicht besucht, und dann lädt alles neu.
