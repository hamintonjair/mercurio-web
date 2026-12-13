import { deleteOfflineValue, listOfflineValues, readOfflineFile, readOfflineValue, saveOfflineFile, saveOfflineValue, getOfflineMeta, setOfflineMeta } from './offlineVault.js'
import { offlineTableKey, readOfflineTable, syncOfflineDataset } from './offlineData.js'
import { saveOfflineRpcResponse } from './offlineTransport.js'
import { supabase } from './supabase.js'

const apiUrl = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const nativeFetch = globalThis.fetch.bind(globalThis)

export async function getOfflineOverview() {
  const queue = await listOfflineValues('queue:')
  const snapshot = await getOfflineMeta('last-snapshot')
  const blockedOperations = queue.filter(({ value }) => value && value.status !== 'pending').map(({ value }) => ({ id: value.id, name: value.name, kind: value.kind, status: value.status, message: value.message || '' }))
  return { pending: queue.filter(({ value }) => value && value.status === 'pending').length, blocked: blockedOperations.length, blockedOperations, snapshot }
}

export async function resolveQueuedOperation(id, resolution) {
  const key = `queue:${id}`
  const operation = await readOfflineValue(key)
  if (!operation || operation.status === 'pending') return false
  if (resolution === 'retry') {
    operation.status = 'pending'
    operation.message = ''
    operation.statusCode = null
    await saveOfflineValue(key, operation)
  } else if (resolution === 'applied') {
    await deleteOfflineValue(key)
  } else {
    return false
  }
  window.dispatchEvent(new CustomEvent('mercurio-offline-queue'))
  return true
}

