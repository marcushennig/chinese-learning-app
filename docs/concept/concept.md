# Konzept: Chinesisch-Lern-App

28\. Dez. 2026

## Ziel

Die App bringt früheres Chinesisch in 25 Minuten am Tag zurück: Schriftzeichen erkennen, per Pinyin tippen und echte Texte lesen. Handschrift gehört bewusst nicht dazu.

- **Ausgangslage:** ein Jahr Chinesisch vor 17 Jahren, heute etwa 50 % Verständnis zu Hause, früher einfache Texte gelesen
- **Nutzer:** eine Person, am Handy und am Computer
- **Zeichen:** vereinfachtes Chinesisch
- **Grundsatz:** möglichst viele Open-Source-Bausteine, eigener Code nur für das Persönliche

Die App erfüllt ihren Zweck, wenn nach zwölf Wochen Familienchats und kurze Alltagstexte ohne Wort-für-Wort-Nachschlagen lesbar sind.

## Funktionen

Alle Funktionen der Tabelle sind gebaut. Die Spalte „Version“ zeigt, in welcher Reihenfolge du sie am besten in den Alltag holst.

| Funktion | Was sie tut | Version |
| --- | --- | --- |
| Einstufungstest | 600 häufige Zeichen: bekannt, unsicher, unbekannt | 1 |
| Erkennen | Wort sehen, Aussprache und Bedeutung abrufen | 1 |
| Tippen nach Gehör | Satz hören, mit der Pinyin-Tastatur eintippen | 1 |
| Problemzeichen | Schwächen erkennen und gezielt üben | 1 |
| Beispiele | Wörter, Satz und Mini-Text zu jedem Zeichen | 1 |
| HSK-Stand | Stufe mit Zwischenstufen und Zeit bis zur nächsten | 1 |
| Leser | Text oder Link einfügen, Wörter färben, antippen, speichern | 2 |
| KI-Texte | Geschichten passend zum eigenen Wortschatz | 2 |
| Grammatik | 112 farbige Lektionen in 12 wählbaren Themen, mit Vergleich zum Deutschen und Übung | 2 |
| Browser-Erweiterung | dieselbe Färbung direkt auf chinesischen Websites | 3 |
| Familienwörter | Wortlisten aus Aufnahmen oder Chats übernehmen | 4 |
| Button-Farbe | acht Vorschläge oder jede eigene Farbe, Schrift bleibt lesbar | 2 |

### Eine Lerneinheit

1. **Fällige Karten** (10 Minuten): Erkennen in gemischter Reihenfolge
2. **Tippen nach Gehör** (5 Minuten): bevorzugt mit den drei größten Problemzeichen
3. **Lesen** (10 Minuten): ein kurzer Text mit höchstens drei neuen Wörtern

Dazwischen kommen einige Wörter vom Deutschen aus und bis zu zwei Paare ähnlicher Zeichen.

Neue Wörter aus der HSK-Liste kommen nur dazu, wenn weniger als 60 Karten fällig sind. So wächst kein Berg an Wiederholungen. Selbst gewählte Wörter bekommen immer mindestens fünf Plätze.

## Lernalgorithmus

Zwei Ebenen arbeiten zusammen: FSRS plant, **wann** ein Wort wiederkommt. Ein eigenes Zeichenprofil bestimmt, **was** gezielt geübt wird.

### Wiederholung mit FSRS

Jedes Wort hat eine Karte zum Erkennen. FSRS schätzt für jede Karte die Wahrscheinlichkeit R, dass sie noch gewusst wird. Fällig wird sie, wenn R unter 90 % sinkt. Das Tippen nach Gehör läuft über ganze Sätze und verändert die Fehlerwerte der Zeichen. Dazu hat jedes Wort eine eigene Hör-Karte: Ist sie fällig, kommt ein Satz mit diesem Wort früher dran.

### Problemzeichen

Für jedes Zeichen führt die App drei getrennte Fehlerwerte: Bedeutung, Aussprache und Verwechslung. Jede Antwort verschiebt den passenden Wert:

```latex
S_{neu} = 0{,}8 \cdot S_{alt} + 0{,}2 \cdot e
```

Dabei ist e = 0 bei richtig, 0,4 bei richtig nach mehr als acht Sekunden und 1 bei falsch.

