// Färbt den Text der Seite. Ein zweiter Klick auf das Symbol stellt die Seite wieder her.
import { joinPy } from '../../web/src/logic/core'
declare const chrome: any
const ID = 'hanzi-leser',
  HAN = /[\u4e00-\u9fff]/,
  w = window as any
const send = async <T>(m: object): Promise<T> => {
  const result = await chrome.runtime.sendMessage(m)
  if (result?.error) throw new Error(result.error)
  return result as T
}
if (w[ID]) {
  w[ID]()
  delete w[ID]
} else
  void start().catch((e) => {
    w[ID]?.()
    delete w[ID]
    alert(e instanceof Error ? e.message : 'Hanzi Leser ist nicht verfügbar.')
  })

async function start() {
  const undo: (() => void)[] = []
  w[ID] = () => undo.forEach((f) => f())
  const css = document.createElement('style')
  css.textContent =
    'hz-w{cursor:help}hz-w[data-s=learn]{border-bottom:2px dashed #C98A00}hz-w[data-s=new]{background:rgba(70,140,255,.2);border-radius:3px}'
  document.head.append(css)
  undo.push(() => css.remove())
  const it = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) =>
      HAN.test(n.data ?? (n as Text).data) &&
      !n.parentElement?.closest(
        'script,style,noscript,textarea,input,select,code,pre,ruby,svg,[contenteditable=""],[contenteditable=true]',
      )
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_REJECT,
  } as any)
  const nodes: Text[] = []
  while (it.nextNode() && nodes.length < 6000) nodes.push(it.currentNode as Text)
  for (let i = 0; i < nodes.length && w[ID]; i += 300) {
    const part = nodes.slice(i, i + 300),
      res = await send<[string, string?][][]>({ k: 'seg', texts: part.map((n) => n.data) })
    part.forEach((n, j) => {
      if (!n.isConnected) return
      const f = document.createDocumentFragment(),
        old = n,
        made: Node[] = []
      for (const [t, s] of res[j]) {
        if (s) {
          const e = document.createElement('hz-w')
          e.dataset.s = s
          e.textContent = t
          f.append(e)
          made.push(e)
        } else {
          const x = document.createTextNode(t)
          f.append(x)
          made.push(x)
        }
      }
      n.replaceWith(f)
      undo.push(() => {
        if (made[0]?.isConnected) {
          ;(made[0] as ChildNode).before(old)
          made.forEach((m) => (m as ChildNode).remove())
        }
      })
    })
  }
  tip(undo)
}
function tip(undo: (() => void)[]) {
  const host = document.createElement('div'),
    root = host.attachShadow({ mode: 'open' })
  host.style.cssText = 'position:absolute;z-index:2147483647;display:none;left:0;top:0'
  document.body.append(host)
  undo.push(() => host.remove())
  const st = document.createElement('style')
  st.textContent =
    '.b{font:15px/1.45 system-ui,sans-serif;background:#192227;color:#E9EFF0;border-radius:14px;padding:12px 14px;width:260px;box-shadow:0 8px 30px rgba(0,0,0,.4)}.z{font-size:26px}.m{color:#A3B3B9}button{font:600 14px system-ui;border:0;border-radius:9px;padding:9px 12px;margin:10px 6px 0 0;cursor:pointer;background:#F2B84B;color:#14100A}button+button{background:#31414A;color:#E9EFF0}button:disabled{opacity:.5}'
  const b = document.createElement('div')
  b.className = 'b'
  b.setAttribute('role', 'dialog')
  root.append(st, b)
  let timer = 0,
    cur: HTMLElement | null = null
  const hide = () => {
    host.style.display = 'none'
    cur = null
  }
  const show = async (e: HTMLElement) => {
    cur = e
    const z = e.textContent!,
      i = await send<{ py: string; de: string; lv: number }>({ k: 'look', z })
    if (cur !== e) return
    const el = (t: string, c: string, x: string) => {
        const n = document.createElement(t)
        n.className = c
        n.textContent = x
        return n
      },
      btn = (x: string, know: boolean, off: boolean) => {
        const n = el('button', '', x) as HTMLButtonElement
        n.disabled = off
        n.onclick = async () => {
          try {
            const block = e.closest('p,li,h1,h2,h3,td,div')?.textContent ?? '',
              at = block.indexOf(z),
              s = (
                block
                  .slice(0, at)
                  .split(/[。！？\n]/)
                  .at(-1)! +
                z +
                (block.slice(at + z.length).match(/^[^。！？\n]*[。！？]?/)?.[0] ?? '')
              ).trim()
            const r = await send<string>({ k: 'act', z, know, s, u: location.href })
            document.querySelectorAll<HTMLElement>('hz-w').forEach((q) => {
              if (q.textContent === z) q.dataset.s = r
            })
            hide()
          } catch (error) {
            alert(error instanceof Error ? error.message : 'Aktion fehlgeschlagen.')
          }
        }
        return n
      }
    b.replaceChildren(
      el('div', 'z', z),
      el('div', '', joinPy(i.py)),
      el('div', 'm', `${i.de || 'Nicht im Wörterbuch'}${i.lv ? ` (HSK ${i.lv === 7 ? '7–9' : i.lv})` : ''}`),
      btn(e.dataset.s === 'learn' ? 'Wird gelernt' : 'Lernen', false, e.dataset.s === 'learn'),
      btn('Kenne ich', true, e.dataset.s === 'known'),
    )
    host.style.display = 'block'
    const r = e.getBoundingClientRect()
    host.style.left = `${Math.max(8, Math.min(r.left, innerWidth - 300)) + scrollX}px`
    const h = b.offsetHeight
    host.style.top = `${(r.bottom + h + 12 > innerHeight && r.top > h ? r.top - h - 6 : r.bottom + 6) + scrollY}px`
  }
  const open = (e: HTMLElement) =>
    void show(e).catch((error) => {
      hide()
      alert(error instanceof Error ? error.message : 'Hanzi Leser ist nicht verfügbar.')
    })
  const over = (ev: Event) => {
    const e = (ev.target as HTMLElement).closest?.('hz-w') as HTMLElement | null
    clearTimeout(timer)
    if (e && e !== cur) timer = window.setTimeout(() => open(e), 350)
  }
  const click = (ev: Event) => {
    const e = (ev.target as HTMLElement).closest?.('hz-w') as HTMLElement | null
    if (e && !e.closest('a,button')) open(e)
    else if (ev.target !== host) hide()
  }
  const key = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape') hide()
  }
  document.addEventListener('mouseover', over)
  document.addEventListener('click', click)
  document.addEventListener('keydown', key)
  undo.push(() => {
    clearTimeout(timer)
    document.removeEventListener('mouseover', over)
    document.removeEventListener('click', click)
    document.removeEventListener('keydown', key)
  })
}