export async function synchronizeMercurio(session, onProgress = () => {}) {
  if (!navigator.onLine) throw new Error('Conéctate a internet para iniciar la sincronización.')
  if (!session?.access_token || session.offline) throw new Error('Vuelve a iniciar sesión en línea para sincronizar los cambios.')

  const pending = (await listOfflineValues('queue:')).map((item) => item.value).filter(Boolean).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  let sent = 0
  for (const operation of pending) {
    if (operation.status !== 'pending') break
    operation.status = 'sending'
    await saveOfflineValue(`queue:${operation.id}`, operation)
    onProgress({ phase: 'changes', sent, total: pending.length, operation })

    const isRpc = operation.kind === 'rpc'
    const isStorage = operation.kind === 'storage'
    let search = operation.search || ''
    let requestBody = operation.body
    let requestPrefer = operation.prefer || 'return=minimal'
    let requestAccept = operation.accept || 'application/json'
    if (!isRpc && !isStorage && operation.method === 'POST' && operation.tempKeys?.length) {
      const rows = Array.isArray(requestBody) ? requestBody : requestBody ? [requestBody] : []
      requestBody = rows.map((row) => {
        const next = { ...row }
        for (const { column, value } of operation.tempKeys) if (String(next[column]) === String(value)) delete next[column]
        return next
      })
      if (!Array.isArray(operation.body)) requestBody = requestBody[0]
      const query = new URLSearchParams(search)
      query.set('select', '*')
      search = `?${query.toString()}`
      requestPrefer = 'return=representation'
      requestAccept = 'application/json'
    }
    const path = isStorage
      ? `/storage/v1/object/${encodeURIComponent(operation.bucket)}/${operation.filePath.split('/').map(encodeURIComponent).join('/')}`
      : isRpc
      ? `/rest/v1/rpc/${encodeURIComponent(operation.name)}`
      : `/rest/v1/${encodeURIComponent(operation.name)}${search}`
    const headers = new Headers({ apikey: publishableKey, Authorization: `Bearer ${session.access_token}` })
    if (!isStorage) {
      headers.set('Content-Type', operation.contentType || 'application/json')
      headers.set('Prefer', requestPrefer)
      headers.set('Accept', requestAccept)
    } else {
      for (const [name, value] of operation.headers || []) headers.set(name, value)
    }
    if (!isStorage && operation.schema && operation.schema !== 'public') {
      headers.set(isRpc ? 'Content-Profile' : 'Content-Profile', operation.schema)
      if (!isRpc) headers.set('Accept-Profile', operation.schema)
    }
    let response
    try {
      if (isStorage) {
        const form = new FormData()
        for (const part of operation.body || []) {
          if (part.file?.key) {
            const blob = await readOfflineFile(operation.bucket, operation.filePath)
            if (!blob) throw new Error('Falta el archivo cifrado en la cola offline.')
            const file = typeof File !== 'undefined' ? new File([blob], part.file.filename || 'archivo', { type: blob.type }) : blob
            form.append(part.name, file)
          } else if (part.file?.base64) {
            const blob = new Blob([decodeBase64(part.file.base64)], { type: part.file.type || 'application/octet-stream' })
            const file = typeof File !== 'undefined' ? new File([blob], part.file.filename || 'archivo', { type: blob.type }) : blob
            form.append(part.name, file)
          } else if (part.value != null) form.append(part.name, part.value)
        }
        requestBody = form
      }
      response = await nativeFetch(new URL(path, apiUrl), {
        method: operation.method,
        headers,
        body: requestBody == null ? undefined : isStorage ? requestBody : JSON.stringify(requestBody),
        cache: 'no-store',
      })
    } catch {
      operation.status = 'uncertain'
      operation.message = 'La conexión se interrumpió durante el envío; requiere revisión antes de reintentar.'
      await saveOfflineValue(`queue:${operation.id}`, operation)
      break
    }
    if (!response.ok) {
      operation.status = response.status >= 500 ? 'uncertain' : 'rejected'
      operation.statusCode = response.status
      operation.message = (await response.text()).slice(0, 500) || `Supabase respondió ${response.status}.`
      await saveOfflineValue(`queue:${operation.id}`, operation)
      if (response.status < 500 && !isRpc && operation.rollback) await rollbackOfflineMutation(operation)
      break
    }
    if (!isRpc && !isStorage && operation.method === 'POST' && operation.tempKeys?.length) {
      const committed = await response.clone().json().catch(() => null)
      const first = Array.isArray(committed) ? committed[0] : committed
      if (first) await reconcileTemporaryIds(operation, Array.isArray(committed) ? committed : [first])
    }
    await deleteOfflineValue(`queue:${operation.id}`)
    window.dispatchEvent(new CustomEvent('mercurio-offline-queue'))
    sent += 1
  }

  const snapshot = await syncOfflineDataset(session, onProgress)
  const attachments = await cacheProofFiles(session, onProgress)
  snapshot.attachments = attachments.cached
  snapshot.attachmentErrors = attachments.skipped
  await setOfflineMeta('last-snapshot', snapshot)
  await primeOfflineReadFunctions(session)
  const remaining = (await listOfflineValues('queue:')).map(({ value }) => value).filter(Boolean)
  return {
    sent,
    queued: remaining.filter((operation) => operation.status === 'pending').length,
    blocked: remaining.filter((operation) => operation.status !== 'pending').length,
    snapshot,
  }
}

