/* Archivio sul telefono (IndexedDB "viaggi"): `kv` per lo stato, `outbox` per le modifiche da inviare, una riga ciascuna.
   Se non si può usare (navigazione privata, memoria piena) le letture sono vuote e le scritture rispondono false. */
let db: Promise<IDBDatabase> | null = null, works = false
const open = () => (db ||= new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('viaggi', 1)
  r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('outbox', { autoIncrement: true }) }
  r.onsuccess = () => { r.result.onclose = () => { db = null }; works = true; ok(r.result) }
  r.onerror = () => no(r.error)
}).catch((e) => { db = null; throw e }))

async function run<T>(store: 'kv' | 'outbox', mode: IDBTransactionMode, job: (s: IDBObjectStore) => IDBRequest<T>[], retry = true): Promise<T[]> {
  try {
    const d = await open()
    return await new Promise<T[]>((ok, no) => {
      const t = d.transaction(store, mode), rs = job(t.objectStore(store))
      t.oncomplete = () => ok(rs.map((r) => r.result)); t.onabort = t.onerror = () => no(t.error)
    })
  } catch (e) {
    if (retry && (e as Error)?.name !== 'QuotaExceededError') { db = null; return run(store, mode, job, false) } // iOS chiude l'archivio quando l'app dorme: si riapre, una volta
    throw e
  }
}

export const kv = {
  get: async <T>(key: string): Promise<T | undefined> => { try { return (await run('kv', 'readonly', (s) => [s.get(key)]))[0] as T } catch { return undefined } },
  set: async (key: string, value: unknown) => { try { await run<any>('kv', 'readwrite', (s) => [value == null ? s.delete(key) : s.put(value, key)]); return true } catch { return false } },
  clear: async () => { try { await run<any>('kv', 'readwrite', (s) => [s.clear()]) } catch {} },
}

export type Change = { key: IDBValidKey; fn: string; args: Record<string, unknown> }
export const outbox = {
  /* Se l'archivio c'è ma non risponde, è un errore: una coda illeggibile non è una coda vuota. */
  all: async (): Promise<Change[]> => {
    try { const [keys, rows] = await run<any>('outbox', 'readonly', (s) => [s.getAllKeys(), s.getAll()]); return keys.map((key: IDBValidKey, i: number) => ({ key, ...rows[i] })) } catch (e) { if (works) throw e; return [] }
  },
  add: (fn: string, args: object) => outbox.addAll([{ fn, args }]),
  /* Tutte o nessuna. */
  addAll: async (rows: { fn: string; args: object }[]) => { try { await run<any>('outbox', 'readwrite', (s) => rows.map((r) => s.add(r))); return true } catch { return false } },
  del: async (key: IDBValidKey) => { try { await run<any>('outbox', 'readwrite', (s) => [s.delete(key)]); return true } catch { return false } },
}
