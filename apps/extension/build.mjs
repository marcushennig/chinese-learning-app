import { build } from 'esbuild'
import { cp, mkdir, rm } from 'node:fs/promises'
await rm('dist', { recursive: true, force: true })
await mkdir('dist')
await build({
  entryPoints: ['src/background.ts', 'src/content.ts', 'src/options.ts'],
  outdir: 'dist',
  bundle: true,
  minify: true,
  target: 'chrome120',
  nodePaths: ['../web/node_modules'],
})
await cp('static', 'dist', { recursive: true })
await cp('../web/src/data/dict.json', 'dist/dict.json')
await cp('../web/public/lex.csv', 'dist/lex.csv')
await cp('../web/public/icon-192.png', 'dist/icon.png')
