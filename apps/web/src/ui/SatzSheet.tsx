// Ganzer Satz am unteren Rand: Pinyin, Übersetzung und Anhören, gemeinsam für Comics und Chats
import { D, I } from './ui'

export function SatzSheet({
  zh,
  py,
  de,
  tipp,
  say,
  close,
}: {
  zh: string
  py: string
  de: string
  tipp?: string
  say: () => void
  close: () => void
}) {
  return (
    <section className="sheet" aria-live="polite">
      <div className="row">
        <span className="hz grow" lang="zh-CN" style={{ fontSize: 25, lineHeight: 1.35 }}>
          {zh}
        </span>
        <button className="ico lc" aria-label={`${zh} anhören`} onClick={say}>
          <I d={D.say} s={22} />
        </button>
        <button className="ico" aria-label="Schließen" onClick={close}>
          <I d={D.close} s={20} />
        </button>
      </div>
      <p className="lc" lang="zh-Latn">
        {py}
      </p>
      <p style={{ fontSize: 18 }}>{de}</p>
      {tipp && <p className="sm mu">{tipp}</p>}
    </section>
  )
}
