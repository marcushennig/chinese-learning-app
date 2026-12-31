import { useEffect, useMemo, type CSSProperties } from 'react'
import { accent, ink, isHex } from './color'
import { Fatal } from './Fatal'
import { GramView, LessonView, TopicView } from './Gram'
import { Home } from './Home'
import { Learn } from './Learn'
import { useNav } from './nav'
import { Place } from './Place'
import { Family, ReadView, TextView } from './Read'
import { More } from './Settings'
import { Stats } from './Stats'
import { useApp } from './store'
import { D, I } from './ui'
import { DictView, WordView } from './Words'

export function App() {
  const a = useApp(),
    [view, go] = useNav()
  const theme =
    !a.ready || a.set.theme === 'dark'
      ? 'dark'
      : a.set.theme === 'light'
        ? 'light'
        : matchMedia('(prefers-color-scheme: light)').matches
          ? 'light'
          : 'dark'
  useEffect(() => {
    document.body.className = theme
    document
      .querySelector('meta[name=theme-color]')
      ?.setAttribute('content', theme === 'dark' ? '#11171B' : '#F3F6F6')
  }, [theme])
  const col = a.ready && isHex(a.set.btn) ? a.set.btn : '#F2B84B',
    vars = useMemo(
      () => ({ '--btn': col, '--btnT': ink(col), '--acc': accent(col, theme === 'dark') }) as CSSProperties,
      [col, theme],
    )
  if (a.fatal) return <Fatal msg={a.fatal} />
  if (!a.ready)
    return (
      <div className="app">
        <div className="col">
          {a.authError ? (
            <>
              <h1>Anmeldung</h1>
              <p>{a.authError}</p>
              <a className="lc" href="/login">
                Mit Microsoft anmelden
              </a>
            </>
          ) : (
            <p className="mu">Wörterbuch wird geladen …</p>
          )}
        </div>
      </div>
    )
  const full = view.v === 'learn' || view.v === 'place' || view.v === 'text',
    tab =
      view.v === 'word'
        ? 'dict'
        : view.v === 'lesson' || view.v === 'topic'
          ? 'gram'
          : view.v === 'family'
            ? 'read'
            : view.v
  return (
    <div className={`app ${theme}`} style={vars}>
      {view.v === 'home' && <Home go={go} />}
      {view.v === 'dict' && <DictView go={go} />}
      {view.v === 'word' && <WordView key={view.z} z={view.z} from={view.from} go={go} />}
      {view.v === 'stats' && <Stats go={go} />}
      {view.v === 'more' && <More go={go} />}
      {view.v === 'read' && <ReadView go={go} />}
      {view.v === 'text' && <TextView key={view.x} x={view.x} from={view.from} go={go} />}
      {view.v === 'family' && <Family go={go} />}
      {view.v === 'gram' && <GramView go={go} />}
      {view.v === 'topic' && <TopicView key={view.t} t={view.t} go={go} />}
      {view.v === 'lesson' && <LessonView key={view.g} g={view.g} from={view.from} go={go} />}
      {view.v === 'learn' && <Learn done={() => go({ v: 'home' })} />}
      {view.v === 'place' && <Place done={() => go({ v: 'home' })} />}
      {!full && (
        <nav className="tabs" aria-label="Hauptmenü">
          <div>
            {(
              [
                ['home', 'Heute', D.home],
                ['read', 'Lesen', D.read],
                ['dict', 'Wörter', D.dict],
                ['gram', 'Grammatik', D.gram],
                ['stats', 'Statistik', D.stats],
              ] as const
            ).map(([v, l, d]) => (
              <button key={v} aria-current={tab === v ? 'page' : undefined} onClick={() => go({ v })}>
                <I d={d} />
                {l}
              </button>
            ))}
          </div>
        </nav>
      )}
    </div>
  )
}