- **Problemzeichen** ab S ≥ 0,4 und mindestens vier Antworten
- **Gelöst** bei S < 0,2
- **Zuordnung in Wörtern:** Beim Tippen zeigt die falsche Silbe, welches Zeichen gemeint ist. Bei einem Bedeutungsfehler zählt jedes Zeichen des Wortes anteilig.

| Fehlerart | Beispiel | Übung |
| --- | --- | --- |
| Bedeutung | 忘 nicht erkannt | neues Beispiel und Hinweis auf den Baustein 心 |
| Aussprache | 银 als „yín“ nicht gewusst | mehr Hören und Tippen |
| Verwechslung | 买 statt 卖 gewählt | beide Zeichen nebeneinander im Satz |

### Reihenfolge

Neue Wörter werden nach Häufigkeit F und Familienbonus B sortiert, fällige Karten zusätzlich nach dem Vergessensrisiko:

```latex
P_{neu} = F \cdot B \qquad P_{\text{fällig}} = F \cdot B \cdot (1 - R)
```

F liegt zwischen 0 und 1, das häufigste Wort hat 1. B ist 1,5 für Wörter aus dem Familienalltag, sonst 1. Alle Schwellen sind Startwerte und sollten nach vier Wochen mit den eigenen Daten geprüft werden.

### HSK-Stand und Prognose

Die App zeigt den Stand als Kommazahl, zum Beispiel 2,3: HSK 2 ist erreicht, und rund 30 % des Wegs zu HSK 3 sind geschafft. Grundlage ist der HSK-Lehrplan von 2025.

| Stufe | Neue Wörter | Wörter gesamt | Neue Zeichen | Zeichen gesamt |
| --- | --- | --- | --- | --- |
| HSK 1 | 300 | 300 | 246 | 246 |
| HSK 2 | 200 | 500 | 125 | 371 |
| HSK 3 | 500 | 1.000 | 284 | 655 |
| HSK 4 | 1.000 | 2.000 | 441 | 1.096 |
| HSK 5 | 1.600 | 3.600 | 431 | 1.527 |
| HSK 6 | 1.800 | 5.400 | 413 | 1.940 |
| HSK 7–9 | 5.600 | 11.000 | 1.148 | 3.088 |

