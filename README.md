# Hanzi, Version 2

Persönliche Web-App zum Auffrischen von Chinesisch: Zeichen erkennen, nach Gehör tippen, Texte lesen, Grammatik verstehen, Fortschritt messen.

## Vom Mac aus, mit Git (empfohlen)

Du brauchst ein Azure-Konto mit Abonnement, ein GitHub-Konto und [Homebrew](https://brew.sh).

1. Werkzeuge installieren und anmelden:

   ```bash
   brew install azure-cli node gh
   az login
   gh auth login -s workflow
   ```

   Hast du Git auf diesem Mac noch nie benutzt, einmal Name und Mail setzen: `git config --global user.name "Dein Name"` und `git config --global user.email deine@mail.de`.

2. ZIP entpacken, im Terminal in den Ordner wechseln und ein privates Repo anlegen:

   ```bash
   git init -b main && git add . && git commit -m "Hanzi, Version 2"
   gh repo create hanzi --private --source . --remote origin
   ```

3. Azure einrichten und GitHub das Hochladen erlauben:

   ```bash
   bash infra/deploy.sh deine@mail.de --build --github
   ```

   Das Skript verwendet standardmäßig die Ressourcengruppe `hanzi` in `westeurope`.
   Für eine vorhandene Einrichtung in Hongkong bei **jedem** Aufruf dieselbe Gruppe und Region angeben:

   ```bash
   RG=hanzi-asia REGION=eastasia bash infra/deploy.sh deine@mail.de --build --github
   ```

4. Zuerst den angezeigten **Einladungslink** öffnen und annehmen, dann:

   ```bash
   git push -u origin main
   ```

Ab jetzt testet, baut und lädt GitHub jede Änderung auf `main` selbst hoch. Den Verlauf siehst du im Repo unter „Actions“. Schlägt ein Test fehl, bleibt die alte Version online. Der Ablauf steht in `.github/workflows/deploy.yml`. Fehlt das GitHub-Secret `AZURE_STATIC_WEB_APPS_API_TOKEN`, bricht er vor dem Hochladen ab; Schritt 3 legt es an.

### Versionen

Jede Veröffentlichung bekommt eine eigene Nummer, etwa `2.0.17`: Die ersten beiden Zahlen stehen in `apps/web/package.json`, die letzte ist die Nummer des GitHub-Laufs. Weil auch Läufe für Pull Requests zählen, können Nummern fehlen. Nach dem Hochladen prüft GitHub, ob die neue Version wirklich online ist, und legt unter „Releases“ einen Eintrag mit den Änderungen an.

Die App zeigt ihre Version unter „Einstellungen → Über die App“ und bietet dort eine neuere an. Ein Bau auf dem eigenen Computer heißt `2.0.0-lokal`. Für einen größeren Schritt die Nummer erhöhen und mit einchecken:

```bash
cd apps/web && npm version minor --no-git-tag-version   # 2.0.0 -> 2.1.0
```

Schlüssel gehören nie ins Repo. Der API-Schlüssel liegt in Azure, der Upload-Schlüssel in den GitHub-Secrets. Auch Aufnahmen und Familienchats nicht einchecken. Danach weiter mit Schritt 5 im nächsten Abschnitt (iPhone).

## Ohne Mac: über das Azure-Portal

Du brauchst ein Azure-Konto und einen Computer mit Browser. Installieren musst du nichts.

1. [portal.azure.com](https://portal.azure.com) öffnen und oben rechts die **Cloud Shell** (Symbol `>_`) mit **Bash** starten.
2. Über „Dateien verwalten“ die Datei `hanzi-app.zip` hochladen.
3. Diese Befehle einfügen, mit der Mailadresse deines Microsoft-Kontos:

   ```bash
   unzip -oq hanzi-app.zip -d hanzi && cd hanzi
   bash infra/deploy.sh deine@mail.de
   ```

4. Am Ende stehen ein **Einladungslink** und die **Adresse der App**. Öffne zuerst den Einladungslink und nimm ihn mit deinem Microsoft-Konto an. Der Link wird nur nach erfolgreicher Veröffentlichung angezeigt.
5. Auf dem iPhone die Adresse in Safari öffnen, „Teilen“ und „Zum Home-Bildschirm“ wählen.
6. In der App auf das Zahnrad und dann auf „Anmelden und sichern“ tippen. Tu das in der App auf dem Home-Bildschirm, nicht in Safari: iOS trennt die Daten der beiden.

Richte im Portal unter „Kostenverwaltung“ ein Budget von 1 € mit Mail-Benachrichtigung ein. Die App läuft im Gratis-Tarif von Static Web Apps. Der Speicher kostet nach Verbrauch; die tatsächlichen Kosten hängen von Nutzung und Region ab.

**Alles wieder entfernen:** `az group delete -n hanzi` bzw. `az group delete -n hanzi-asia`. Das löscht auch den gespeicherten Lernstand.

## Anmeldung und mehrere Nutzer

Die App ist online nur für eingeladene Microsoft- oder GitHub-Konten zugänglich. Beides ist kostenlos; GitHub erlaubt Konten erst ab 13 Jahren und ist in China oft langsam. Beim ersten Mal braucht jede Person Internet und muss ihren Einladungslink annehmen, siehe [Jemanden einladen](#jemanden-einladen). Für einen Kontowechsel in der App unter „Einstellungen“ abmelden und mit dem anderen Konto wieder anmelden (bei GitHub vorher auch auf github.com abmelden). Jedes Konto ist ein eigener Nutzer: Wer von Microsoft zu GitHub wechselt, nimmt den Lernstand über eine Sicherungsdatei mit. Jede Person hat ihren eigenen Lernstand und Abgleich.

**Profilbild:** Unter „Einstellungen → Profilbild“ wählt jede Person ein Tier oder ein eigenes Foto, unabhängig vom Bild des Microsoft- oder GitHub-Kontos. Fotos werden auf dem Gerät zugeschnitten und verkleinert, ohne Aufnahmeort, und wie andere Einstellungen abgeglichen. Ein neues Bild oder „Bild entfernen“ löscht das alte Foto auf dem Server und beim nächsten Abgleich auf den anderen Geräten. Nur in Sicherungsdateien, die du vorher gespeichert hast, bleibt es enthalten.

**Rangliste:** Unter „Statistik“ kann jede Person freiwillig mitmachen. Nur Teilnehmer sehen einander, und zwar Name, Profilbild, Antworten und Lerntage der Woche, sichere Zeichen und HSK-Stand, nie die Mailadresse. „Nicht mehr mitmachen“ löscht den Eintrag auf dem Server. Wer 60 Tage nicht da war, wird nicht mehr angezeigt. Die Werte berechnet die App jeder Person selbst; der Server prüft nur ihre Form.

### Jemanden einladen

Du brauchst dafür diesen Projektordner und die Azure CLI (`brew install azure-cli`, dann einmal `az login`). Ohne beides geht es [über das Azure-Portal](#ohne-terminal-im-azure-portal).

**1. Konto klären.** Die Person braucht eines dieser kostenlosen Konten:

| Konto | Du brauchst von der Person | Gut zu wissen |
| --- | --- | --- |
| Microsoft | die E-Mail-Adresse des Kontos | Auch für Kinder: Eltern legen das Konto unter [account.microsoft.com/family](https://account.microsoft.com/family) an und müssen je nach Alter zustimmen. Eine vorhandene E-Mail-Adresse genügt. |
| GitHub | den Benutzernamen, nicht die E-Mail-Adresse | Erst ab 13 Jahren. In China oft langsam oder nicht erreichbar. |

**2. Einladungslink erstellen.** Im Projektordner, mit der Adresse oder dem Namen der Person:

```bash
RG=hanzi-asia bash infra/invite.sh kind@beispiel.de         # Microsoft-Konto
RG=hanzi-asia bash infra/invite.sh github BENUTZERNAME      # GitHub-Konto
```

`RG` ist die Ressourcengruppe aus der Einrichtung. Heißt sie `hanzi`, kannst du `RG=…` weglassen.

**3. Link verschicken.** Azure verschickt nichts selbst. Der Link gilt 7 Tage und nur für das angegebene Konto. Zum Beispiel so:

> Ich habe dich zu meiner Chinesisch-App eingeladen. Öffne zuerst diesen Link und melde dich mit deinem Konto … an: LINK
> Danach findest du die App hier: ADRESSE DER APP

**4. Annehmen.** Die Person öffnet den Link auf ihrem Gerät, meldet sich mit genau diesem Konto an und stimmt zu. Ist im Browser noch ein anderes Konto angemeldet, hilft ein privates Fenster.

**5. App einrichten.** Auf dem iPhone die Adresse der App in Safari öffnen, „Teilen“ und „Zum Home-Bildschirm“ wählen und sich in der App vom Home-Bildschirm noch einmal anmelden. Am Computer genügt der Browser. Danach beginnt die Person mit der Einstufung.

#### Ohne Terminal: im Azure-Portal

Im [Azure-Portal](https://portal.azure.com) die Static Web App öffnen, dann **Settings → Role Management → Invite**. Als Provider **Microsoft Entra ID** mit der E-Mail-Adresse oder **GitHub** mit dem Benutzernamen eintragen, als Rolle genau `learner`. Den erzeugten Link selbst verschicken, weiter mit Schritt 4.

#### Wenn es nicht klappt

| Problem | Lösung |
| --- | --- |
| „Dieses Konto ist nicht eingeladen“ | Die Anmeldeseite nennt das Konto, mit dem die Person angemeldet ist. Passt es nicht zur Einladung, das Konto wechseln oder genau dieses Konto einladen. |
| Es wird immer wieder das alte GitHub-Konto benutzt | Zusätzlich auf [github.com](https://github.com/logout) abmelden. |
| Der Link ist abgelaufen | Schritt 2 wiederholen. |
| „Keine Hanzi-App in der Gruppe gefunden“ | `az login` ausführen und `RG` prüfen. |

#### Was Eingeladene dürfen

- Alle nutzen dieselbe App, aber jede Person hat ihren eigenen Lernstand. Andere sehen nur, was jemand in der Rangliste freiwillig teilt.
- Sind [KI-Texte](#ki-texte-einschalten-freiwillig) eingeschaltet, dürfen alle Eingeladenen sie nutzen. Die Kosten trägst du.
- Der Gratis-Tarif erlaubt bis zu 25 Personen mit eingeladener Rolle.
- **Zugang entziehen:** im Portal unter **Role Management** die Rolle `learner` entfernen, nicht den Nutzereintrag löschen (Grund siehe unten).

### Offline, Abmelden und Löschen

Die App kann nach erfolgreicher Anmeldung und vollständigem Laden auch offline mit dem zuletzt angemeldeten Konto genutzt werden. Änderungen werden bei der nächsten Verbindung gesichert. Läuft die Anmeldung ab, kannst du weiterlernen; die Startseite bittet dich dann, dich neu anzumelden. Eine entzogene Berechtigung wird erst online erkannt. Abmelden braucht eine Verbindung, damit auch die Sitzung auf dem Server beendet wird. Lokale Daten bleiben nach dem Abmelden auf dem Gerät; die Kontentrennung ist kein Schutz gegen andere Personen mit Zugriff auf dasselbe Browserprofil oder Gerät.

Entziehst du die Rolle, bleibt der gespeicherte Lernstand bestehen. Lösche den Nutzereintrag nicht leichtfertig: Azure vergibt beim erneuten Einladen eine neue Nutzer-ID; der bisherige cloudgespeicherte Lernstand erscheint dann nicht automatisch. Für eine vollständige Löschung müssen zusätzlich die Daten im Speicher und auf den Geräten entfernt werden.

**Lernstand aus einer älteren Version:** Er bleibt auf dem Gerät getrennt und wird keinem Konto automatisch zugeordnet. Im passenden Konto unter „Einstellungen → Alter Lernstand → Alten Lernstand sichern“ eine Datei erstellen und sie anschließend über „Datei laden“ übernehmen. Nur eigene Daten importieren. Die alte Browser-Erweiterung hat in ihren Optionen ebenfalls „Alten Lernstand sichern“; diese Datei in der App laden und anschließend die Erweiterung abgleichen. Vorherige Sicherungen bleiben erhalten.

## KI-Texte einschalten (freiwillig)

Ohne Schlüssel funktioniert alles außer „KI-Text schreiben“, „Satz erklären“ und „Neue Beispiele von der KI“. Dafür brauchst du einen API-Schlüssel aus der [Claude Console](https://platform.claude.com). Er wird nach Verbrauch abgerechnet, getrennt von einem Claude-Abo. Setze dort eine Ausgabengrenze.

```bash
bash infra/deploy.sh deine@mail.de --ki
```

Ist `ANTHROPIC_API_KEY` in der Shell gesetzt, benutzt das Skript diesen Schlüssel, aber nur mit `--ki`. Der Schlüssel liegt nur in den Einstellungen der Web-App auf Azure, nie auf dem Handy. Alle eingeladenen Personen dürfen die KI nutzen, jede höchstens 40-mal am Tag (`AI_DAILY_LIMIT=60 bash infra/deploy.sh … --ki` ändert das, `AI_MODEL` in den Azure-Einstellungen wechselt das Modell). An die KI gehen das Thema, einzelne Sätze und Wortlisten, keine Chats.

## Chinesische Webseiten lesen

- Im Leser schaltet **Pinyin / Nur neue / Aus** die Aussprache für Text und Titel um. Beispielsätze zeigen Pinyin ebenfalls an. Bei unbekannten Zeichen in eigenen Texten steht `?`, wenn das Wörterbuch keine Aussprache kennt.
- Sehr lange Wörter mit nicht eindeutig zuordenbarem Pinyin lassen sich in Beispielsätzen seitlich scrollen, damit ihre Aussprache unverändert bleibt.
- **Am Handy:** Link in der App unter „Lesen“, „Text einfügen“ einsetzen. Seiten hinter einer Anmeldung gehen nicht, dort den Text kopieren.
- **Am Computer (Chrome oder Edge):** `chrome://extensions` öffnen, „Entwicklermodus“ einschalten, „Entpackte Erweiterung laden“ und den Ordner `apps/extension/dist` wählen. In den Optionen der Erweiterung die Adresse der App eintragen und dich im selben Browser in der App anmelden. Die Erweiterung braucht Internet und eine aktive Anmeldung; jeder Lernstand wird nach App-Adresse und Konto getrennt. Danach färbt ein Klick auf das Symbol die geöffnete Seite.

## Comics

Unter „Lesen“ gibt es Manga-Folgen mit antippbaren Sprechblasen. „DE“ zeigt den ganzen Satz. Die nächste Folge öffnet sich, wenn die vorige gelesen ist und danach 5 Karten wiederholt wurden.

**Neue Folge anlegen:**

1. Drehbuch mit 4 bis 6 Bildern schreiben, Vorbild: `docs/manga/drehbuch-beispiel.json`. `hsk` ist das Ziel-Level, `extra` nennt höchstens drei schwerere Wörter, `namen` die Eigennamen.
2. In `apps/web` prüfen und umschreiben, bis „In Ordnung“ dasteht:

   ```bash
   npm run comic:check -- ../../docs/manga/drehbuch-beispiel.json
   ```

   Das geht auch mit der ID einer Folge oder eines Chats. Zusammengesetzte Wörter wie 回家 stehen nicht in der HSK-Liste; erklären sie sich aus ihren Teilen, kommen sie in die Tabelle in `src/logic/stufe.ts`.

3. Von einem Muttersprachler gegenlesen lassen. Erst danach lohnen sich Bilder.
4. Bilder ohne Text als `webp` nach `apps/web/public/comics/<Folgen-ID>/` legen, 900 px breit.
5. In `apps/web/src/data/comics.json` bei der Serie die Folge ergänzen, am besten eine vorhandene kopieren, mit `hsk`, `extra` und `namen` aus dem Drehbuch. Die ID muss eindeutig sein und darf sich später nicht ändern, sonst gilt die Folge wieder als ungelesen.
6. Blasen setzen: `x`, `y`, `w`, `h` sind Prozent des Panels, `de` ist die Mitte des Knopfs in Prozent der Blase. `form` ist `rund`, `zacken` oder `handy`, `zipfel` zeigt zum Sprecher, `zeilen` ist der feste Umbruch. Vorbild für Maße und Aussehen: `docs/manga/vorlage.png`.
7. Hat ein Wort hier eine andere Bedeutung als im Wörterbuch, kommt sie unter `gloss`. Sie gilt nur in dieser Folge.
8. In `apps/web` `npm test` ausführen. Der Test meldet fehlende Bilder, Übersetzungen, Bedeutungen und zu schwere Wörter. Danach die Folge bei 360 und 560 px Breite ansehen.

Eine Folge mit leeren `panels` erscheint als „Kommt bald“.

**Mitmachen:** Zwei freiwillige Angaben machen aus einer Folge eine Geschichte zum Mitmachen. Vorbild ist die versteckte Folge `probe-1` in `comics.json`, die nur für die Tests da ist.

- `wahl` an einem Panel: zwei Antworten mit `zh`, `de` und `ziel`. Das Ziel ist die `id` eines Panels oder `ende`. Mit `weiter` springt ein Panel woandershin als zum nächsten.
- `luecke` an einer Blase: Der Leser tippt den Satz aus `zeilen` selbst. In der Liste stehen weitere richtige Sätze, sie darf leer sein.

Der Test prüft, dass jeder Weg endet und kein Panel übrig bleibt. Diese Antworten ändern den Lernstand nicht.

**Einsprechen:** Auf der Serienseite lässt sich jede Folge Blase für Blase einsprechen. „Anhören“ spielt dann die Aufnahme statt der Gerätestimme. Wo die Aufnahmen liegen, steht unter [Wo die Daten liegen](#wo-die-daten-liegen).

**Noch offen:** Die Dialoge sind nicht von einem Muttersprachler geprüft. Das muss vor dem Weitergeben passieren.

## Chat-Geschichten

Unter „Lesen“ gibt es Geschichten, die wie ein Handychat ablaufen, je eine für HSK 1, 2 und 3. Sie stehen in `apps/web/src/data/chats.json` und werden wie `comics.json` von Hand gepflegt: `ich` ist die Hauptfigur, `personen` nennt alle Namen mit Pinyin, `hinweis` erklärt freiwillig eine Wendung. `npm run comic:check -- <ID>` prüft das Level.

**Noch offen:** Auch diese Texte sind nicht von einem Muttersprachler geprüft.

## Probetest

Der Tab „Test“ misst Hören und Lesen im Stil der HSK-Prüfung, für HSK 1 bis 3. Es ist ein Übungstest, kein offizielles HSK-Ergebnis.

- **Kurztest:** 20 Aufgaben, etwa 5 Minuten. **Voller Umfang:** 40, 60 oder 70 Aufgaben mit Zeitangabe, ab HSK 2 auch Tippen. Die Zahlen stehen in `apps/web/src/data/tests.json` unter `umfang`.
- **Aufgaben:** Wörter und Sätze kommen automatisch aus dem Wörterbuch und den Beispielsätzen. Dazu kommen 75 eigene Aufgaben und 60 zum Tippen in `tests.json`. Aufgaben aus den letzten drei Tests kommen nicht wieder, solange der Vorrat reicht.
- **Auswertung:** Bei drei Antworten trifft man ein Drittel durch Raten. Das wird herausgerechnet: `p = (k/n − 1/3) / (2/3)`. Die Unsicherheit ist das Wilson-Intervall für 1σ. Bei einem Kurztest sind das rund ±15 Prozentpunkte, erst mehrere Tests zeigen einen Trend.
- **Erwartung der App:** die mittlere Wahrscheinlichkeit, mit der du die geprüften Wörter laut Karten kennst. Der HSK-Stand in der Statistik ist etwas anderes: der bekannte Anteil der ganzen Wortliste.
- Ein Test ändert nichts an Karten, Lerntagen, Serie, Rangliste und Prognose. Abgebrochene Tests werden nicht gespeichert.
- Ohne chinesische Stimme auf dem Gerät gibt es nur den Leseteil.

Die Statistik hat am Computer einen eigenen Platz im Menü. Am Handy führen die HSK-Karte auf „Heute“ und der Tab „Test“ dorthin.

**Noch offen:** Die eigenen Aufgaben sind nicht von einem Muttersprachler geprüft.

## Weitermachen auf einem anderen Gerät

Die App startet dort, wo du aufgehört hast, auch mitten in einer Karte und auch auf einem anderen Gerät mit demselben Konto.

- Gesendet wird etwa 2 Sekunden nach einer Änderung und sofort beim Verlassen der App. Beides braucht Netz.
- Wirst du gerade auf einem Gerät aktiv, während es auf dem anderen weiterging, springt nichts um. Die App fragt: „Dort weitermachen“ oder „Hier bleiben“.
- Ist eine Übung älter als 24 Stunden, startet die App auf „Heute“ und bietet sie dort zum Fortsetzen an.
- Antworten hängen nie daran: Sie werden getrennt gespeichert und zählen genau einmal, auch wenn die Stelle verloren geht.
- Unter „Einstellungen → Geräte und Daten“ lässt sich das abschalten. Dann merkt sich jedes Gerät nur seine eigene Stelle, und die auf dem Server wird gelöscht.

Neue Übungen schließen sich mit den Hooks aus `services/spot.ts` an (`useKept`, `useFixed`, `useClock`).

## Datenverbrauch

Was auf dem Gerät liegt, wird nicht noch einmal geladen:

- Beim Abgleich kommen nur Antworten von anderen Geräten zurück. 60 Antworten kosten weniger als 10 KB, ein Abgleich ohne Neues weniger als 1 KB. Beides prüft ein Test in `apps/api`.
- Fotos der Rangliste werden nur übertragen, wenn sie neu sind.
- Comics lädt die App nach dem Start im Hintergrund, ein Bild nach dem anderen. Die Serienseite zeigt, ob alle Folgen offline da sind.
- Wörterbuch, Grammatik, Zeichenerklärungen und Programmbibliotheken liegen in eigenen Dateien. Ein Update lädt nur, was sich geändert hat.
- **Daten sparen** unter „Einstellungen → Geräte und Daten“: Beim Üben wird nur alle 2 Minuten abgeglichen, Comics laden erst beim Öffnen. Beim Verlassen der App wird trotzdem sofort gesichert.

## Korrigieren und bedienen

- **Vertippt?** Der Pfeil oben in der Lerneinheit nimmt die letzte Kartenantwort zurück.
- **Karte pausieren:** nach dem Aufdecken oder in der Wortansicht. Unter „Einstellungen → Deine Korrekturen“ setzt du pausierte Wörter fort und machst „Falsch getrennt“ rückgängig.
- **Extra üben:** Auf der Startseite gibt es Töne hören, Auf Chinesisch sagen und Ähnliche Zeichen. Die beiden letzten kommen auch in der Lerneinheit vor.
- **Schreiben:** Auf der Seite eines Zeichens zeigt „Vormachen“ die Strichfolge, „Selbst schreiben“ prüft deine Striche.
- **Aufnehmen:** „Mich aufnehmen“ dient nur dem Vergleich mit dem Vorbild. Die Aufnahme bleibt im Arbeitsspeicher und wird nie verschickt.
- **Themen:** Unter „Wörter“ gibt es Wortfelder wie „Beim Arzt“. „Alle neuen lernen“ merkt sie vor; sie verteilen sich über die nächsten Lerneinheiten.
- **Erinnerung:** Unter „Einstellungen → Lernen“ entsteht ein täglicher Kalendereintrag.
- **Fehler im Inhalt:** „Fehler melden“ sammelt sie unter „Einstellungen → Gemeldete Fehler“, zum Weitergeben als Datei.
- **Wort suchen:** Die Lupe gibt es in jeder Ansicht, auch mitten in der Lerneinheit; am Computer auch mit `/` oder `Strg`/`Cmd`+`K`. Gesucht wird nach Zeichen, Pinyin oder Deutsch, auch außerhalb des HSK-Wortschatzes. „Lernen“ nimmt das Wort auf.
- **Am Computer:** Enter deckt auf, `1` bis `4` bewertet, danach wählt `1` bis `3` die Fehlerart.
- **Einstufung:** Jede Seite wird sofort gespeichert. Beim Wiederholen ändern sich nur Zeichen, die du neu bewertest. Echte Antworten zählen mehr als „kenne ich“.

## Familienwörter

Chat in der App unter „Lesen“, „Familienwörter“ einfügen. Aufnahmen wandelst du auf dem eigenen Computer um, die Tonspur verlässt ihn nicht:

```bash
pip install faster-whisper
python3 tools/import/transcribe.py gespraech.m4a
```

Beim ersten Aufruf wird das Sprachmodell geladen (mehrere GB). Die entstandene `.json`-Datei lädst du in der App über „Datei“. Bitte nur Gespräche aufnehmen, denen alle zugestimmt haben.

## Wo die Daten liegen

- Auf dem Gerät in der Browser-Datenbank. Die App lernt ohne Netz weiter.
- In deinem Azure-Speicher (Table Storage, Tabelle `answers`), sobald du angemeldet bist. Nach einer Neuinstallation kommt alles nach dem Anmelden zurück.
- Ebenfalls dort, je Person eine Zeile: die Stelle zum Weitermachen mit Ansicht, Kartenstapel und halb getipptem Text. Sie wird überschrieben, nicht gesammelt. Eingefügte Texte und Familienchats, die du noch nicht gespeichert hast, gehören nicht dazu.
- **Eingesprochene Comics nur auf dem Gerät.** Sie werden nie abgeglichen und gehen verloren, wenn du die App oder die Browserdaten löschst. Unter „Einstellungen → Eingesprochene Comics“ kannst du sie als Datei sichern und auf einem anderen Gerät laden. Die Datei nicht ins Repo legen.
- Zusätzlich als Datei über Einstellungen, „Datei sichern“.

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `apps/web` | die App, Aufbau siehe unten |
| `apps/api` | Azure Functions: Abgleich, KI-Texte, Webseiten laden |
| `apps/extension` | Browser-Erweiterung, nutzt dieselbe Lernlogik (`npm ci && npm run build`) |
| `tools/import` | baut die Wörterbücher, wandelt Aufnahmen in Text um |
| `tools/comics` | prüft Comics, Chats und Drehbücher auf ihr HSK-Level |
| `infra` | Einrichtung auf Azure |
| `docs` | Konzept und Vorlagen für die Comics |
| `.github/workflows` | testet und veröffentlicht jede Änderung auf `main` |

In `apps/web/src` liegt der Code nach Aufgabe geordnet, Tests stehen neben der Datei, die sie prüfen:

| Ordner | Inhalt |
| --- | --- |
| `app` | Rahmen der App: Menü, Navigation, Version |
| `views` | eine Datei je Ansicht, z. B. `Learn.tsx` oder `Read.tsx` |
| `ui` | Bausteine, die mehrere Ansichten benutzen |
| `logic` | Regeln ohne Oberfläche; `core.ts` ist die Lernlogik, `text.ts` die Worttrennung |
| `services` | Speicher und Abgleich, Anmeldung, Sprachausgabe, KI |
| `content` | Lektionen, Geschichten, Wortfelder |
| `data` | von `tools` erzeugte Daten, nicht von Hand ändern; Ausnahmen: `comics.json`, `chats.json` und `tests.json` |

Außer in Tests greift `logic` nie auf `views`, `ui` oder `services` zu. Deshalb kann die Browser-Erweiterung es direkt benutzen.

Es wird nur gespeichert, was du geantwortet hast. Karten, Fehlerwerte und HSK-Stand werden daraus immer neu berechnet. Änderungen am Algorithmus gelten deshalb auch rückwirkend.

## Entwickeln

### Lokal mit Docker Compose

Mit installiertem und gestartetem Docker Desktop im Projektordner:

```bash
docker compose up --build -d
```

Die App ist unter <http://127.0.0.1:4173> ohne Anmeldung erreichbar. Nach Änderungen
den Befehl erneut ausführen; mit `docker compose down` wird sie beendet. Der Port
ist nur auf diesem Computer erreichbar. Diese Vorschau ist nicht für die
Veröffentlichung gedacht und ändert den Anmeldungsschutz auf Azure nicht.

Die Vorschau speichert den Lernstand ausschließlich im Browser, getrennt vom
Azure-Konto; Container-Neustarts löschen ihn nicht. Es gibt keinen
Cloud-Abgleich und keine Azure-API: KI-Funktionen und das Laden von Webseiten
per Link sind hier nicht verfügbar. Texte können eingefügt und der Lernstand
über „Datei sichern“ exportiert werden.

### Ohne Docker

```bash
cd apps/web && npm ci && npm run dev      # Oberfläche
npm run build -- --mode demo              # Vorschau ohne Server
npm test                                  # Lernlogik, Worttrennung, Grammatik, Speichern und Abgleich
npm run build && npm run e2e              # Abläufe im Browser, benutzt das installierte Chrome
npm run format                            # Code einheitlich formatieren
cd ../api && npm ci && npm test           # Abgleich
```

Mit laufendem Speicher-Emulator [Azurite](https://learn.microsoft.com/azure/storage/common/storage-use-azurite) und dessen Verbindungszeichenfolge in `TEST_STORAGE` prüfen dieselben Tests den echten Speicherzugriff.

Die Form der Ereignisse steht in `apps/api/src/events.js` und gilt für App, Erweiterung und Server.

Neue Fassung veröffentlichen: `bash infra/deploy.sh deine@mail.de --build` (bei anderer Gruppe und Region `RG` und `REGION` wie oben angeben). App, API und Browser-Erweiterung nach diesem Update zusammen aktualisieren: ältere Clients können wegen des Kontenschutzes nicht mehr abgleichen.

Aufnahmen und Strichfolgen neu laden (dauert je nach Verbindung etwa 20 Minuten, lässt sich fortsetzen):

```bash
python3 -I tools/media/fetch.py /tmp/hanzi-media && python3 tools/media/build.py /tmp/hanzi-media
```

Wörterbuch neu bauen (braucht `pip install pypinyin` und beide Quellen als Git-Klon):
`python3 tools/import/build_dict.py <complete-hsk-vocabulary> <HanDeDict> apps/web/src/data/dict.json`
`python3 tools/import/build_lex.py <HanDeDict> apps/web`

Zeichenerklärungen ändern: `tools/chars/hsk1.txt` bis `hsk4.txt`, `hsk5-9.txt` und die Namen in `bausteine.txt` bearbeiten, dann `python3 tools/chars/build.py <makemeahanzi> apps/web`. Bis HSK 4 sind die Texte einzeln geschrieben, wo „Bedeutung und Klang“ nicht reicht. Ab HSK 5 entstehen sie fast immer automatisch.

Beispielsätze neu bauen: Exporte von [Tatoeba](https://tatoeba.org/de/downloads) laden (Liste in `tools/examples/pairs.py`), dann `python3 tools/examples/pairs.py <Exporte> pairs.tsv` und in `apps/web` `node ../../tools/examples/build.mjs <pairs.tsv>`. Eigene Sätze stehen in `tools/examples/eigene.txt` und gehen vor.

Grammatik ändern: Texte in `tools/grammar/1.txt` bis `4.txt` bearbeiten, dann `python3 tools/grammar/build.py apps/web`.

## Quellen

HSK-Liste: [complete-hsk-vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary) (MIT). Englisch: CC-CEDICT (CC BY-SA). Deutsch: [HanDeDict](https://github.com/gugray/HanDeDict) (CC BY-SA), bereinigt und teilweise korrigiert. Zeichenbausteine: [Make Me a Hanzi](https://github.com/skishore/makemeahanzi) (LGPL). Strichfolgen: Make Me a Hanzi und Arphic über [hanzi-writer-data](https://github.com/chanind/hanzi-writer-data) (Arphic Public License). Aufnahmen: [Audio-CMN](https://github.com/hugolpz/audio-cmn/) (CC BY-SA 4.0, 2015), Chen Wang, Yue Tan, Nicolas Vion, Hugo Pierre Lopez. Beispielsätze: [Tatoeba](https://tatoeba.org) (CC BY 2.0 FR), in vereinfachte Zeichen umgewandelt, Satznummern in `apps/web/public/examples.csv`. Zeichenerklärungen, eigene Beispielsätze, Geschichten und Grammatik sind KI-erstellt und noch nicht von Muttersprachlern geprüft.
