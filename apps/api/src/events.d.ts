export function usable(e: unknown): boolean
export function valid(e: unknown): boolean
export const oldPhotos: <T extends { id: string; t: number; k: string }>(events: T[]) => T[]
export const withoutPhoto: <T>(e: T) => T
export const setsPicture: (e: { k: string }) => boolean
