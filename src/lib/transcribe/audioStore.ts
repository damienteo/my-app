const DB_NAME = 'transcribe_audio_v1'
const STORE_NAME = 'clips'
const DB_VERSION = 1

function openClipsDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null)
  }

  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION)

      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME)
        }
      }

      request.onsuccess = () => resolve(request.result)
      request.onerror = () => resolve(null)
      request.onblocked = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

function runTransaction<T, F = T>(
  mode: IDBTransactionMode,
  fallback: F,
  executor: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T | F> {
  return openClipsDb().then((db) => {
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

export async function saveAudioClip(id: string, blob: Blob): Promise<boolean> {
  const result = await runTransaction<IDBValidKey, null>(
    'readwrite',
    null,
    (store) => store.put(blob, id)
  )
  return result !== null
}

export async function getAudioClip(id: string): Promise<Blob | null> {
  const result = await runTransaction<Blob | null>(
    'readonly',
    null,
    (store) => store.get(id) as IDBRequest<Blob | null>
  )
  return result instanceof Blob ? result : null
}

export async function deleteAudioClip(id: string): Promise<void> {
  await runTransaction<undefined>('readwrite', undefined, (store) =>
    store.delete(id)
  )
}

export async function clearAudioClips(): Promise<void> {
  await runTransaction<undefined>('readwrite', undefined, (store) =>
    store.clear()
  )
}
