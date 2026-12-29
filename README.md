# Hanzi, Version 2
d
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

4. Zuerst den angezeigten **Einladungslink** öffnen und annehmen, dann:

   ```bash
   git push -u origin main
   ```

Ab jetzt testet, baut und lädt GitHub jede Änderung auf `main` selbst hoch. Den Verlauf siehst du im Repo unter „Actions“. Schlägt ein Test fehl, bleibt die alte Version online.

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

4. Am Ende stehen ein **Einladungslink** und die **Adresse der App**. Öffne zuerst den Einladungslink und nimm ihn an.
5. Auf dem iPhone die Adresse in Safari öffnen, „Teilen“ und „Zum Home-Bildschirm“ wählen.
6. In der App auf das Zahnrad und dann auf „Anmelden und sichern“ tippen. Tu das in der App auf dem Home-Bildschirm, nicht in Safari: iOS trennt die Daten der beiden.

Richte im Portal unter „Kostenverwaltung“ ein Budget von 1 € mit Mail-Benachrichtigung ein. Die App läuft im Gratis-Tarif von Static Web Apps. Der Speicher kostet nach Verbrauch, für eine Person unter 1 Cent im Monat.

**Alles wieder entfernen:** `az group delete -n hanzi`. Das löscht auch den gespeicherten Lernstand.

## KI-Texte einschalten (freiwillig)

Ohne Schlüssel funktioniert alles außer „KI-Text schreiben“, „Satz erklären“ und „Neue Beispiele von der KI“. Dafür brauchst du einen API-Schlüssel aus der [Claude Console](https://platform.claude.com). Er wird nach Verbrauch abgerechnet, getrennt von einem Claude-Abo. Setze dort eine Ausgabengrenze.

```bash
bash infra/deploy.sh deine@mail.de --ki
```

Der Schlüssel liegt nur in den Einstellungen der Web-App auf Azure, nie auf dem Handy. Nur dein eingeladenes Konto darf die KI nutzen, höchstens 40-mal am Tag (`AI_DAILY_LIMIT=60 bash infra/deploy.sh … --ki` ändert das, `AI_MODEL` in den Azure-Einstellungen wechselt das Modell). An die KI gehen das Thema, einzelne Sätze und Wortlisten, keine Chats.

## Chinesische Webseiten lesen

- **Am Handy:** Link in der App unter „Lesen“, „Text einfügen“ einsetzen. Seiten hinter einer Anmeldung gehen nicht, dort den Text kopieren.
- **Am Computer (Chrome oder Edge):** `chrome://extensions` öffnen, „Entwicklermodus“ einschalten, „Entpackte Erweiterung laden“ und den Ordner `apps/extension/dist` wählen. In den Optionen der Erweiterung die Adresse der App eintragen und dich im selben Browser in der App anmelden. Danach färbt ein Klick auf das Symbol die geöffnete Seite.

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

Es wird nur gespeichert, was du geantwortet hast. Karten, Fehlerwerte und HSK-Stand werden daraus immer neu berechnet. Änderungen am Algorithmus gelten deshalb auch rückwirkend.

## Entwickeln

```bash
cd apps/web && npm ci && npm run dev      # Oberfläche
npm run build -- --mode demo              # Vorschau ohne Server
npm test                                  # Lernlogik, Worttrennung, Grammatik
cd ../api && npm ci && npm test           # Abgleich
```

Mit laufendem Speicher-Emulator [Azurite](https://learn.microsoft.com/azure/storage/common/storage-use-azurite) und dessen Verbindungszeichenfolge in `TEST_STORAGE` prüfen dieselben Tests den echten Speicherzugriff.

Neue Fassung veröffentlichen: `bash infra/deploy.sh deine@mail.de --build`

Wörterbuch neu bauen (braucht `pip install pypinyin` und beide Quellen als Git-Klon):
`python3 tools/import/build_dict.py <complete-hsk-vocabulary> <HanDeDict> apps/web/src/data/dict.json`
`python3 tools/import/build_lex.py <HanDeDict> <makemeahanzi> apps/web`

Grammatik ändern: Texte in `tools/grammar/1.txt` bis `4.txt` bearbeiten, dann `python3 tools/grammar/build.py apps/web`.

## Quellen

HSK-Liste: [complete-hsk-vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary) (MIT). Englisch: CC-CEDICT (CC BY-SA). Deutsch: [HanDeDict](https://github.com/gugray/HanDeDict) (CC BY-SA), bereinigt und teilweise korrigiert. Zeichenbausteine: [Make Me a Hanzi](https://github.com/skishore/makemeahanzi) (LGPL). Beispielsätze, Geschichten und Grammatik sind KI-erstellt und noch nicht von Muttersprachlern geprüft.
