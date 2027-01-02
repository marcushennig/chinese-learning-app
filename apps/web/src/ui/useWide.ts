import { useSyncExternalStore } from 'react'

const q = typeof matchMedia === 'undefined' ? null : matchMedia('(min-width: 900px)')
/** Breite Ansicht mit Seitenleiste, wie in styles.css */
export const useWide = () =>
  useSyncExternalStore(
    (f) => {
      q?.addEventListener('change', f)
      return () => q?.removeEventListener('change', f)
    },
    () => !!q?.matches,
  )
