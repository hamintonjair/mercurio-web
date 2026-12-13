const DB_NAME = 'mercurio-offline-vault'
const DB_VERSION = 1
const RECORDS = 'records'
const META = 'meta'
const LEGACY_PIN_REQUIRED = 'LEGACY_OFFLINE_PIN_REQUIRED'

let dbPromise
let activeKey = null
let activeIdentity = null

function openDb() {
  if (!globalThis.indexedDB) return Promise.reject(new Error('Este navegador no permite almacenamiento offline.'))
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(RECORDS)) db.createObjectStore(RECORDS, { keyPath: 'id' })
        if (!db.objectStoreNames.contains(META)) db.createObjectStore(META, { keyPath: 'id' })
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error || new Error('No fue posible abrir el almacén offline.'))
      request.onblocked = () => reject(new Error('Cierra las otras pestañas de Mercurio para actualizar el almacén offline.'))
    })
  }
  return dbPromise
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function getRaw(storeName, id) {
  const db = await openDb()
  return requestResult(db.transaction(storeName, 'readonly').objectStore(storeName).get(id))
}

async function putRaw(storeName, value) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite')
    transaction.objectStore(storeName).put(value)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error || new Error('No fue posible guardar el caché offline.'))
    transaction.onabort = () => reject(transaction.error || new Error('Se canceló el guardado offline.'))
  })
}

async function listRaw(storeName, prefix = '') {
  const db = await openDb()
  const store = db.transaction(storeName, 'readonly').objectStore(storeName)
  const keys = await requestResult(store.getAllKeys())
  const matches = keys.filter((key) => String(key).startsWith(prefix))
  return Promise.all(matches.map((key) => requestResult(store.get(key))))
}

function toBase64(bytes) {
  let binary = ''
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte)
  return btoa(binary)
}

function fromBase64(value) {
  const binary = atob(value)
  return Uint8Array.from(binary, (character) => character.charCodeAt(0))
}

async function createDeviceKey() {
  return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

async function deriveLegacyKey(pin, salt) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 600_000, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

async function encrypt(value, key = activeKey) {
  if (!key) throw new Error('Desbloquea el modo offline para proteger los datos en este dispositivo.')
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const plaintext = new TextEncoder().encode(JSON.stringify(value))
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext)
  return { iv: toBase64(iv), ciphertext: toBase64(ciphertext) }
}

async function decrypt(envelope, key = activeKey) {
  if (!key || !envelope) return null
  const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(envelope.iv) }, key, fromBase64(envelope.ciphertext))
  return JSON.parse(new TextDecoder().decode(plaintext))
}

export async function offlineVaultExists() {
  return Boolean((await getRaw(META, 'device-key')) || (await getRaw(META, 'device-salt')))
}

export async function offlineVaultNeedsLegacyPin() {
  return Boolean((await getRaw(META, 'device-salt')) && !(await getRaw(META, 'device-key')))
}

export async function setupOfflineVault(user) {
  if (!user?.id || user?.app_metadata?.mercurio_access !== true) throw new Error('Solo una cuenta Mercurio habilitada puede activar el modo offline.')
  const existingKey = await getRaw(META, 'device-key')
  if (existingKey?.value) {
    activeKey = existingKey.value
    const existingIdentity = await decrypt(await getRaw(RECORDS, 'vault:identity'), activeKey).catch(() => null)
    if (existingIdentity?.id !== user.id) throw new Error('La copia offline de este dispositivo pertenece a otra cuenta.')
    activeIdentity = existingIdentity
    return existingIdentity
  }
  const legacyMeta = await getRaw(META, 'device-salt')
  if (legacyMeta) throw new Error('Esta copia offline necesita una migración única desde el acceso sin conexión.')
  const key = await createDeviceKey()
  const identity = {
    id: user.id,
    email: user.email || '',
    user_metadata: { full_name: user.user_metadata?.full_name || '' },
    app_metadata: {
      mercurio_access: user.app_metadata?.mercurio_access === true,
      mercurio_role: user.app_metadata?.mercurio_role || '',
      cod_mensa: user.app_metadata?.cod_mensa ?? null,
    },
  }
  await putRaw(RECORDS, { id: 'vault:identity', ...(await encrypt(identity, key)) })
  await putRaw(META, { id: 'device-key', value: key })
  activeKey = key
  activeIdentity = identity
  return identity
}

export async function unlockOfflineVault(legacyPin) {
  const deviceMeta = await getRaw(META, 'device-key')
  if (deviceMeta?.value) {
    const key = deviceMeta.value
    const identity = await decrypt(await getRaw(RECORDS, 'vault:identity'), key).catch(() => null)
    if (!identity?.id || identity.app_metadata?.mercurio_access !== true) throw new Error('La copia local no tiene una identidad Mercurio válida.')
    activeKey = key
    activeIdentity = identity
    return { user: identity, offline: true, access_token: null, refresh_token: null }
  }
  const meta = await getRaw(META, 'device-salt')
  if (!meta?.value) throw new Error('Este dispositivo todavía no tiene una copia offline.')
  if (!legacyPin) {
    const error = new Error('Esta copia fue creada con PIN. Necesitas ingresarlo una vez para convertirla al acceso offline sin PIN.')
    error.code = LEGACY_PIN_REQUIRED
    throw error
  }
  try {
    const oldKey = await deriveLegacyKey(legacyPin, fromBase64(meta.value))
    const identity = await decrypt(await getRaw(RECORDS, 'vault:identity'), oldKey)
    if (!identity?.id || identity.app_metadata?.mercurio_access !== true) throw new Error('invalid')
    const key = await createDeviceKey()
    await migrateRecords(oldKey, key)
    await putRaw(META, { id: 'device-key', value: key })
    await removeOfflineMeta('device-salt')
    activeKey = key
    activeIdentity = identity
    return { user: identity, offline: true, access_token: null, refresh_token: null }
  } catch {
    throw new Error('PIN incorrecto o no fue posible convertir la copia local. Los datos anteriores se conservaron.')
  }
}

