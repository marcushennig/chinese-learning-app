import { useCallback, useEffect, useLayoutEffect, useMemo, useState, type CSSProperties } from 'react'
import { accent, ink, isHex, shades } from '../ui/color'
import { ComicsView, ComicView } from '../views/Comic'
import { DrillView } from '../views/Drill'
import { Fatal } from './Fatal'
import { Find } from '../views/Find'
import { GramView, LessonView, TopicView } from '../views/Gram'
import { Home } from '../views/Home'
import { Learn } from '../views/Learn'
import { useNav } from './nav'
import { Place } from '../views/Place'
import { Avatar } from '../views/Profile'
import { Quiz } from '../views/Quiz'
import { Tests } from '../views/Tests'
import { ChatsView, ChatView } from '../views/Chat'
import { Voices } from '../views/Voices'
import { Family, ReadView, TextView } from '../views/Read'
import { More } from '../views/Settings'
import { Stats } from '../views/Stats'
import { boxKey } from '../logic/spot'
import { Keep } from '../services/spot'
import { takeOffer, useApp } from '../services/store'
import { D, FindCtx, I } from '../ui/ui'
import { DictView, WordView } from '../views/Words'

export function App() {
  const a = useApp(),
    { view, go, jump, find, setFind } = useNav(),
    openFind = useCallback(() => setFind(true), [setFind]),
    // Erst wenn die gemerkte Stelle eingesetzt ist, wird gezeichnet. So blitzt nicht erst „Heute“ auf.
    [at, setAt] = useState(0),
    to = a.jump?.n ?? 0
  useLayoutEffect(() => {
    if (!a.jump || at === to) return
    jump(a.jump.view, a.jump.prev)
    setAt(to)
  }, [to, at]) // eslint-disable-line
  // Suche per Tastatur: Strg/Cmd+K überall, „/“ außerhalb von Eingabefeldern
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const k = (e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k',
        typing = (e.target as Element).closest?.('input, textarea, select, dialog')
      if (!a.ready || a.fatal || view.v === 'quiz' || e.isComposing || !(k || (e.key === '/' && !typing)))
        return
      e.preventDefault()
      openFind()
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [a.ready, a.fatal, openFind, view.v])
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
      () =>
        ({
          '--btn': col,
          '--btnT': ink(col),
          '--acc': accent(col, theme === 'dark'),
          ...Object.fromEntries(
            shades(col).flatMap((c, k) => [
              [`--g${k + 1}`, c],
              [`--g${k + 1}T`, ink(c)],
            ]),
          ),
        }) as CSSProperties,
      [col, theme],
    )
  if (a.fatal) return <Fatal msg={a.fatal} />
  if (!a.ready || a.opening || at !== to)
    return (
      <div className="app">
        <div className="col">
          {a.authError ? (
            <>
              <h1>Anmeldung</h1>
              <p>{a.authError}</p>
              <a className="lc" href="/login">
                Zur Anmeldung
              </a>
            </>
          ) : (
            <p className="mu">{a.ready ? 'Letzter Stand wird geladen …' : 'Wörterbuch wird geladen …'}</p>
          )}
        </div>
      </div>
    )
  const full =
      view.v === 'learn' ||
      view.v === 'place' ||
      view.v === 'drill' ||
      view.v === 'text' ||
      view.v === 'comic' ||
      view.v === 'voices' ||
      view.v === 'chat' ||
      view.v === 'quiz',
    tab =
      view.v === 'word'
        ? 'dict'
        : view.v === 'lesson' || view.v === 'topic'
          ? 'gram'
          : view.v === 'family' || view.v === 'comics' || view.v === 'chats'
            ? 'read'
            : view.v
  return (
    <FindCtx value={openFind}>
      <div className={`app ${theme}${full ? '' : ' side'}`} style={vars}>
        {a.offer && <Offer />}
        <Keep value={boxKey(view) ? 'box' : 'page'}>
          {view.v === 'home' && <Home go={go} />}
          {view.v === 'dict' && <DictView go={go} />}
          {view.v === 'word' && <WordView key={view.z} z={view.z} from={view.from} go={go} />}
          {view.v === 'stats' && <Stats from={view.from} go={go} />}
          {view.v === 'tests' && <Tests go={go} />}
          {view.v === 'quiz' && <Quiz go={go} />}
          {view.v === 'more' && <More go={go} />}
          {view.v === 'read' && <ReadView go={go} />}
          {view.v === 'text' && <TextView key={view.x} x={view.x} from={view.from} go={go} />}
          {view.v === 'comics' && <ComicsView go={go} />}
          {view.v === 'chats' && <ChatsView go={go} />}
          {view.v === 'chat' && <ChatView key={view.c} c={view.c} from={view.from} go={go} />}
          {view.v === 'voices' && <Voices key={view.c} c={view.c} go={go} />}
          {view.v === 'comic' && <ComicView key={view.c} c={view.c} from={view.from} go={go} />}
          {view.v === 'family' && <Family go={go} />}
          {view.v === 'gram' && <GramView go={go} />}
          {view.v === 'topic' && <TopicView key={view.t} t={view.t} go={go} />}
          {view.v === 'lesson' && <LessonView key={view.g} g={view.g} from={view.from} go={go} />}
          {view.v === 'learn' && <Learn done={() => go({ v: 'home' })} />}
          {view.v === 'drill' && <DrillView key={view.d} d={view.d} done={() => go({ v: 'home' })} />}
          {view.v === 'place' && <Place done={() => go({ v: 'home' })} />}
        </Keep>
        {!full && (
          <nav className="tabs" aria-label="Hauptmenü">
            <div>
              <span className="brand" aria-hidden="true">
                <span className="hz">汉字</span> Hanzi
              </span>
              <button
                className="wide-only find-nav"
                aria-keyshortcuts="Control+K Meta+K /"
                onClick={openFind}
              >
                <I d={D.find} />
                Wort suchen
                <kbd aria-hidden="true">/</kbd>
              </button>
              {(
                [
                  ['home', 'Heute', D.home],
                  ['read', 'Lesen', D.read],
                  ['dict', 'Wörter', D.dict],
                  ['gram', 'Grammatik', D.gram],
                  ['tests', 'Test', D.test],
                  ['stats', 'Statistik', D.stats],
                ] as const
              ).map(([v, l, d]) => (
                // Am Handy ist nur Platz für fünf. Die Statistik öffnet sich dort über „Heute“ und „Test“.
                <button
                  key={v}
                  className={v === 'stats' ? 'breit' : undefined}
                  aria-current={tab === v ? 'page' : undefined}
                  onClick={() => go({ v })}
                >
                  <I d={d} />
                  {l}
                </button>
              ))}
              <button
                className="wide-only"
                aria-current={tab === 'more' ? 'page' : undefined}
                onClick={() => go({ v: 'more' })}
              >
                <Avatar s={26} icon={D.cog} />
                Einstellungen
              </button>
            </div>
          </nav>
        )}
        {find && (
          <Find
            close={() => setFind(false)}
            // Eine Lerneinheit oder Einstufung soll die Suche nicht abbrechen.
            more={
              view.v === 'learn' || view.v === 'place' || view.v === 'drill'
                ? undefined
                : (z) => go({ v: 'word', z, from: view })
            }
          />
        )}
      </div>
    </FindCtx>
  )
}

/** Nur, wenn hier gerade gearbeitet wird. Sonst wechselt die App von selbst. */
function Offer() {
  return (
    <aside className="offer" role="status">
      <span className="grow">Auf einem anderen Gerät ging es weiter.</span>
      <button className="sec" onClick={() => takeOffer(false)}>
        Hier bleiben
      </button>
      <button className="main" onClick={() => takeOffer(true)}>
        Dort weitermachen
      </button>
    </aside>
  )
}
