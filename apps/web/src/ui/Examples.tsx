import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { joinPy, type Word } from '../logic/core'
import { loadExamples, type Example, type Examples } from '../logic/examples-data'
import { useLex } from '../views/Read'
import { useApp } from '../services/store'
import { look, readingTokens } from '../logic/text'
import { closing, Say } from './ui'

type Tip = { k: number; c: number; el: HTMLElement }
const short = (s: string, n = 70) => (s.length > n ? s.slice(0, n - 2).replace(/[;,\s]+\S*$/, '') + ' …' : s)

/** Satz mit Pinyin. Maus darüber oder Antippen zeigt Aussprache und Bedeutung von Wort und Zeichen. */
export function Gloss({ toks }: { toks: [string, string][] }) {
  const [tip, setTip] = useState<Tip | null>(null),
    by = useRef('') // Safari meldet beim Klick nach einem Tippen manchmal eine Maus
  useEffect(() => {
    if (!tip) return
    const away = (e: Event) => {
        if (!(e.target instanceof Node && tip.el.contains(e.target))) setTip(null)
      },
      close = () => setTip(null),
      esc = (e: KeyboardEvent) => e.key === 'Escape' && close()
    addEventListener('pointerdown', away)
    addEventListener('scroll', close, true)
    addEventListener('resize', close)
    addEventListener('keydown', esc)
    return () => {
      removeEventListener('pointerdown', away)
      removeEventListener('scroll', close, true)
      removeEventListener('resize', close)
      removeEventListener('keydown', esc)
    }
  }, [tip])
  const at = (t: EventTarget) => +((t as HTMLElement).closest<HTMLElement>('[data-c]')?.dataset.c ?? -1)
  const hover = (k: number) => (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return
    const c = at(e.target)
    if (tip?.k !== k || tip.c !== c) setTip({ k, c, el: e.currentTarget })
  }
  return (
    <span className="hz sent gloss">
      {toks.map(([z, py], k) => {
        if (!py) return <span key={k}>{toks[k - 1]?.[1] ? z.slice(closing(z).length) : z}</span>
        const chars = [...z],
          syllables = py.split(' '),
          aligned = chars.length === syllables.length && syllables.every((s) => s && s.length <= 12),
          split = chars.length > 4 && aligned,
          size = split ? 2 : chars.length,
          parts = Array.from({ length: Math.ceil(chars.length / size) }, (_, i) => {
            const start = i * size,
              end = Math.min(start + size, chars.length)
            const reading = split
              ? joinPy(syllables.slice(0, end).join(' ')).slice(
                  joinPy(syllables.slice(0, start).join(' ')).length,
                )
              : joinPy(py)
            return { start, end, reading }
          })
        return (
          <Fragment key={k}>
            {parts.map(({ start, end, reading }) => (
              <Fragment key={start}>
                <span className={`nb${!split && (chars.length > 4 || py.length > 28) ? ' long' : ''}`}>
                  <button
                    type="button"
                    className={`tok tap${tip?.k === k ? ' on' : ''}`}
                    aria-expanded={tip?.k === k}
                    onPointerDown={(e) => {
                      by.current = e.pointerType
                    }}
                    onPointerOver={hover(k)}
                    onPointerLeave={(e) => e.pointerType === 'mouse' && setTip(null)}
                    onClick={(e) => {
                      const c = at(e.target),
                        mouse = by.current === 'mouse'
                      by.current = ''
                      setTip(!mouse && tip?.k === k && tip.c === c ? null : { k, c, el: e.currentTarget })
                    }}
                  >
                    <ruby>
                      {chars.slice(start, end).map((x, i) => (
                        <span key={start + i} data-c={start + i}>
                          {x}
                        </span>
                      ))}
                      <rt>{reading}</rt>
                    </ruby>
                  </button>
                  {end === chars.length && !toks[k + 1]?.[1] && closing(toks[k + 1]?.[0])}
                </span>
                <wbr />
              </Fragment>
            ))}
          </Fragment>
        )
      })}
      {tip && toks[tip.k] && <Bubble z={toks[tip.k][0]} py={toks[tip.k][1]} c={tip.c} el={tip.el} />}
    </span>
  )
}