async function migrateRecords(oldKey, newKey) {
  const existingStaging = await listRaw(RECORDS, 'migration:')
  if (existingStaging.length) {
    const db = await openDb()
    await new Promise((resolve) => {
      const transaction = db.transaction(RECORDS, 'readwrite')
      for (const { id } of existingStaging) transaction.objectStore(RECORDS).delete(id)
      transaction.oncomplete = resolve
      transaction.onerror = resolve
      transaction.onabort = resolve
    })
  }
  const records = (await listRaw(RECORDS)).filter(({ id }) => !String(id).startsWith('migration:'))
  const staged = []
  try {
    for (const { id, ...envelope } of records) {
      const value = await decrypt(envelope, oldKey)
      const next = { id: `migration:${id}`, ...(await encrypt(value, newKey)) }
      await putRaw(RECORDS, next)
      staged.push(next)
    }
    const db = await openDb()
    await new Promise((resolve, reject) => {
      const transaction = db.transaction([RECORDS, META], 'readwrite')
      const recordStore = transaction.objectStore(RECORDS)
      for (const { id, ...envelope } of staged) {
        const finalId = id.slice('migration:'.length)
        recordStore.put({ id: finalId, ...envelope })
        recordStore.delete(id)
      }
      transaction.objectStore(META).put({ id: 'device-key', value: newKey })
      transaction.objectStore(META).delete('device-salt')
      transaction.oncomplete = resolve
      transaction.onerror = () => reject(transaction.error || new Error('No fue posible confirmar la migración del caché.'))
      transaction.onabort = () => reject(transaction.error || new Error('Se canceló la migración del caché.'))
    })
  } catch (error) {
    const db = await openDb()
    await new Promise((resolve) => {
      const transaction = db.transaction(RECORDS, 'readwrite')
      const store = transaction.objectStore(RECORDS)
      for (const record of staged) store.delete(record.id)
      transaction.oncomplete = resolve
      transaction.onerror = resolve
      transaction.onabort = resolve
    })
    throw error
  }
}

async function removeOfflineMeta(id) {
  const db = await openDb()
  await new Promise((resolve, reject) => {
    const transaction = db.transaction(META, 'readwrite')
    transaction.objectStore(META).delete(id)
    transaction.oncomplete = resolve
    transaction.onerror = () => reject(transaction.error)
  })
}

export function lockOfflineVault() {
  activeKey = null
  activeIdentity = null
}

export function isOfflineVaultUnlocked() {
  return Boolean(activeKey && activeIdentity)
}

export function getUnlockedOfflineIdentity() {
  return activeIdentity
}

export async function saveOfflineValue(id, value) {
  await putRaw(RECORDS, { id, ...(await encrypt(value)) })
}

export async function readOfflineValue(id) {
  return decrypt(await getRaw(RECORDS, id))
}

export async function removeOfflineValue(id) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(RECORDS, 'readwrite')
    transaction.objectStore(RECORDS).delete(id)
    transaction.oncomplete = resolve
    transaction.onerror = () => reject(transaction.error)
  })
}

export const deleteOfflineValue = removeOfflineValue

export async function saveOfflineFile(bucket, path, blob) {
  if (!(blob instanceof Blob)) throw new Error('El archivo offline no es válido.')
  await saveOfflineValue(`file:${bucket}/${path}`, {
    base64: toBase64(await blob.arrayBuffer()),
    type: blob.type || 'application/octet-stream',
    size: blob.size,
  })
}

export async function readOfflineFile(bucket, path) {
  const stored = await readOfflineValue(`file:${bucket}/${path}`)
  if (!stored?.base64) return null
  return new Blob([fromBase64(stored.base64)], { type: stored.type || 'application/octet-stream' })
}

export async function listOfflineValues(prefix) {
  const records = await listRaw(RECORDS, prefix)
  return Promise.all(records.map(async ({ id, ...envelope }) => ({ id, value: await decrypt(envelope) })))
}

export async function getOfflineMeta(id) {
  return (await getRaw(META, id))?.value ?? null
}

export async function setOfflineMeta(id, value) {
  return putRaw(META, { id, value })
}

export async function clearOfflineVault() {
  const db = await openDb()
  await Promise.all([RECORDS, META].map((storeName) => new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite')
    transaction.objectStore(storeName).clear()
    transaction.oncomplete = resolve
    transaction.onerror = () => reject(transaction.error)
  })))
  lockOfflineVault()
}
