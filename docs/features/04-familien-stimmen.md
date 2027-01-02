# 04 Familienstimmen für Comics

**Nutzen:** Deine Frau oder die Kinder sprechen die Rollen ein. Das klingt natürlicher als die Gerätestimme, und die Kinder machen mit.

**Umfang:** mittel

**Voraussetzung:** keine. Aufnehmen kann die App schon, nur noch nicht speichern.

**Datenschutz:** Die Aufnahmen bleiben auf dem Gerät. Sie dürfen nicht ins Git-Repository, auch nicht über den Ordner `public`.

## Prompt für Claude Code

```text
Ermögliche es, Sprechblasen in Comics selbst einzusprechen.

Lies zuerst README.md und in apps/web/src: views/Comic.tsx, ui/Recorder.tsx,
services/speech.ts, services/store.ts, services/account.ts, views/Backup.tsx,
logic/comics.ts.

AUFNEHMEN
- Auf der Serienseite gibt es je Folge "Einsprechen". Dort geht man Blase für Blase
  durch: Satz mit Pinyin sehen, aufnehmen, anhören, neu aufnehmen, weiter.
- ui/Recorder.tsx kann schon aufnehmen, behält die Aufnahme aber nur im
  Arbeitsspeicher. Ziehe den gemeinsamen Teil heraus. "Mich aufnehmen" muss sich
  danach genauso verhalten wie vorher und weiterhin nichts speichern.
- Höchstens 15 Sekunden je Blase. Mikrofon nach jeder Aufnahme freigeben.

ABSPIELEN
- Gibt es für eine Blase eine Aufnahme, spielt "Anhören" diese ab, sonst say().
- Einzelne Wörter klingen weiter wie bisher.
- Auf dem iPhone darf nur ein Audio-Element spielen, das schon angetippt wurde. Der
  vorhandene Player in services/speech.ts löst das schon, also dort andocken.

SPEICHERN UND DATENSCHUTZ
- Aufnahmen nur lokal in IndexedDB, in einer eigenen Tabelle mit neuer
  Datenbankversion, getrennt nach Konto wie der Lernstand. Vorhandene Daten müssen
  die Umstellung überstehen.
- Nicht abgleichen und keine neue Ereignisart.
- Nie ins Repository und nie in den Ordner public.
- Zeige die belegte Größe und biete Löschen je Folge und für alles an, mit
  Rückfrage. reset() löscht sie mit.
- Export und Import der Aufnahmen als eine Datei, getrennt von der Sicherung des
  Lernstands. So kommen sie auf ein anderes Gerät. Beim Import Format und Größe
  prüfen.
- Sage in der Oberfläche, dass die Aufnahmen auf dem Gerät bleiben und beim Löschen
  der App verloren gehen. Ergänze das in der README unter "Wo die Daten liegen".

TESTS
- Umstellung der Datenbank mit vorhandenen Ereignissen, Trennung der Konten.
- Auswahl zwischen Aufnahme und say(), Export und Import.
- Der Abgleich enthält keine Aufnahmen.
- e2e mit dem Mikrofon-Ersatz aus dem Test "eigene Aussprache aufnehmen".

VORGEHEN
Zeig mir zuerst einen kurzen Plan und warte auf mein Okay. Weicht der Code von
dieser Beschreibung ab, gilt der Code. Sag mir die Abweichung im Plan.
Arbeite auf dem Branch "familienstimmen" in kleinen Commits. Nicht pushen, nicht nach main
mergen: Ein Push auf main veröffentlicht die App. Halte dich an die Ordner aus
der README (logic ohne Oberfläche, Ansichten in views, Bausteine in ui), deutsche
Oberfläche, CSS-Variablen für Farben, keine neuen Abhängigkeiten.
Am Ende müssen in apps/web npm run format:check, npm test, npm run build und
npm run e2e durchlaufen. dist wie bisher neu bauen und mit einchecken.
Sag mir zum Schluss, was ich selbst prüfen soll.
```

## Danach selbst prüfen

- [ ] Auf dem iPhone in der installierten App aufnehmen und abspielen
- [ ] Export auf dem iPhone, Import auf dem Mac
