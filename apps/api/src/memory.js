// Speicher im Arbeitsspeicher, nur für Tests hier und in apps/web
export const memory = () => {
  const m = [],
    spots = new Map()
  return {
    async add(u, evs, st) {
      for (const e of evs) m.push({ u, st, e })
    },
    async list(u, s, n) {
      return m
        .filter((r) => r.u === u && r.st >= s)
        .sort((a, b) => a.st - b.st)
        .slice(0, n)
    },
    async getSpot(u) {
      const r = spots.get(u)
      return r ? { ...r, tag: String(r.rev) } : null
    },
    async putSpot(u, row, tag) {
      if (String(spots.get(u)?.rev ?? '') !== (tag ?? '')) return false
      spots.set(u, JSON.parse(JSON.stringify(row)))
      return true
    },
  }
}
