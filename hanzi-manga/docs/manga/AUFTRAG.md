# Auftrag: Manga-Comics in die Hanzi-App einbauen

Baue in `apps/web` einen neuen Lesebereich „Comics“: Manga-Folgen mit chinesischen Sprechblasen, in denen man jedes Wort und jeden Satz antippen kann. Zielgruppe sind Jugendliche.

## Was schon da ist

| Datei | Inhalt |
|---|---|
| `apps/web/src/data/comics.json` | Serie mit Folge 1: Panels, Sprechblasen, Positionen, Übersetzungen |
| `apps/web/public/comics/dicke-katze-1/1.webp` bis `6.webp` | Die Bilder, ohne Text |
| `docs/manga/vorlage.png` | So soll die Folge aussehen |
| `docs/manga/mockup.dc.html` | Quelltext des Mockups. Nur zum Nachschlagen von Maßen, Blasenform und Farben. Nicht übernehmen: Es nutzt ein eigenes Vorlagenformat und Google Fonts. |

Lies zuerst `README.md`, dann `src/Read.tsx`, `src/text.ts`, `src/core.ts`, `src/store.ts`, `src/ui.tsx`, `src/App.tsx` und `src/styles.css`. Halte dich an den Stil dort: deutsche Oberfläche, deutsche Kommentare, CSS-Variablen für alle Farben, keine neuen Abhängigkeiten.

## Das soll entstehen

### 1. Einstieg
- Im Tab „Lesen“ steht über der Textliste eine Karte mit Titelbild, Serientitel und der nächsten Folge.
- Sie öffnet eine Serienseite mit allen Folgen (Titel, deutscher Titel, Zahl der neuen Wörter, gelesen oder nicht).
- Ergänze dafür in `ui.tsx` den Typ `View` um `{ v: 'comics' }` und `{ v: 'comic'; c: string; from: View }` und in `App.tsx` die Ansichten. Die Folge läuft ohne Tab-Leiste (`full`), bei der Serienseite bleibt „Lesen“ markiert.

### 2. Folge lesen (neue Datei `src/Comic.tsx`)
- Panels untereinander, von oben nach unten scrollen, größte Breite 560 px.
- Sprechblasen sind echter Text über dem Bild, nie Teil des Bildes.
- Jedes Wort ist ein Knopf. Antippen öffnet unten die Wortkarte mit Zeichen, Pinyin, Bedeutung, Anhören, „Lernen“ und „Kenne ich“.
- Der Knopf „DE“ an jeder Blase zeigt unten den ganzen Satz mit Pinyin, deutscher Übersetzung und Anhören.
- Pinyin-Umschalter wie beim Lesen: `a.set.pin` mit „Pinyin“, „Nur neue“ und „Aus“, gespeichert über `saveSet`.
- Neue und gelernte Wörter sind markiert wie im Reader (`status`), aber mit Farben, die auf weißer Blase gut lesbar sind, auch im Dark Mode. Die Blasen bleiben in beiden Modi weiß.
- Am Ende: „Fertig gelesen“ und ein Ausblick auf die nächste Folge.

### 3. Vorhandenes wiederverwenden
- Worttrennung mit `segment`, Bedeutung mit `look`, Status mit `status`, Abdeckung mit `cover`. Nicht neu schreiben.
- Die Wortkarte steckt heute in `Reader`. Ziehe sie in eine gemeinsame Komponente heraus, die Reader und Comic benutzen. Der Reader muss sich danach genauso verhalten wie vorher.
- Steht ein Wort unter `gloss` der Folge, gilt dort diese Bedeutung statt der aus dem Wörterbuch. Beispiel: 回头 heißt im Wörterbuch „wenden, umlenken; nachher“, hier aber „sich umdrehen“. Das gilt nur für die Anzeige im Comic.
- „Lernen“ schreibt wie im Reader ein `add`-Ereignis mit dem Satz aus der Blase als Fundstelle, „Kenne ich“ ein `know`-Ereignis.
- „Fertig gelesen“ schreibt ein `read`-Ereignis mit `x: 'comic:<Folgen-ID>'`.
- **Keine neue Ereignisart einführen.** Die erlaubten Arten stehen doppelt, in `store.ts` und in `apps/api/src/handler.js`. Mit den vorhandenen bleiben Server und Abgleich unverändert.

### 4. Folgen freischalten
- Folge 1 ist immer offen. Jede weitere öffnet sich, wenn die vorige gelesen ist und danach mindestens 5 Karten wiederholt wurden (`rev`-Ereignisse nach dem ersten `read` der vorigen Folge).
- Schreibe das als reine Funktion ohne Oberfläche, berechnet aus der Ereignisliste. Zeige, wie viele Wiederholungen noch fehlen.
- Folge 2 hat noch keine Bilder (`panels` ist leer). Ist sie freigeschaltet, steht dort „Kommt bald“. Sie darf sich nicht öffnen lassen.

