// Wortsuche über jeder Ansicht. Was darunter läuft, etwa eine Lerneinheit, bleibt unverändert stehen.
import { useDeferredValue, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { joinPy, type Word } from '../logic/core'
import { useLex } from './Read'
import { RootLine } from '../ui/Roots'
import { search } from '../logic/search'
import { log, useApp } from '../services/store'
import { look, status } from '../logic/text'
import { D, I, mean, Say } from '../ui/ui'

const ST = { known: 'sitzt', learn: 'lerne ich', new: '' }
export function useSearch(q: string) {
  const a = useApp(),
    { lex, err } = useLex(),
    s = useDeferredValue(q)
  const hits = useMemo(() => search(s, a.d, lex), [s, a.d, a.d.words.length, lex])
  // Solange das große Wörterbuch lädt oder gerechnet wird, ist „nichts gefunden“ noch keine Antwort.
  const note = !q.trim() || hits.length ? '' : (!lex && !err) || s !== q ? 'Suche …' : 'Nichts gefunden.'
  return { hits, note, err }
}

/** Zeile in Wortlisten */
export function WordRow({
  w,
  hsk = true,
  open,
  onClick,
}: {
  w: Word
  hsk?: boolean
  open?: boolean
  onClick: () => void
}) {
  const a = useApp(),
    st = status(a.st, w.z)
  return (
    <button className="item" aria-expanded={open} onClick={onClick}>
      <span className="hz" style={{ fontSize: 24, minWidth: 76 }}>
        {w.z}
      </span>
      <span className="grow" style={{ minWidth: 0 }}>
        {joinPy(w.py)}
        <span className={`sm mu${open ? '' : ' cut'}`} style={{ display: 'block' }}>
          {mean(w, a.set.en)}
        </span>
      </span>
      <span className="sm mu" style={{ textAlign: 'right' }}>
        {w.lv ? hsk && `HSK ${w.lv === 7 ? '7–9' : w.lv}` : a.d.byZ.has(w.z) && 'eigenes Wort'}
        {ST[st] && (
          <span
            className={st === 'known' ? 'okc' : 'learnc'}
            style={{ display: 'block', whiteSpace: 'nowrap' }}
          >
            {ST[st]}
          </span>
        )}
      </span>
    </button>
  )
}

/** Nimmt ein Wort ins Lernen auf, auch wenn es nicht zum HSK-Wortschatz gehört. */
export function LearnBtn({ w }: { w: Pick<Word, 'z' | 'py' | 'de'> }) {
  const a = useApp(),
    st = status(a.st, w.z),
    paused = a.st.paused.has(w.z),
    own = a.d.byZ.has(w.z) ? {} : { py: w.py, de: w.de }
  return (
    <button
      className="main grow"
      style={{ minHeight: 46 }}
      disabled={st === 'learn' && !paused}
      onClick={() => void log([{ k: 'add', z: w.z, fam: false, ...own }])}
    >
      {paused ? 'Fortsetzen' : st === 'learn' ? 'Wird gelernt' : st === 'known' ? 'Wieder üben' : 'Lernen'}
    </button>
  )
}

export function Find({ close, more }: { close: () => void; more?: (z: string) => void }) {
  const a = useApp(),
    [q, setQ] = useState(''),
    [sel, setSel] = useState(''),
    { lex } = useLex(),
    { hits, note, err } = useSearch(q),
    box = useRef<HTMLDialogElement>(null),
    field = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => {
    const el = box.current!
    el.showModal()
    field.current?.focus()
    document.documentElement.style.overflow = 'hidden'
    return () => {
      document.documentElement.style.overflow = ''
      el.close() // gibt den Fokus an die Ansicht darunter zurück
    }
  }, [])
  const parts = (w: Word): ReactNode =>
    [...w.z].map((c, i) => {
      const x = look(c, a.d, lex)
      return (
        <div key={i} className="row" style={{ alignItems: 'baseline', gap: 10 }}>
          <span className="hz" style={{ fontSize: 20 }}>
            {c}
          </span>
          <span className="sm grow">
            {[...w.z].length > 1 && (
              <span style={{ display: 'block' }}>
                {w.py.split(' ')[i]} <span className="mu">{a.set.en ? x.en : x.de}</span>
              </span>
            )}
            <RootLine z={c} />
          </span>
        </div>
      )
    })
  return (
    <dialog
      ref={box}
      className="find"
      aria-label="Wortsuche"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => e.target === box.current && close()}
    >
      <div className="findbox">
        <div className="row" style={{ gap: 4 }}>
          <label className="row field grow" style={{ background: 'var(--s2)', border: 0 }}>
            <span className="mu">
              <I d={D.find} s={20} />
            </span>
            <input
              ref={field}
              aria-label="Wort suchen"
              placeholder="Zeichen, Pinyin oder Deutsch"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setSel('')
              }}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || e.nativeEvent.isComposing || !hits.length) return
                setSel(hits[0].z)
                field.current?.blur() // Tastatur am Handy einklappen
              }}
            />
          </label>
          <button className="ico" aria-label="Suche schließen" onClick={close}>
            <I d={D.close} />
          </button>
        </div>
        <div className="findlist">
          {note && <p className="mu">{note}</p>}
          {q.trim() && err && <p className="sm mu">{err}</p>}
          {hits.map((w) => (
            <div key={w.z}>
              <WordRow w={w} open={sel === w.z} onClick={() => setSel(sel === w.z ? '' : w.z)} />
              {sel === w.z && (
                <div className="stack findmore">
                  {parts(w)}
                  <div className="row">
                    <Say t={w.z} />
                    <LearnBtn w={w} />
                    {more && (
                      <button className="sec grow" onClick={() => more(w.z)}>
                        Mehr
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </dialog>
  )
}
