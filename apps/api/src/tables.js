// Azure Table Storage. Eine Zeile je Antwort:
//   PartitionKey = Nutzer, RowKey = Serverzeit + ID der Antwort, e = Antwort als JSON.
// So findet "alles seit Zeitpunkt X" nur die neuen Zeilen, ohne die ganze Tabelle zu lesen.
// Kommt eine Sendung nach einem Netzabbruch doppelt an, entsteht eine zweite Zeile mit derselben ID.
// Das ist unschädlich, denn die App übernimmt jede ID nur einmal.
import { TableClient, odata } from '@azure/data-tables'
import { oldPhotos, withoutPhoto } from './events.js'

export const TABLE = 'answers'
// Eigene Bereiche der Tabelle, „~“ kommt in Nutzer-IDs nicht vor
const RANK = '~rank',
  SPOT = '~spot'
const key = (st) => String(Math.max(0, Math.floor(st))).padStart(15, '0')

export function tableStore(connection, options) {
  const c = TableClient.fromConnectionString(connection, TABLE, options)
  return {
    client: c,
    async add(user, events, st) {
      const rows = events.map((e) => [
        'upsert',
        { partitionKey: user, rowKey: `${key(st)}_${e.id}`, e: JSON.stringify(e) },
        'Replace',
      ])
      // Höchstens 100 Zeilen und 4 MB je Paket
      for (let i = 0; i < rows.length;) {
        let j = i,
          size = 0
        while (j < rows.length && j - i < 100 && (j === i || size + rows[j][1].e.length < 1_000_000))
          size += rows[j++][1].e.length
        await c.submitTransaction(rows.slice(i, j))
        i = j
      }
    },
    /** Nimmt ersetzte Profilfotos aus den gespeicherten Einträgen. */
    async scrub(user) {
      const rows = []
      const q = c.listEntities({
        queryOptions: { filter: odata`PartitionKey eq ${user}`, select: ['rowKey', 'e'] },
      })
      for await (const r of q) if (r.e.includes('"ava"')) rows.push({ rowKey: r.rowKey, e: JSON.parse(r.e) })
      const old = new Set(oldPhotos(rows.map((r) => r.e)).map((e) => e.id))
      for (const r of rows)
        if (old.has(r.e.id))
          await c.upsertEntity(
            { partitionKey: user, rowKey: r.rowKey, e: JSON.stringify(withoutPhoto(r.e)) },
            'Replace',
          )
    },
    /** Tageszähler je Nutzer und Dienst, in einem eigenen Bereich der Tabelle. */
    async count(user, day, kind = 'ai') {
      const id = { partitionKey: `${kind}_${user}`, rowKey: day }
      for (let i = 0; i < 5; i++) {
        try {
          const r = await c.getEntity(id.partitionKey, day).catch((e) => {
            if (e.statusCode === 404) return null
            throw e
          })
          if (!r) {
            await c.createEntity({ ...id, n: 1 })
            return 1
          }
          await c.updateEntity({ ...id, n: r.n + 1 }, 'Replace', { etag: r.etag })
          return r.n + 1
        } catch (e) {
          if (e.statusCode !== 409 && e.statusCode !== 412) throw e
        } // gleichzeitig geändert, noch einmal
      }
      return Infinity
    },
    async getSpot(user) {
      const r = await c.getEntity(SPOT, user).catch((e) => {
        if (e.statusCode === 404) return null
        throw e
      })
      return r && { rev: r.rev, v: JSON.parse(r.e), tag: r.etag }
    },
    /** Schreibt nur, wenn die Zeile seit dem Lesen unverändert ist. */
    async putSpot(user, { rev, v }, tag) {
      const row = { partitionKey: SPOT, rowKey: user, rev, e: JSON.stringify(v) }
      try {
        if (tag) await c.updateEntity(row, 'Replace', { etag: tag })
        else await c.createEntity(row)
        return true
      } catch (e) {
        if (e.statusCode === 409 || e.statusCode === 412 || e.statusCode === 404) return false
        throw e
      }
    },
    async setRank(user, row, at) {
      await c.upsertEntity(
        { partitionKey: RANK, rowKey: user, at: String(at), e: JSON.stringify(row) },
        'Replace',
      )
    },
    async dropRank(user) {
      await c.deleteEntity(RANK, user).catch((e) => {
        if (e.statusCode !== 404) throw e
      })
    },
    async getRank(user) {
      const r = await c.getEntity(RANK, user).catch((e) => {
        if (e.statusCode === 404) return null
        throw e
      })
      return r && JSON.parse(r.e)
    },
    async ranks() {
      const out = []
      for await (const r of c.listEntities({ queryOptions: { filter: odata`PartitionKey eq ${RANK}` } }))
        out.push({ user: r.rowKey, at: Number(r.at), row: JSON.parse(r.e) })
      return out
    },
    async list(user, since, limit) {
      const out = []
      const q = c.listEntities({
        queryOptions: {
          filter: odata`PartitionKey eq ${user} and RowKey ge ${key(since)}`,
          select: ['rowKey', 'e'],
        },
      })
      for await (const r of q) {
        out.push({ st: Number(r.rowKey.slice(0, 15)), e: JSON.parse(r.e) })
        if (out.length >= limit) break
      }
      return out
    },
  }
}