## Datenformat `comics.json`

- `x`, `y`, `w`, `h` einer Blase sind Prozent der Panelbreite und Panelhöhe. `y` kann negativ sein oder die Blase über den Rand ragen, das ist gewollt: Blasen dürfen auf das Nachbarpanel reichen und werden nicht abgeschnitten.
- `form`: `rund` (Ellipse mit Zipfel), `zacken` (Ausruf), `handy` (Nachricht auf dem Display, ohne Rahmen, um `dreh` Grad gedreht).
- `zipfel`: Seite und Stelle in Prozent entlang dieser Seite. Der Zipfel zeigt zum Sprecher.
- `zeilen`: fester Zeilenumbruch. Zusammengesetzt ergeben sie den ganzen Satz.
- `de`: Knopfposition für „DE“, in Prozent der Blase (Mitte des Knopfs).
- Die Positionen stammen aus einem 366 px breiten Panel mit 24 px großen Zeichen und 13 px Pinyin. Damit es auf jeder Breite passt, skaliere die Schrift mit dem Panel (Container-Einheit `cqw`), mindestens 20 px für Zeichen und 11 px für Pinyin.

## Worauf du achten musst

- **Offline:** In `vite.config.ts` fehlt `webp` in `globPatterns`. Ohne das fehlen die Bilder ohne Netz.
- **Azure:** In `public/staticwebapp.config.json` fehlt `webp` in der Ausnahmeliste von `navigationFallback`. Ohne das liefert ein fehlendes Bild die Startseite statt 404.
- **Bildpfade** über `import.meta.env.BASE_URL` bauen, denn der Demo-Build läuft unter `./`.
- **Schriften:** nur Systemschriften für die Blasen (`'PingFang SC', 'Noto Sans SC', 'Microsoft YaHei', sans-serif`, fett). Die Content-Security-Policy blockiert fremde Server, und Google ist in China nicht erreichbar.
- **Ebenen:** Die Wortkarte muss über allen Blasen liegen. Genau das war im Mockup zuerst falsch.
- **Bedienbarkeit:** „DE“ und alle Knöpfe außerhalb der Blasen mindestens 44 px groß. Wörter in den Blasen mindestens 44 px hoch, in der Breite so viel, wie die Blase erlaubt. Alle mit Tastatur erreichbar, `alt`-Texte aus den Daten, `lang="zh-CN"` an chinesischem Text. Die offene Wortkarte darf die letzte Blase nicht dauerhaft verdecken.
- **Ladezeit:** Bilder ab dem dritten Panel mit `loading="lazy"`, Seitenverhältnis immer aus den Daten, damit nichts springt.

## Tests (vitest, wie in `src/text.test.ts`)

1. Jede Folge: eindeutige ID, alle Bilddateien vorhanden, jede Blase hat Text und Übersetzung.
2. Jedes Wort jeder Blase hat eine deutsche Bedeutung (Wörterbuch oder `gloss`), und jedes `gloss`-Wort kommt in der Folge als eigenes Wort vor.
3. Freischaltung: nicht gelesen, gelesen mit 4 Wiederholungen, gelesen mit 5, Wiederholungen vor dem Lesen zählen nicht.
4. `gloss` ändert nichts am Reader.

## Fertig, wenn

- `npm test` und `npm run build` in `apps/web` laufen ohne Fehler durch, ebenso `npm run build -- --mode demo`.
- Die Folge bei 360, 390 und 560 px Breite so aussieht wie `docs/manga/vorlage.png`: kein Text ragt aus einer Blase, kein waagerechtes Scrollen, auch mit ausgeschaltetem Pinyin. Prüfe das mit Screenshots, wenn du einen Browser steuern kannst. Sonst sag mir, was ich selbst ansehen soll.
- Hell- und Dunkelmodus funktionieren.
- `README.md` hat einen kurzen Abschnitt „Comics“: wie man eine neue Folge anlegt, und dass die Dialoge noch von einem Muttersprachler geprüft werden müssen.

## Vorgehen

1. Zeig mir zuerst einen kurzen Plan mit den Dateien, die du änderst, und warte auf mein Okay.
2. Arbeite auf dem Branch `comics`, in kleinen Commits: gemeinsame Wortkarte, Daten und Tests, Comic-Ansicht, Freischaltung, Offline und README.
3. Nicht pushen und nichts nach `main` mergen. Ein Push auf `main` bringt die App sofort auf Azure.
4. Ändere weder Dialoge noch Bilder. Fällt dir ein Fehler auf, sag es mir.