async function cacheProofFiles(session, onProgress) {
  if (!supabase) return { cached: 0, skipped: 0 }
  const guides = await readOfflineTable('legacy', 'principal')
  const paths = [...new Set((guides || []).flatMap((row) => [row.imagen, row.imagen2]).filter((path) => typeof path === 'string' && path && !/^https?:\/\//i.test(path)))]
  let cached = 0
  let skipped = 0
  for (let index = 0; index < paths.length; index += 1) {
    const path = paths[index]
    if (await readOfflineFile('mercurio-pod', path)) { cached += 1; continue }
    const { data, error } = await supabase.storage.from('mercurio-pod').createSignedUrl(path, 120).catch(() => ({ data: null, error: true }))
    if (error || !data?.signedUrl) { skipped += 1; continue }
    const response = await nativeFetch(data.signedUrl).catch(() => null)
    if (!response?.ok) { skipped += 1; continue }
    await saveOfflineFile('mercurio-pod', path, await response.blob())
    cached += 1
    onProgress({ phase: 'files', completed: index + 1, total: paths.length, cached })
  }
  return { cached, skipped }
}

function decodeBase64(value) {
  const binary = atob(value)
  return Uint8Array.from(binary, (character) => character.charCodeAt(0))
}

async function primeOfflineReadFunctions(session) {
  for (const name of ['mercurio_dashboard_legado', 'mercurio_listar_usuarios_web', 'mercurio_mis_entregas']) {
    const response = await nativeFetch(new URL(`/rest/v1/rpc/${name}`, apiUrl), {
      method: 'POST',
      headers: {
        apikey: publishableKey,
        Authorization: `Bearer ${session.access_token}`,
        'Content-Type': 'application/json',
        'Content-Profile': 'public',
      },
      body: '{}',
      cache: 'no-store',
    }).catch(() => null)
    if (response?.ok) {
      const value = await response.json().catch(() => null)
      await saveOfflineRpcResponse(name, {}, value)
    }
  }
}

async function rollbackOfflineMutation(operation) {
  const cacheKey = offlineTableKey(operation.schema, operation.name)
  const rows = await readOfflineValue(cacheKey)
  if (!Array.isArray(rows)) return
  const key = operation.name === 'principal' ? 'guia' : null
  const identityKey = key || ({ tbl_clientes: 'codigo_cliente', tbl_municipios: 'codigo_dane', tbl_ordenes: 'remision', productos: 'codigo', destinatario_retorno: 'nombre' })[operation.name] || 'id'
  if (operation.method === 'PATCH') {
    const previous = new Map(operation.rollback.map((row) => [String(row[identityKey]), row]))
    await saveOfflineValue(cacheKey, rows.map((row) => previous.get(String(row[identityKey])) || row))
  } else if (operation.method === 'DELETE') {
    const existing = new Set(rows.map((row) => String(row[identityKey])))
    await saveOfflineValue(cacheKey, [...rows, ...operation.rollback.filter((row) => !existing.has(String(row[identityKey])))])
  } else if (operation.method === 'POST') {
    await saveOfflineValue(cacheKey, rows.filter((row) => row.__mercurio_pending !== operation.id))
  }
}

async function reconcileTemporaryIds(operation, committedRows) {
  const cacheKey = offlineTableKey(operation.schema, operation.name)
  const rows = await readOfflineValue(cacheKey)
  if (!Array.isArray(rows)) return
  const mappings = operation.tempKeys.map((item, index) => ({ ...item, serverId: committedRows[index]?.[item.column] })).filter((item) => item.serverId !== undefined)
  if (!mappings.length) return
  await saveOfflineValue(cacheKey, rows.map((row) => {
    const mapping = mappings.find((item) => String(row[item.column]) === String(item.value))
    return mapping ? { ...committedRows[mappings.indexOf(mapping)] } : row
  }))
  const queued = await listOfflineValues('queue:')
  for (const { id, value } of queued) {
    if (!value || value.id === operation.id || value.status !== 'pending') continue
    let next = { ...value }
    for (const mapping of mappings) {
      next = { ...next, body: replaceValue(next.body, mapping.value, mapping.serverId) }
      const url = new URL(`https://offline.invalid/${next.name || ''}${next.search || ''}`)
      for (const [key, item] of url.searchParams.entries()) {
        const replaced = item.replace(`.${mapping.value}`, `.${mapping.serverId}`).replace(`,${mapping.value}`, `,${mapping.serverId}`)
        if (replaced !== item) url.searchParams.set(key, replaced)
      }
      next.search = url.search
    }
    await saveOfflineValue(id, next)
  }
}

function replaceValue(value, from, to) {
  if (Array.isArray(value)) return value.map((item) => replaceValue(item, from, to))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, replaceValue(item, from, to)]))
  return String(value) === String(from) ? to : value
}
