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

Die App ist online nur für eingeladene Microsoft-Konten zugänglich. Beim ersten Mal braucht jede Person Internet und muss ihren Einladungslink annehmen. Danach in der App unter „Einstellungen“ abmelden; für einen Kontowechsel mit dem anderen Microsoft-Konto wieder anmelden. Jede Person hat ihren eigenen Lernstand und Abgleich.

**Profilbild:** Unter „Einstellungen → Profilbild“ wählt jede Person ein Tier oder ein eigenes Foto, unabhängig vom Bild des Microsoft-Kontos. Fotos werden auf dem Gerät zugeschnitten und verkleinert, ohne Aufnahmeort, und wie andere Einstellungen abgeglichen. Ein neues Bild oder „Bild entfernen“ löscht das alte Foto auf dem Server und beim nächsten Abgleich auf den anderen Geräten. Nur in Sicherungsdateien, die du vorher gespeichert hast, bleibt es enthalten.

**Rangliste:** Unter „Statistik“ kann jede Person freiwillig mitmachen. Nur Teilnehmer sehen einander, und zwar Name, Profilbild, Antworten und Lerntage der Woche, sichere Zeichen und HSK-Stand, nie die Mailadresse. „Nicht mehr mitmachen“ löscht den Eintrag auf dem Server. Wer 60 Tage nicht da war, wird nicht mehr angezeigt. Die Werte berechnet die App jeder Person selbst; der Server prüft nur ihre Form.

Weitere Personen lädst du im [Azure-Portal](https://portal.azure.com) bei der Static Web App unter **Settings → Role Management → Invite** ein: Provider **Microsoft Entra ID**, die E-Mail-Adresse des Microsoft-Kontos und Rolle `learner` eintragen. Den erzeugten Link selbst an die Person schicken. Hier lassen sich Rollen auch entziehen. Das Skript erstellt nur die erste Einladung; der Gratis-Tarif erlaubt bis zu 25 Nutzer mit eingeladenen Rollen.

Die App kann nach erfolgreicher Anmeldung und vollständigem Laden auch offline mit dem zuletzt angemeldeten Konto genutzt werden. Änderungen werden bei der nächsten Verbindung gesichert. Läuft die Anmeldung ab, kannst du weiterlernen; die Startseite bittet dich dann, dich neu anzumelden. Eine entzogene Berechtigung wird erst online erkannt. Abmelden braucht eine Verbindung, damit auch die Microsoft-Sitzung beendet wird. Lokale Daten bleiben nach dem Abmelden auf dem Gerät; die Kontentrennung ist kein Schutz gegen andere Personen mit Zugriff auf dasselbe Browserprofil oder Gerät.

Entziehst du die Rolle, bleibt der gespeicherte Lernstand bestehen. Lösche den Nutzereintrag nicht leichtfertig: Azure vergibt beim erneuten Einladen eine neue Nutzer-ID; der bisherige cloudgespeicherte Lernstand erscheint dann nicht automatisch. Für eine vollständige Löschung müssen zusätzlich die Daten im Speicher und auf den Geräten entfernt werden.

**Lernstand aus einer älteren Version:** Er bleibt auf dem Gerät getrennt und wird keinem Konto automatisch zugeordnet. Im passenden Konto unter „Einstellungen → Alter Lernstand → Alten Lernstand sichern“ eine Datei erstellen und sie anschließend über „Datei laden“ übernehmen. Nur eigene Daten importieren. Die alte Browser-Erweiterung hat in ihren Optionen ebenfalls „Alten Lernstand sichern“; diese Datei in der App laden und anschließend die Erweiterung abgleichen. Vorherige Sicherungen bleiben erhalten.

## KI-Texte einschalten (freiwillig)

Ohne Schlüssel funktioniert alles außer „KI-Text schreiben“, „Satz erklären“ und „Neue Beispiele von der KI“. Dafür brauchst du einen API-Schlüssel aus der [Claude Console](https://platform.claude.com). Er wird nach Verbrauch abgerechnet, getrennt von einem Claude-Abo. Setze dort eine Ausgabengrenze.

```bash
bash infra/deploy.sh deine@mail.de --ki
```

Ist `ANTHROPIC_API_KEY` in der Shell gesetzt, benutzt das Skript diesen Schlüssel, aber nur mit `--ki`. Der Schlüssel liegt nur in den Einstellungen der Web-App auf Azure, nie auf dem Handy. Nur dein eingeladenes Konto darf die KI nutzen, höchstens 40-mal am Tag (`AI_DAILY_LIMIT=60 bash infra/deploy.sh … --ki` ändert das, `AI_MODEL` in den Azure-Einstellungen wechselt das Modell). An die KI gehen das Thema, einzelne Sätze und Wortlisten, keine Chats.

## Chinesische Webseiten lesen

- Im Leser schaltet **Pinyin / Nur neue / Aus** die Aussprache für Text und Titel um. Beispielsätze zeigen Pinyin ebenfalls an. Bei unbekannten Zeichen in eigenen Texten steht `?`, wenn das Wörterbuch keine Aussprache kennt.
- Sehr lange Wörter mit nicht eindeutig zuordenbarem Pinyin lassen sich in Beispielsätzen seitlich scrollen, damit ihre Aussprache unverändert bleibt.
- **Am Handy:** Link in der App unter „Lesen“, „Text einfügen“ einsetzen. Seiten hinter einer Anmeldung gehen nicht, dort den Text kopieren.
- **Am Computer (Chrome oder Edge):** `chrome://extensions` öffnen, „Entwicklermodus“ einschalten, „Entpackte Erweiterung laden“ und den Ordner `apps/extension/dist` wählen. In den Optionen der Erweiterung die Adresse der App eintragen und dich im selben Browser in der App anmelden. Die Erweiterung braucht Internet und eine aktive Anmeldung; jeder Lernstand wird nach App-Adresse und Konto getrennt. Danach färbt ein Klick auf das Symbol die geöffnete Seite.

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
- Zusätzlich als Datei über Einstellungen, „Datei sichern“.

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `apps/web` | Oberfläche; `src/core.ts` enthält die gesamte Lernlogik |
| `apps/api` | Azure Functions: Abgleich, KI-Texte, Webseiten laden |
| `apps/extension` | Browser-Erweiterung, nutzt dieselbe Lernlogik (`npm ci && npm run build`) |
| `tools/import` | baut die Wörterbücher, wandelt Aufnahmen in Text um |
| `infra` | Einrichtung auf Azure |
| `.github/workflows` | testet und veröffentlicht jede Änderung auf `main` |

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
