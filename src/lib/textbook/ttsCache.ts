const DB_NAME = 'jp_textbook_tts_v1'
const STORE_NAME = 'audio_lines'
const DB_VERSION = 1

export function normalizeJapaneseForTts(text: string): string {
  return text.trim().replace(/\s+/g, ' ')
}

function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

/**
 * Produces a stable cache key from normalized Japanese text + voice identifier.
 */
export async function buildTtsCacheKey(
  japaneseText: string,
  voiceName: string
): Promise<string> {
  const normalized = `${voiceName.trim().toLowerCase()}::${normalizeJapaneseForTts(japaneseText)}`
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const bytes = new TextEncoder().encode(normalized)
      const digest = await crypto.subtle.digest('SHA-256', bytes)
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
    } catch {
      // Fall through to deterministic FNV-1a fallback
    }
  }
  return `fnv-${fnv1aHex(normalized)}-${normalized.length}`
}

function openTtsDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null)
  }

  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME)
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
      req.onblocked = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

function runTtsTx<T, F = T>(
  mode: IDBTransactionMode,
  fallback: F,
  executor: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T | F> {
  return openTtsDb().then((db) => {
    if (!db) return fallback
    return new Promise<T | F>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, mode)
        const store = tx.objectStore(STORE_NAME)
        const req = executor(store)
        let settled = false
        const finish = (value: T | F) => {
          if (settled) return
          settled = true
          try {
            db.close()
          } catch {
            // Ignore close errors
          }
          resolve(value)
        }
        req.onerror = () => finish(fallback)
        tx.onabort = () => finish(fallback)
        tx.onerror = () => finish(fallback)
        tx.oncomplete = () => finish(req.result ?? fallback)
      } catch {
        try {
          db.close()
        } catch {
          // Ignore close errors
        }
        resolve(fallback)
      }
    })
  })
}

export async function getCachedTtsBlob(cacheKey: string): Promise<Blob | null> {
  const result = await runTtsTx<Blob | null, null>(
    'readonly',
    null,
    (store) => store.get(cacheKey) as IDBRequest<Blob | null>
  )
  return result instanceof Blob ? result : null
}

export async function saveCachedTtsBlob(
  cacheKey: string,
  blob: Blob
): Promise<boolean> {
  const result = await runTtsTx<IDBValidKey, null>('readwrite', null, (store) =>
    store.put(blob, cacheKey)
  )
  return result !== null
}
