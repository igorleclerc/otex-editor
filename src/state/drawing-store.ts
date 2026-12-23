import type { Drawing } from '../editor/latex-preview'

/** Un dessin que personne n'a revu depuis ce temps est oublié. */
const LIFETIME = 90 * 24 * 3600 * 1000
const STORE = 'drawings'

interface Kept {
  key: string
  drawing: Drawing
  seen: number
}

const done = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

let opening: Promise<IDBDatabase> | undefined
function open(): Promise<IDBDatabase> {
  opening ??= (async () => {
    const request = indexedDB.open('otex', 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'key' }).createIndex('seen', 'seen')
    return done(request)
  })()
  return opening
}

/** Les dessins déjà faits, d'après leur clé. Sans eux, LaTeX les refait : une erreur ne se signale donc pas. */
export async function recallDrawings(keys: string[]): Promise<Map<string, Drawing>> {
  try {
    if (!keys.length) return new Map()
    const store = (await open()).transaction(STORE).objectStore(STORE)
    const kept = await Promise.all(keys.map((key) => done<Kept | undefined>(store.get(key))))
    return new Map(kept.flatMap((item) => (item ? [[item.key, item.drawing] as const] : [])))
  } catch (error) {
    console.warn(error)
    return new Map()
  }
}

export async function keepDrawings(drawings: ReadonlyMap<string, Drawing>) {
  try {
    const store = (await open()).transaction(STORE, 'readwrite').objectStore(STORE)
    const seen = Date.now()
    for (const [key, drawing] of drawings) store.put({ key, drawing, seen } satisfies Kept)
    const old = store.index('seen').openKeyCursor(IDBKeyRange.upperBound(seen - LIFETIME))
    old.onsuccess = () => {
      if (!old.result) return
      store.delete(old.result.primaryKey)
      old.result.continue()
    }
  } catch (error) {
    console.warn(error)
  }
}
