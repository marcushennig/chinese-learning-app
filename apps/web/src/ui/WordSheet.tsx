// Wortkarte am unteren Rand, gemeinsam für Leser und Comics
import type { ReactNode } from 'react'
import { joinPy } from '../logic/core'
import { log, useApp } from '../services/store'
import { look, status, type Lex } from '../logic/text'
import { D, I, Say } from './ui'

export function WordSheet({
  z,
  lex,
  de,
  s,
  u,
  close,
  children,
}: {
  z: string
  lex: Lex | null
  /** Bedeutung an dieser Stelle. Sie gilt nur für die Anzeige, gespeichert wird die aus dem Wörterbuch. */
  de?: string
  s: string // Fundstelle
  u?: string
  close: () => void
  children?: ReactNode
}) {
  const a = useApp(),
    info = look(z, a.d, lex),
    st = status(a.st, z),
    own = info.lv === 0 && !a.d.byZ.has(z) ? { py: info.py, de: info.de } : {}
  return (
    <section className="sheet" aria-live="polite">
      <div className="row">
        <span className="hz" lang="zh-CN" style={{ fontSize: 38, lineHeight: 1.2 }}>
          {z}
        </span>
        <span className="grow">
          <b style={{ fontWeight: 500, fontSize: 17 }}>{joinPy(info.py)}</b>
          <span className="sm mu" style={{ display: 'block' }}>
            {de || (a.set.en ? info.en : info.de) || 'Nicht im Wörterbuch'}
          </span>
        </span>
        <Say t={z} />
        <button className="ico" aria-label="Schließen" onClick={close}>
          <I d={D.close} s={20} />
        </button>
      </div>
      <div className="row">
        <button
          className="main grow"
          style={{ minHeight: 46 }}
          disabled={st === 'learn'}
          onClick={() =>
            void log([{ k: 'add', z, fam: false, s, ...(u ? { u: u.slice(0, 500) } : {}), ...own }])
          }
        >
          {st === 'learn' ? 'Wird gelernt' : st === 'known' ? 'Wieder üben' : 'Lernen'}
        </button>
        <button
          className="sec grow"
          disabled={st === 'known'}
          onClick={() => void log([{ k: 'know', z, ...own }])}
        >
          {st === 'known' ? 'Bekannt' : 'Kenne ich'}
        </button>
      </div>
      {children}
    </section>
  )
}
