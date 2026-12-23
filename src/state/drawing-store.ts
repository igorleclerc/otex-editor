/** Un dessin ou une mise en page que personne n'a revu depuis ce temps est oublié. */
const LIFETIME = 90 * 24 * 3600 * 1000
const STORE = 'drawings'

interface Kept<T> {
  key: string
  drawing: T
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

/** Ce que LaTeX a déjà fait, d'après sa clé. Sans cela, il le refait : une erreur ne se signale donc pas. */
export async function recall<T>(keys: string[]): Promise<Map<string, T>> {
  try {
    if (!keys.length) return new Map()
    const store = (await open()).transaction(STORE).objectStore(STORE)
    const kept = await Promise.all(keys.map((key) => done<Kept<T> | undefined>(store.get(key))))
    return new Map(kept.flatMap((item) => (item ? [[item.key, item.drawing] as const] : [])))
  } catch (error) {
    console.warn(error)
    return new Map()
  }
}

export async function keep<T>(results: ReadonlyMap<string, T>) {
  try {
    const store = (await open()).transaction(STORE, 'readwrite').objectStore(STORE)
    const seen = Date.now()
    for (const [key, drawing] of results) store.put({ key, drawing, seen } satisfies Kept<T>)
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
