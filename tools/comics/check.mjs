// Prüft eine Comic-Folge, einen Chat oder ein Drehbuch auf das HSK-Level.
// Aufruf in apps/web: npm run comic:check -- <ID oder Drehbuch.json>
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const was = process.argv[2]
if (!was) {
  console.error('Aufruf: npm run comic:check -- <Folgen-ID oder Drehbuch.json>')
  process.exit(1)
}
const { createServer } = await import(
  pathToFileURL(createRequire(process.cwd() + '/package.json').resolve('vite')).href
)
const vite = await createServer({
  server: { middlewareMode: true, ws: false },
  appType: 'custom',
  logLevel: 'error',
})
let schluss = 1
try {
  const { makeDict } = await vite.ssrLoadModule('/src/logic/core.ts'),
    { parseLex } = await vite.ssrLoadModule('/src/logic/text.ts'),
    { finde, saetze, trenne } = await vite.ssrLoadModule('/src/logic/comics.ts'),
    { pruefeWege } = await vite.ssrLoadModule('/src/logic/wege.ts'),
    { chat } = await vite.ssrLoadModule('/src/logic/chats.ts'),
    { pruefe } = await vite.ssrLoadModule('/src/logic/stufe.ts'),
    d = makeDict(JSON.parse(readFileSync('src/data/dict.json', 'utf8'))),
    lex = parseLex(readFileSync('public/lex.csv', 'utf8'))

  let f = finde(was)?.folge,
    texte = f && saetze(f)
  if (!f && (f = chat(was))) texte = f.nachrichten.map((n) => n.zh)
  if (!f && existsSync(was)) {
    f = JSON.parse(readFileSync(was, 'utf8'))
    texte = (f.bilder ?? []).flatMap((b) => b.saetze.map((s) => s.zh))
  }
  if (!f) console.error(`„${was}“ ist weder eine Folge noch ein Chat noch eine Datei.`)
  else if (!texte.length) console.error(`„${f.titel}“ hat noch keine Sätze.`)
  else {
    const r = pruefe(
        texte.map((t) => trenne(t, { gloss: f.gloss ?? {} }, d, lex)),
        d,
        f,
      ),
      fehler = [...r.fehler, ...(f.panels ? pruefeWege(f) : [])],
      art = { ok: '', extra: 'erlaubt (extra)', schwer: 'ZU SCHWER', ohne: 'OHNE STUFE' }
    console.log(`${f.titel} (${f.titelDe ?? 'ohne deutschen Titel'}), Ziel HSK ${f.hsk}\n`)
    for (const w of r.woerter.sort((a, b) => (a.lv || 99) - (b.lv || 99)))
      console.log(
        `  ${(w.lv ? `HSK ${w.lv}` : '–').padEnd(6)} ${w.z}${w.n > 1 ? ` ×${w.n}` : ''}  ${art[w.art]}`,
      )
    console.log(`\n${r.verschieden} verschiedene Wörter, ${Math.round(r.anteil * 100)} % bis HSK ${f.hsk}`)
    for (const x of fehler) console.error(`Fehler: ${x}`)
    if (!fehler.length) console.log('In Ordnung.')
    schluss = fehler.length ? 1 : 0
  }
} finally {
  await vite.close()
}
process.exit(schluss)
