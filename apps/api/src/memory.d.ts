import type { Ev } from '../../web/src/logic/core'
type Row = { rev: number; v: any; tag?: string } // eslint-disable-line
export function memory(): {
  add(u: string, evs: Ev[], st: number): Promise<void>
  list(u: string, since: number, n: number): Promise<{ u: string; st: number; e: Ev }[]>
  getSpot(u: string): Promise<Row | null>
  putSpot(u: string, row: Row, tag?: string): Promise<boolean>
}