function Bubble({ z, py, c, el }: { z: string; py: string; c: number; el: HTMLElement }) {
  const a = useApp(),
    { lex } = useLex(),
    box = useRef<HTMLSpanElement>(null),
    [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  const say = (x: string) => {
      const i = look(x, a.d, lex)
      return (a.set.en ? i.en : i.de) || i.de
    },
    chars = [...z],
    syl = py.split(' ')
  useLayoutEffect(() => {
    const r = el.getBoundingClientRect(),
      b = box.current!.getBoundingClientRect(),
      over = r.top - b.height - 6
    setPos({
      left: Math.max(
        8,
        Math.min(r.left + r.width / 2 - b.width / 2, document.documentElement.clientWidth - b.width - 8),
      ),
      top: over >= 8 ? over : r.bottom + 6,
    })
  }, [el, z, c, lex])
  return (
    <span
      ref={box}
      role="tooltip"
      className="tip"
      style={pos ? { left: pos.left, top: pos.top } : { left: 0, top: 0, visibility: 'hidden' }}
    >
      <span>
        <b className="hz">{z}</b> <b>{joinPy(py)}</b>
      </span>
      <span>{short(say(z)) || 'keine Übersetzung vorhanden'}</span>
      {chars.length > 1 && (
        <span className="tipc">
          {chars.map((x, i) => (
            <span key={i} className={i === c ? 'on' : ''}>
              <span className="hz">{x}</span> {syl.length === chars.length ? syl[i] : look(x, a.d, lex).py}{' '}
              <span className="mu">{short(say(x), 44)}</span>
            </span>
          ))}
        </span>
      )}
    </span>
  )
}

/** Bis zu drei Beispiele, vom leichten zum schweren */
export function ExampleList({ w, link, max = 3 }: { w: Word; link?: boolean; max?: number }) {
  const a = useApp(),
    { lex } = useLex(),
    [all, setAll] = useState<Examples | null>(null),
    [bad, setBad] = useState(false)
  useEffect(() => {
    let on = true
    loadExamples().then(
      (m) => on && setAll(m),
      () => on && setBad(true),
    )
    return () => {
      on = false
    }
  }, [])
  const list = useMemo(() => {
    if (!all && !bad) return null
    const l: Example[] = [...(all?.get(w.z) ?? [])]
    // Bei seltenen Wörtern (ab HSK 5) mit kurzen Wendungen auffüllen
    const more = a.d.phrases
      .filter((p) => p[0] !== w.z && p[0].includes(w.z) && !l.some((e) => e.zh === p[0]))
      .slice(0, 3 - l.length)
      .map(([zh, de]): Example => ({ zh, de, src: '' }))
    return [...more, ...l].map((e) => ({ ...e, toks: readingTokens(e.zh, a.d, lex) }))
  }, [all, bad, w.z, a.d, lex])
  if (!list) return <div className="sm mu">Beispiele werden geladen …</div>
  return (
    <>
      {bad && <div className="sm mu">Die Beispielsätze sind gerade nicht erreichbar.</div>}
      {list.length > 0 && (
        <ol className="exs" aria-label="Beispiele, vom leichten zum schweren">
          {list.slice(0, max).map((e) => (
            <li key={e.zh}>
              <div className="row" style={{ gap: 4 }}>
                <span className="grow">
                  <Gloss toks={e.toks} />
                </span>
                <Say t={e.zh} />
              </div>
              <div className="sm mu">
                {e.de}
                {link && e.src && (
                  <>
                    {' '}
                    <a
                      href={`https://tatoeba.org/de/sentences/show/${e.src}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Tatoeba
                    </a>
                  </>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </>
  )
}
