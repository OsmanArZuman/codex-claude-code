import { initial, key, parseBackup, serialize, type Data } from './storage.ts'

export type Change = (current: Data) => Data
export type Save = (change: Change) => Promise<boolean>
const name = 'agent-academy'
const store = 'user'
const state = 'progress'
let connection: Promise<IDBDatabase> | undefined

function database() {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(name, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(store)
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      request.result.onversionchange = () => {
        request.result.close()
        connection = undefined
      }
      resolve(request.result)
    }
  }).catch(error => {
    connection = undefined
    throw error
  })
  return connection
}

async function transact(operate: (existing: string | undefined) => { data: Data; write: boolean }, mode: IDBTransactionMode) {
  const db = await database()
  return new Promise<Data>((resolve, reject) => {
    const transaction = db.transaction(store, mode)
    const table = transaction.objectStore(store)
    const get = table.get(state)
    let next: Data
    let failure: unknown
    get.onsuccess = () => {
      try {
        const { data, write } = operate(get.result)
        next = data
        if (write) table.put(serialize(data), state)
      } catch (error) {
        failure = error
        transaction.abort()
      }
    }
    transaction.onabort = () => reject(failure ?? transaction.error ?? new Error('Veri işlemi tamamlanamadı.'))
    transaction.oncomplete = () => resolve(next)
  })
}

function readLegacy() {
  const legacy = localStorage.getItem(key)
  return { data: legacy ? parseBackup(legacy) : initial(), found: legacy !== null }
}

export function loadData() {
  return transact(existing => {
    if (existing !== undefined) return { data: parseBackup(existing), write: false }
    const legacy = readLegacy()
    return { data: legacy.data, write: legacy.found }
  }, 'readwrite')
}

export function updateData(change: Change) {
  return transact(existing => {
    const current = existing === undefined ? readLegacy().data : parseBackup(existing)
    const data = change(current)
    return { data, write: data !== current || existing === undefined }
  }, 'readwrite')
}

export async function importData(json: string) {
  const data = parseBackup(json)
  return transact(() => ({ data, write: true }), 'readwrite')
}