Quelle: [Wikipedia, Hanyu Shuiping Kaoshi](https://en.wikipedia.org/wiki/Hanyu_Shuiping_Kaoshi). Gezählt werden Zeichen zum Erkennen, nicht zum Schreiben.

Für jede Stufe berechnet die App getrennt für Zeichen und Wörter, welcher Anteil des Nötigen gewusst wird. R ist die Erinnerungswahrscheinlichkeit aus FSRS, N die Zahl der neuen Einträge der Stufe:

```latex
p = \min\!\left(1,\ \frac{1}{0{,}8 \cdot N}\sum_{i=1}^{N} R_i\right) \qquad H = L + \min(p_{\text{Zeichen}},\ p_{\text{Wörter}})
```

- **Erreicht** ist eine Stufe, wenn 80 % ihrer Zeichen und 80 % ihrer Wörter gewusst werden. L ist die höchste Stufe, bis zu der alle erreicht sind.
- **Zwischenstufe:** Der zweite Summand gilt für die Stufe L + 1. Es zählt der schwächere Wert, und die App nennt ihn.
- **Nie geübt** zählt als R = 0. Der Einstufungstest liefert deshalb den Startwert.

Die Zeit bis zur nächsten Stufe folgt aus dem Fehlenden und dem Lerntempo v. Der langsamere der beiden Werte zählt:

```latex
t = \max_{k}\ \frac{0{,}8 \cdot N_k - \sum R_i}{v_k} \qquad \sigma_t \approx t \cdot \frac{\sigma_v}{v}
```

- **Lerntempo v** ist der Nettozuwachs pro Tag an Zeichen oder Wörtern der nächsten Stufe. Es wird aus den letzten 28 Tagen gefittet, Vergessen ist also enthalten.
- **Beispiel:** 62 von 227 nötigen Zeichen, v = 1,9 ± 0,2 pro Tag. HSK 3 ist dann in 87 ± 9 Tagen erreicht.
- **Andere Lernzeit:** Die App rechnet auch für 15 oder 40 Minuten am Tag. Sie nimmt vereinfacht an, dass das Tempo mit der Lernzeit wächst.
- **Zu wenig Daten:** In den ersten 14 Tagen oder bei v ≤ 0 zeigt die App keine Prognose.

Der Wert misst Zeichen und Wörter. Er sagt nicht voraus, ob die Prüfung bestanden wird, denn dort zählen auch Hören und Grammatik.

## Grammatik

Grammatik wird gezeigt statt beschrieben: Jede Rolle im Satz hat eine feste Farbe, und der deutsche Satz steht in denselben Farben daneben. Linien verbinden, was zusammengehört. So sieht man sofort, wo sich die Reihenfolge ändert.

### Themen

Die Grammatik ist in 12 Themen aufgeteilt. Du wählst ein Thema, suchst nach einem Zeichen wie 把 oder folgst dem Vorschlag der App. Jedes Thema ist in Grundlagen, Aufbau und Fortgeschritten gegliedert.

| Thema | Lektionen | Beispiele |
| --- | --- | --- |
| Satzbau | 9 | 是, 有, 在, Thema nach vorn |
| Fragen | 10 | 吗, Fragewörter, 还是, 谁都 |
| Nicht, können, wollen, müssen | 7 | 不 und 没, 会, 能, 可以, 应该 |
| Dinge und Mengen | 14 | Zählwörter, 万, Datum, Relativsätze mit 的 |
| Zeit und Ablauf | 13 | 了, 过, 着, 就 und 才, Dauer |
| Ergebnis und Richtung | 7 | 看完, 跑出来, 看得懂, 得 |
| Vergleichen | 7 | 比, 没有, 跟…一样, 越来越 |
| Besondere Satzmuster | 8 | 把, 被, 让, 是…的, 连…都 |
| Verhältniswörter | 10 | 跟, 给, 离, 对, 除了 |
| Kleine Wörter | 9 | 也, 都, 还, 再, 又, 地 |
| Sätze verbinden | 12 | 因为…所以, 如果…就, 不管…都 |
| Schriftsprache | 6 | 之, 而, 于, 所, 将 |

Damit sind die tragenden Satzmuster des modernen Chinesisch abgedeckt. Nicht enthalten sind einzelne feste Redewendungen, seltene Varianten und klassisches Chinesisch.

### Farben

| Rolle | Beispiel | Deutsch |
| --- | --- | --- |
| Wer | 我 (wǒ) | ich |
| Wann | 今天 (jīntiān) | heute |
| Wo, Wohin, Ergebnis | 在家 (zài jiā) | zu Hause |
| Tun | 吃 (chī) | essen |
| Was | 面 (miàn) | Nudeln |
| Signalwort | 了, 把, 吗 | zeigt die Funktion an |

Die Farben gelten in Lektionen, Beispielen und Übungen. Im farbigen Satz steht die Rolle zusätzlich als Wort darunter, damit niemand auf die Farbe allein angewiesen ist.

### Aufbau einer Lektion

Eine Lektion dauert etwa fünf Minuten und hat immer dieselben sechs Teile:

1. **Kernidee** in einem Satz
2. **Farbiger Satz** auf Chinesisch und Deutsch, mit Linien verbunden
3. **Regel** in höchstens zwei Sätzen
4. **Vergleich mit dem Deutschen**
5. **Grenze des Vergleichs** mit einem typischen Fehler und der Korrektur
6. **Beispiele und Übung:** den Satz aus Wörtern selbst bauen

### Vergleiche mit dem Deutschen

| Thema | Chinesisch | Hilft beim Merken | Grenze |
| --- | --- | --- | --- |
| Satzbau | 我今天在家吃面 | weil ich heute zu Hause Nudeln esse | Das Verb steht vor dem Was |
| 了 (le) | 买了 | gekauft | heißt „fertig“, nicht „früher“ |
| 把 (bǎ) | 把门关上 | die Tür zumachen | nach dem Verb muss etwas folgen, meist ein Ergebnis |
| 的 (de) | 妈妈的鱼 | Mamas Fisch | steht auch nach Eigenschaften |
| Zählwörter | 三张纸 | drei Blatt Papier | nötig bei fast allen Dingen |
| 吗 (ma) | 你去吗？ | gesprochenes Fragezeichen | die Wortstellung bleibt gleich |
| 比 (bǐ) | 我比你高 | größer als du | steht vor der Eigenschaft |

### Wann welches Thema kommt

- **Aus dem Text:** Kommt ein Muster in einem gelesenen Text mehrmals vor, schlägt die App die Lektion vor. Ein Tipp auf 了 im Leser führt direkt dorthin.
- **Aus Fehlern:** Wer beim Tippen Wörter vertauscht, soll die passende Satzbau-Lektion bekommen. Das ist noch nicht gebaut.
- **Wiederholung:** Jedes Thema hat eine eigene FSRS-Karte. Abgefragt wird immer mit einem neuen Satz, nie mit der Regel.
- **Zeit:** Höchstens zweimal pro Woche ersetzt eine Lektion das Tippen nach Gehör. Ein Termin pro Woche gehört einer neuen Lektion, damit Wiederholungen sie nicht verdrängen. Es bleibt bei 25 Minuten.

### So entstehen die Texte

1. Die KI schreibt Erklärung, Vergleich, Fehlerbeispiel und Beispielsätze nach einer festen Vorlage.
2. Jedes Wort erhält eine Rolle, zum Beispiel wer oder tun. Daraus entstehen Farben und Linien automatisch.
3. Die App prüft, ob alle Wörter bekannt sind oder höchstens eines neu ist.
4. Ein zweiter KI-Durchlauf sucht nach falschen Sätzen und schiefen Vergleichen.
5. Ein Muttersprachler prüft jede Regel und jedes Fehlerbeispiel einmal. Erst danach wird die Lektion freigegeben.

Regel und Vergleich bleiben danach fest. Nur weitere Beispielsätze werden auf Wunsch neu erzeugt. 112 Lektionen sind geschrieben, Schritt 5 steht für alle noch aus. Bis dahin weist die App in den Einstellungen darauf hin.

## Architektur und Tech-Stack

Eine installierbare Web-App auf Azure ist der Kern, weil sie auf iPhone und Computer läuft und ohne App Store auskommt. Erweiterung und Aufnahme-Skript ergänzen sie am Computer.

![Diagram: App und Erweiterung teilen sich einen Wortstand (Architektur · fünf Bausteine)](images/chart-33ca10cc4ea57340.png)

+ Lern-App (PWA) (highlighted) · Karten, Tippen nach Gehör, Leser, Grammatik · FSRS und Problemzeichen · speichert lokal, lernt auch offline
+ Browser-Erweiterung · färbt Wörter auf Websites · speichert Wort, Satz und Link · nur am Computer
+ Azure (Static Web Apps, Functions, Table Storage) · Anmeldung, Datenbank, Webseiten in Lesetext umwandeln · verwahrt den API-Schlüssel
+ Skript auf dem eigenen Computer · wandelt Aufnahmen in Text um
+ KI-Modell · schreibt Texte aus bekannten Wörtern
+ Lern-App (PWA) ↔ Azure (Static Web Apps, Functions, Table Storage): Antworten und Wortstand
+ Browser-Erweiterung ↔ Azure (Static Web Apps, Functions, Table Storage): Wortstand
+ Skript auf dem eigenen Computer → Azure (Static Web Apps, Functions, Table Storage)
+ Azure (Static Web Apps, Functions, Table Storage) ↔ KI-Modell

| Bereich | Wahl | Warum |
| --- | --- | --- |
| Oberfläche | React, TypeScript, Vite | verbreitet, KI-Werkzeuge schreiben es zuverlässig |
| Installierbar, offline | vite-plugin-pwa | Symbol auf dem Startbildschirm, Lernen ohne Netz |
| Lokaler Speicher | IndexedDB mit Dexie | große Wörterbücher und schnelle Suche im Gerät |
| Wiederholung | ts-fsrs | FSRS als fertige TypeScript-Bibliothek |
| Worttrennung | eigenes Verfahren mit Wörterbuch und Häufigkeiten | klein, gleiches Ergebnis in App und Erweiterung, Korrekturen wirken sofort |
| Wörterbuch | CC-CEDICT, HanDeDict | 10.057 HSK-Wörter auf Deutsch und Englisch, dazu rund 107.000 weitere auf Deutsch |
| Beispielsätze | Tatoeba, dazu eigene | drei je Wort bis HSK 4, vom leichten zum schweren, darüber hinaus soweit vorhanden |
| Zeichenbausteine | Make Me a Hanzi | Zerlegung, dazu eigene Erklärungen auf Deutsch |
| Hosting | Azure Static Web Apps, Gratis-Tarif | HTTPS, Anmeldung und Veröffentlichung über GitHub inklusive |
| Server | Azure Functions, Table Storage | Abgleich und KI-Anbindung, ohne feste Grundgebühr |
| Webseiten lesen | Mozilla Readability | entfernt Menüs und Werbung |
| Erweiterung | Manifest V3, gebaut mit esbuild | ein Code für Chrome und Edge |
| KI-Texte | Claude API über den Server | Schlüssel bleibt geschützt, Modell austauschbar, höchstens 40 Anfragen am Tag |
| Aussprache | Sprachausgabe des Geräts | kostenlos und sofort verfügbar |
| Aufnahmen | Python mit faster-whisper | läuft auf dem eigenen Computer |
| Tests | Vitest, Playwright | sichert Algorithmus und Abläufe |

Lernlogik und Worttrennung stehen in zwei Dateien der Lern-App. Die Erweiterung baut dieselben Dateien ein:

```
apps/web          Lern-App, darin src/logic/core.ts (Algorithmus) und src/logic/text.ts (Worttrennung)
apps/extension    Browser-Erweiterung
apps/api          Azure Functions: Abgleich, KI-Anbindung, Webseiten laden
tools/import      Wörterbücher bauen, Aufnahmen in Text umwandeln
infra             Einrichtung auf Azure
```

Der Code liegt in einem privaten GitHub-Repo. Ein Skript richtet Azure einmal vom Mac aus ein. Danach testet, baut und lädt GitHub Actions jede neue Version hoch. Schlägt ein Test fehl, bleibt die alte Version online. Terraform ist für drei Azure-Ressourcen nicht nötig.

### Betrieb auf Azure

Für eine Person kostet der Betrieb voraussichtlich unter 1 Cent im Monat. Dazu kommen nur die KI-Texte.

| Baustein | Aufgabe | Freimenge |
| --- | --- | --- |
| [Static Web Apps](https://learn.microsoft.com/azure/static-web-apps/quotas) | App ausliefern, Anmeldung | 100 GB Datenverkehr im Monat, 250 MB je App |
| Functions, in Static Web Apps enthalten | Abgleich, KI-Aufruf | im Gratis-Tarif enthalten |
| [Table Storage](https://azure.microsoft.com/en-us/pricing/details/storage/tables/) | Antworten und Wortstand | keine, dafür nur 0,045 $ je GB im Monat |

- **Anmeldung:** mit einem Microsoft- oder GitHub-Konto. Nur eingeladene Konten erhalten Zugriff.
- **Neuinstallation:** Wird die App vom Home-Bildschirm gelöscht, holt sie nach dem Anmelden alle Antworten zurück und berechnet den Stand neu.
- **Ohne Netz:** Die App lernt lokal weiter und gleicht später ab. Sie zeigt an, wann zuletzt gesichert wurde.
- **Kostenschutz:** Der Speicher hat keine feste Grundgebühr. Zur Sicherheit eine Kostenwarnung bei 1 € setzen.
- **Grenze auf dem iPhone:** Die Browser-Erweiterung gibt es nur am Computer. Am iPhone werden Texte oder Links in die App eingefügt.

## Datenmodell

Gespeichert wird eine einzige Liste von Ereignissen: jede Antwort, jeder Text, jede Einstellung. Einträge werden nur angehängt, nie geändert. Karten, Zeichenprofile und HSK-Stand berechnet die App daraus neu, auch wenn sich der Algorithmus ändert.

![Diagram: Alles wird aus einer Ereignisliste berechnet (Datenmodell · persönliche Daten und ihr Weg)](images/chart-c18b1e62011b0e9e.png)

+ Lernen · place, rev, typ, gram
+ Lesen · text, read, add, know, split
+ Einstellungen · set
+ Ereignisliste (highlighted) · nur anhängen, nie ändern · Gerät und Table Storage
+ Karten · FSRS-Werte, Fälligkeit
+ Zeichenprofil · Fehlerwerte, Verwechslungen
+ Wortstand und HSK · Farben im Text, Prognose
+ Lernen → Ereignisliste
+ Lesen → Ereignisliste
+ Einstellungen → Ereignisliste
+ Ereignisliste → Karten
+ Ereignisliste → Zeichenprofil
+ Ereignisliste → Wortstand und HSK

### Nachschlagedaten

Sie sind für alle gleich, werden mit der App ausgeliefert und nicht abgeglichen.

| Datei | Inhalt |
| --- | --- |
| `dict.json` | 10.057 HSK-Wörter mit Pinyin, Deutsch, Englisch, Stufe und Häufigkeit, dazu 60 Beispielsätze |
| `lex.csv` | rund 107.000 weitere Wörter mit Pinyin und Deutsch, zum Nachschlagen beim Lesen |
| `parts.json` | Bausteine von 2.815 Zeichen |
| `lessons.ts` | 112 Grammatik-Lektionen in 12 Themen mit Rolle je Wort, Linien, Vergleich, Fehler und Übungen, davon 102 in grammar.json |
| `stories.ts` | 10 kurze Geschichten mit Übersetzung |

Kurze Sätze aus Lektionen und Geschichten dienen zusätzlich als Hörsätze.

### Persönliche Daten

Jedes Ereignis hat eine `id` (UUID), eine Zeit `t` und eine Art `k`. In Table Storage liegt es in der Tabelle `answers`, getrennt nach Nutzer und sortiert nach Eingangszeit.

| Art | Bedeutung | Felder |
| --- | --- | --- |
| `place`, `done` | Einstufung eines Zeichens, Einstufung beendet | Zeichen, Wert 0 bis 2 |
| `rev` | Karte beantwortet | Wort, Note 1 bis 4, Fehlerart, Antwortzeit |
| `typ` | Satz nach Gehör getippt | Satz, Eingabe, Zeit |
| `add` | Wort zum Lernen gespeichert | Wort, Familienwort ja oder nein, Pinyin, Bedeutung, Fundsatz, Link |
| `know` | „Kenne ich“ beim Lesen | Wort |
| `text`, `del` | Text gespeichert oder entfernt | Titel, Text, Übersetzung, Quelle (KI, eigen, Web), Link |
| `read` | Text gelesen | Text, Anteil bekannter Wörter, Wortzahl |
| `split` | Worttrennung berichtigt | falsch erkanntes Wort |
| `gram` | Grammatik geübt | Thema, richtig oder falsch, Zeit |
| `mark` | Wort pausiert oder fortgesetzt, Familienwort oder Worttrennung zurückgenommen | Wort, Merkmal ja oder nein |
| `say` | vom Deutschen aus auf Chinesisch gesagt | Wort, gewusst oder nicht, Zeit |
| `ear` | Töne gehört oder ähnliche Zeichen unterschieden | Art, gefragt, geantwortet, Zeit |
| `flag` | Fehler im Inhalt gemeldet | Stelle, Hinweis |
| `undo` | Antwort zurückgenommen | ID des Ereignisses |
| `set` | Einstellung geändert, auch Button-Farbe und Profilbild | geänderter Wert |

Bei Wörtern mit mehreren Lesungen, etwa 行 (xíng, háng), zeigt die App nur die häufigste.

### Abgleich zwischen Geräten

- App und Erweiterung schicken neue Ereignisse und holen fehlende. Doppelte IDs entfallen, Konflikte gibt es dadurch nicht.
- Danach wird der Stand aus der vereinten Liste neu berechnet.
- Bei Einstellungen gilt die neueste Änderung. Entfernte Texte werden nur ausgeblendet. Ersetzte Profilfotos löscht der Server wirklich.

## KI-Texte und Familienwörter

### So entsteht ein Text

1. Die App wählt drei neue Wörter und zwei Problemzeichen.
2. Der Server schickt sie mit der Liste bekannter Wörter an das KI-Modell.
3. Die App zerlegt den Text in Wörter und zählt die unbekannten.
4. Sind es mehr als drei, wird bis zu zweimal neu erzeugt. Danach wird der beste Versuch mit Hinweis angezeigt.
5. Der Text wird gespeichert und bleibt offline lesbar.

Pinyin lässt sich über allen Wörtern, nur über neuen oder gar nicht einblenden. Die Übersetzung erscheint beim Antippen.

### So kommen Familienwörter hinein

1. Gespräch mit Zustimmung aller Beteiligten aufnehmen, etwa 15 Minuten.
2. Ein Skript auf dem eigenen Computer wandelt die Aufnahme mit faster-whisper in Text um.
3. Die App lädt die Abschrift, zählt die Wörter und entfernt bekannte.
4. Du nimmst Vorschläge an oder verwirfst sie. Unsicher erkannte Wörter sind nicht vorausgewählt.
5. Die Aufnahme löschst du danach, auf Wunsch erledigt das Skript es selbst. Die App speichert keinen Ton.

Kopierte Chatnachrichten nehmen denselben Weg ab Schritt 3.

## Datenschutz, Lizenzen und Risiken

Das größte rechtliche Risiko sind Aufnahmen: Heimliches Mitschneiden privater Gespräche ist in Deutschland strafbar (§ 201 StGB). Alle Beteiligten müssen vorher zustimmen.

- **Aufnahmen** und Chats bleiben auf dem eigenen Gerät. Gespeichert werden nur ausgewählte Wörter mit je einem Satz.
- **An die KI** gehen Thema und Wortlisten, bei „Satz erklären“ auch der angetippte Satz. Ganze Gespräche oder Chats gehen nie dorthin.
- **Der API-Schlüssel** liegt nur auf dem Server, nie in App oder Erweiterung.
- **Die Erweiterung** wird erst auf Klick aktiv und sendet nur gespeicherte Wörter mit Satz und Link.

| Risiko | Gegenmaßnahme |
| --- | --- |
| Browser löscht lokale Daten | Abgleich mit dem Server und Export als Datei |
| Wörter falsch getrennt | Trennung von Hand ändern, Korrektur merken |
| KI schreibt unnatürlich | Text löschen und neu schreiben lassen, Stichproben durch Muttersprachler |
| Dialekt oder Durcheinanderreden | nur sichere Wörter vorschlagen, Rest markieren |
| Mehr Zeit mit Bauen als mit Lernen | neue Wünsche erst nach einer Woche Nutzung umsetzen |

Für den privaten Gebrauch sind die genannten Bausteine unkritisch. Vor einer Veröffentlichung sind die Lizenzen zu prüfen, vor allem von Wörterbüchern, Häufigkeitslisten und Code aus der Erweiterung Zhongwen.

## Fahrplan

Alle vier Teile sind gebaut und mit Testdaten geprüft, aber noch nicht auf Azure in Betrieb. Führe sie nacheinander ein. Jeder Teil endet mit einer klaren Prüfung.

1. **Lernen:** Einstufungstest, Karten, Tippen nach Gehör, Problemzeichen, HSK-Stand, Export und Abgleich über Azure. Lernen geht auch ohne Netz.
   - Fertig, wenn sieben Tage hintereinander damit gelernt wurde.
2. **Lesen:** Leser, KI-Texte und Grammatik.
   - Fertig, wenn ein Text am Handy gespeichert und am Computer weitergelesen werden kann.
3. **Im Web:** Browser-Erweiterung mit demselben Wortstand.
   - Fertig, wenn ein auf einer Website gespeichertes Wort am nächsten Tag als Karte erscheint.
4. **Familie:** Skript für Aufnahmen und Import.
   - Fertig, wenn aus 15 Minuten Gespräch in fünf Minuten eine geprüfte Wortliste wird.

## Offene Entscheidungen

- [ ] In welcher Azure-Region liegen die Daten? Vorschlag: Westeuropa.
- [ ] Wer prüft die 112 Grammatik-Lektionen und die Geschichten? Vorschlag: deine Frau, ein Thema nach dem anderen.
- [ ] KI-Texte auf Azure einschalten? Das braucht einen eigenen API-Schlüssel, der nach Verbrauch abgerechnet wird.
