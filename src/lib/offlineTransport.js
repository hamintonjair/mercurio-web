import {
  isOfflineVaultUnlocked,
  readOfflineFile,
  readOfflineValue,
  saveOfflineValue,
  saveOfflineFile,
} from './offlineVault.js'
import { offlineTableKey } from './offlineData.js'

const READ_ONLY_RPCS = new Set([
  'mercurio_dashboard_legado', 'mercurio_informe_operativo', 'mercurio_listar_usuarios_web',
  'mercurio_mis_entregas', 'mercurio_preliquidar_factura', 'mercurio_preliquidar_nomina',
])

const WRITE_RPCS = new Set([
  'mercurio_actualizar_acceso_usuario', 'mercurio_aplicar_tarifa_guias', 'mercurio_cambiar_estado_guia',
  'mercurio_cargar_base_guias', 'mercurio_cargar_guia', 'mercurio_cerrar_retorno_fisico',
  'mercurio_crear_usuario_web', 'mercurio_despachar_lote', 'mercurio_distribucion_bloque',
  'mercurio_editar_usuario_web', 'mercurio_eliminar_usuario_web', 'mercurio_facturar_orden',
  'mercurio_generar_factura', 'mercurio_generar_nomina', 'mercurio_ingresar_guia',
  'mercurio_mensajero_registrar_gestion', 'mercurio_registrar_entrega', 'mercurio_zonificar_guias',
])

const PRIMARY_KEYS = {
  acciones: 'id', actualizacion_terreno: 'guia', cargue: 'id', gestion: 'id', mensajero: 'cod_mensa',
  pistoleo: 'id', principal: 'guia', reimprimir_guias: 'id', tbl_agencias: 'id',
  tbl_agencias_usuarios: 'id', tbl_automaticos: 'id', tbl_clientes: 'codigo_cliente',
  tbl_clientes_precios: 'id', tbl_clientes_tarifas: 'id', tbl_consecutivos: 'id',
  tbl_correo_automatico: 'id', tbl_costos_fijos: 'id', tbl_datos_empresa: 'id', tbl_facturas: 'id',
  tbl_facturas_detalle: 'id', tbl_motivos: 'id', tbl_municipios: 'id',
  tbl_municipios_homologacion: 'id', tbl_nomina: 'id', tbl_numeros_guias: 'guia', tbl_ordenes: 'remision',
  tbl_ordenes_productos: 'id', tbl_pistoleo_actualizaciones: 'guia', tbl_sincronizacion_cali: 'id',
  tbl_telemercadeo: 'llamada', tbl_telemercadeo_acciones: 'id', tbl_usuarios_permisos: 'usuario',
  tbl_variables: 'id', tbl_zonas: 'id', telecomcel: 'provee', telecomcel2: 'id', tmp_bd: 'guia',
  zonificacion: 'id',
  tbl_despacho_destinatarios: 'id', tbl_despacho_pistoleo: 'id', tbl_despacho: 'id',
  tbl_cargue_planillado: 'id', descargue: 'id', destinatario_retorno: 'nombre',
  documento_devolucion: 'documento', productos: 'codigo', retorno_fisicos: 'id', profiles: 'id',
}

const GENERATED_KEYS = {
  acciones: 'id', cargue: 'id', gestion: 'id', mensajero: 'cod_mensa', pistoleo: 'id',
  reimprimir_guias: 'id', tbl_agencias: 'id', tbl_agencias_usuarios: 'id', tbl_automaticos: 'id',
  tbl_clientes: 'codigo_cliente', tbl_clientes_precios: 'id', tbl_clientes_tarifas: 'id',
  tbl_consecutivos: 'id', tbl_correo_automatico: 'id', tbl_costos_fijos: 'id', tbl_facturas: 'id',
  tbl_facturas_detalle: 'id', tbl_motivos: 'id', tbl_municipios: 'id', tbl_municipios_homologacion: 'id',
  tbl_nomina: 'id', tbl_numeros_guias: 'guia', tbl_ordenes: 'remision', tbl_ordenes_productos: 'id',
  tbl_sincronizacion_cali: 'id', tbl_telemercadeo: 'llamada', tbl_telemercadeo_acciones: 'id',
  tbl_variables: 'id', tbl_zonas: 'id', telecomcel2: 'id', zonificacion: 'id',
  tbl_despacho_destinatarios: 'id', tbl_despacho_pistoleo: 'id', tbl_despacho: 'id',
  tbl_cargue_planillado: 'id', descargue: 'id', documento_devolucion: 'documento', retorno_fisicos: 'id',
}

function jsonResponse(value, status = 200, headers = {}) {
  return new Response(value === undefined ? null : JSON.stringify(value), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers },
  })
}

function rpcCacheKey(name, body) {
  return `rpc:${name}:${JSON.stringify(body ?? null)}`
}

export async function saveOfflineRpcResponse(name, args, value) {
  if (READ_ONLY_RPCS.has(name)) await saveOfflineValue(rpcCacheKey(name, args), value)
}

function parseValue(value) {
  if (value === 'null') return null
  if (value === 'true') return true
  if (value === 'false') return false
  if (/^-?\d+(\.\d+)?$/.test(value)) return Number(value)
  if (value.startsWith('"') && value.endsWith('"')) return value.slice(1, -1).replaceAll('\\"', '"')
  return value
}

function matchesOperator(actual, operator, expected) {
  if (operator === 'is') return expected === 'null' ? actual == null : String(actual) === expected
  if (operator === 'not.is') return expected === 'null' ? actual != null : String(actual) !== expected
  if (operator === 'in') return expected.slice(1, -1).split(',').map((value) => parseValue(value.replace(/^"|"$/g, ''))).some((item) => String(actual) === String(item))
  if (operator === 'not.eq') return String(actual) !== String(parseValue(expected))
  if (operator === 'neq') return String(actual) !== String(parseValue(expected))
  if (operator === 'eq') return String(actual) === String(parseValue(expected))
  if (operator === 'gt') return actual > parseValue(expected)
  if (operator === 'gte') return actual >= parseValue(expected)
  if (operator === 'lt') return actual < parseValue(expected)
  if (operator === 'lte') return actual <= parseValue(expected)
  if (operator === 'like' || operator === 'ilike') {
    const escaped = expected.replace(/[.+^${}()|[\]\\]/g, '\\$&').replaceAll('%', '.*').replaceAll('_', '.')
    return new RegExp(`^${escaped}$`, operator === 'ilike' ? 'i' : '').test(String(actual ?? ''))
  }
  return false
}

function applyOfflineQuery(request, sourceRows) {
  const url = new URL(request.url)
  const params = url.searchParams
  let rows = [...(sourceRows || [])]
  for (const [column, expression] of params.entries()) {
    if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(column) || column === 'or') continue
    const match = /^(not\.)?(eq|neq|gt|gte|lt|lte|is|like|ilike|in)\.(.*)$/.exec(expression)
    if (!match) return null
    const operator = `${match[1] || ''}${match[2]}`
    const expected = match[3]
    rows = rows.filter((row) => matchesOperator(row[column], operator, expected))
  }
  const orExpression = params.get('or')
  if (orExpression?.startsWith('(') && orExpression.endsWith(')')) {
    const alternatives = orExpression.slice(1, -1).split(',').map((item) => {
      const match = /^([^.]*)\.(eq|neq|gt|gte|lt|lte|is|like|ilike)\.(.*)$/.exec(item)
      return match && ((row) => matchesOperator(row[match[1]], match[2], match[3]))
    }).filter(Boolean)
    if (!alternatives.length) return null
    rows = rows.filter((row) => alternatives.some((match) => match(row)))
  } else if (orExpression) {
    return null
  }
  const order = params.get('order')
  if (order) {
    const [column, direction = 'asc', nulls = ''] = order.split(',')[0].split('.')
    rows.sort((a, b) => {
      if (a[column] == null || b[column] == null) return a[column] == null && b[column] == null ? 0 : a[column] == null ? (nulls === 'nullsfirst' ? -1 : 1) : (nulls === 'nullsfirst' ? 1 : -1)
      const compared = a[column] > b[column] ? 1 : a[column] < b[column] ? -1 : 0
      return direction === 'desc' ? -compared : compared
    })
  }
  const explicitRange = request.headers.get('Range')
  const range = explicitRange?.match(/(\d+)-(\d+)/)
  const offset = range ? Number(range[1]) : Number(params.get('offset') || 0)
  const limit = range ? Number(range[2]) - offset + 1 : Number(params.get('limit') || rows.length)
  rows = rows.slice(offset, offset + Math.max(0, limit))

  const selection = params.get('select')
  if (selection && selection !== '*' && !selection.includes('(') && !selection.includes(':')) {
    const columns = selection.split(',').map((column) => column.trim()).filter(Boolean)
    if (columns.length) rows = rows.map((row) => Object.fromEntries(columns.filter((column) => column in row).map((column) => [column, row[column]])))
  }
  return rows
}

function responseForOfflineRows(request, rows) {
  const singular = request.headers.get('Accept')?.includes('application/vnd.pgrst.object+json')
  if (singular) {
    if (rows.length !== 1) {
      return jsonResponse({ code: 'PGRST116', details: `The result contains ${rows.length} rows`, hint: null, message: 'JSON object requested, multiple (or no) rows returned' }, 406)
    }
    return jsonResponse(rows[0], 200, { 'Content-Range': '0-0/*' })
  }
  if (request.method === 'HEAD') return new Response(null, { status: 200, headers: { 'Content-Range': `0-${Math.max(0, rows.length - 1)}/*` } })
  return jsonResponse(rows, 200, { 'Content-Range': `0-${Math.max(0, rows.length - 1)}/*` })
}

function extractRequest(request) {
  const url = new URL(request.url)
  const rpc = url.pathname.match(/\/rest\/v1\/rpc\/([^/]+)$/)
  if (rpc) return { kind: 'rpc', name: decodeURIComponent(rpc[1]), url, schema: request.headers.get('Content-Profile') || 'public' }
  const storage = url.pathname.match(/\/storage\/v1\/object\/(sign\/)?([^/]+)\/(.+)$/)
  if (storage) return { kind: 'storage', action: storage[1] ? 'sign' : 'upload', bucket: decodeURIComponent(storage[2]), filePath: storage[3].split('/').map(decodeURIComponent).join('/'), url, schema: 'storage' }
  const table = url.pathname.match(/\/rest\/v1\/([^/]+)$/)
  if (table) return { kind: 'table', name: decodeURIComponent(table[1]), url, schema: request.headers.get(request.method === 'GET' || request.method === 'HEAD' ? 'Accept-Profile' : 'Content-Profile') || 'public' }
  return null
}

async function saveOnlineResponse(request, endpoint, response) {
  if (!isOfflineVaultUnlocked()) return
  if (endpoint.kind === 'storage' && endpoint.action === 'upload' && ['POST', 'PUT'].includes(request.method)) {
    const parts = await readStorageParts(request)
    const file = parts.find((part) => part.file)?.file
    if (file) await saveOfflineFile(endpoint.bucket, endpoint.filePath, file)
    return
  }
  const body = await response.clone().json().catch(() => null)
  if (endpoint.kind === 'rpc') {
    if (READ_ONLY_RPCS.has(endpoint.name)) await saveOfflineValue(rpcCacheKey(endpoint.name, await request.clone().json().catch(() => null)), body)
    return
  }
  if (request.method === 'GET' && Array.isArray(body)) {
    const queryKey = `${offlineTableKey(endpoint.schema, endpoint.name)}:query:${endpoint.url.search}`
    await saveOfflineValue(queryKey, body)
  }
}

async function readStorageParts(request) {
  const contentType = request.headers.get('Content-Type') || ''
  if (contentType.toLowerCase().startsWith('multipart/form-data')) {
    const form = await request.clone().formData()
    const parts = []
    for (const [name, value] of form.entries()) {
      if (typeof value === 'string') parts.push({ name, value })
      else parts.push({ name, file: { base64: toBase64(await value.arrayBuffer()), type: value.type, filename: value.name || 'archivo' } })
    }
    return parts
  }
  const blob = await request.clone().blob()
  return [{ name: '', file: { base64: toBase64(await blob.arrayBuffer()), type: blob.type || contentType || 'application/octet-stream', filename: 'archivo' } }]
}

function toBase64(buffer) {
  let binary = ''
  for (const byte of new Uint8Array(buffer)) binary += String.fromCharCode(byte)
  return btoa(binary)
}

async function readOfflineRequest(request, endpoint) {
  if (endpoint.kind === 'storage' && endpoint.action === 'sign') {
    const file = await readOfflineFile(endpoint.bucket, endpoint.filePath)
    if (!file) return jsonResponse({ message: 'Este soporte no está descargado en el dispositivo.' }, 503)
    return jsonResponse({ signedURL: URL.createObjectURL(file), path: endpoint.filePath, token: 'offline' })
  }
  if (endpoint.kind === 'rpc' && READ_ONLY_RPCS.has(endpoint.name)) {
    const args = await request.clone().json().catch(() => null)
    const cached = await readOfflineValue(rpcCacheKey(endpoint.name, args))
    if (cached !== null) return jsonResponse(cached)
  }
  if (endpoint.kind !== 'table') return jsonResponse({ message: 'Esta consulta requiere conexión a internet.' }, 503)
  const rows = await readOfflineValue(offlineTableKey(endpoint.schema, endpoint.name))
  if (Array.isArray(rows)) {
    const result = applyOfflineQuery(request, rows)
    return result ? responseForOfflineRows(request, result) : jsonResponse({ message: 'Esta consulta contiene filtros que requieren conexión a internet.' }, 503)
  }
  const queryKey = `${offlineTableKey(endpoint.schema, endpoint.name)}:query:${endpoint.url.search}`
  const exact = await readOfflineValue(queryKey)
  if (Array.isArray(exact)) return responseForOfflineRows(request, exact)
  return jsonResponse({ message: `No hay datos offline descargados para ${endpoint.schema}.${endpoint.name}.` }, 503)
}

function parseMutationBody(text) {
  if (!text) return null
  try { return JSON.parse(text) } catch { return text }
}

function assignTemporaryKeys(endpoint, body) {
  if (endpoint.kind !== 'table' || endpoint.schema !== 'legacy' && endpoint.schema !== 'public') return { body, tempKeys: [] }
  const key = GENERATED_KEYS[endpoint.name]
  if (!key) return { body, tempKeys: [] }
  const rows = Array.isArray(body) ? body : body ? [body] : []
  const tempKeys = []
  const prepared = rows.map((row) => {
    if (row[key] !== undefined && row[key] !== null) return row
    const value = -(Date.now() + tempKeys.length)
    tempKeys.push({ column: key, value })
    return { ...row, [key]: value }
  })
  return { body: Array.isArray(body) ? prepared : prepared[0] || body, tempKeys }
}

function offlineMutationResponse(request, endpoint, body, pendingId) {
  if (request.method === 'DELETE' || !request.headers.get('Prefer')?.includes('return=representation')) return new Response(null, { status: 204 })
  if (endpoint.kind === 'rpc') return jsonResponse(null)
  const rows = Array.isArray(body) ? body : body ? [body] : []
  const prepared = rows.map((row, index) => ({
    ...row,
    __mercurio_pending: pendingId,
  }))
  const singular = request.headers.get('Accept')?.includes('application/vnd.pgrst.object+json')
  if (singular) return jsonResponse(prepared[0] || null, 201)
  return jsonResponse(prepared, 201)
}

export function createOfflineFetch(nativeFetch = globalThis.fetch.bind(globalThis)) {
  return async function offlineAwareFetch(input, init) {
    const request = new Request(input, init)
    const endpoint = extractRequest(request)
    if (!endpoint) return nativeFetch(request)

    try {
      const response = await nativeFetch(request.clone())
      if (response.ok) await saveOnlineResponse(request, endpoint, response).catch(() => {})
      return response
    } catch (networkError) {
      if (!isOfflineVaultUnlocked()) throw networkError
      if (endpoint.kind === 'storage') {
        if (endpoint.action !== 'upload' || !['POST', 'PUT'].includes(request.method)) throw networkError
        const parts = await readStorageParts(request)
        const filePart = parts.find((part) => part.file)?.file
        if (!filePart) return jsonResponse({ message: 'No se encontró el archivo para guardar offline.' }, 400)
        if (filePart.base64.length > 14_000_000) return jsonResponse({ message: 'El archivo es demasiado grande para guardarlo en la cola offline.' }, 413)
        const file = new Blob([fromBase64(filePart.base64)], { type: filePart.type || 'application/octet-stream' })
        await saveOfflineFile(endpoint.bucket, endpoint.filePath, file)
        const pendingId = crypto.randomUUID()
        const operation = {
          id: pendingId,
          createdAt: new Date().toISOString(),
          status: 'pending',
          kind: 'storage',
          bucket: endpoint.bucket,
          filePath: endpoint.filePath,
          method: request.method,
          body: parts.map((part) => part.file ? { name: part.name, file: { key: `file:${endpoint.bucket}/${endpoint.filePath}`, filename: part.file.filename } } : part),
          contentType: request.headers.get('Content-Type') || '',
          headers: ['x-upsert', 'cache-control', 'content-encoding', 'x-metadata'].map((name) => [name, request.headers.get(name)]).filter(([, value]) => value),
        }
        await saveOfflineValue(`queue:${pendingId}`, operation)
        window.dispatchEvent(new CustomEvent('mercurio-offline-queue'))
        return jsonResponse({ Key: `${endpoint.bucket}/${endpoint.filePath}`, Id: pendingId })
      }
      if (request.method === 'GET' || request.method === 'HEAD') return readOfflineRequest(request, endpoint)

      const bodyText = await request.clone().text()
      const rawBody = parseMutationBody(bodyText)
      if (endpoint.kind === 'rpc' && !WRITE_RPCS.has(endpoint.name)) {
        return jsonResponse({ message: `La operación ${endpoint.name} no está habilitada para cola offline.` }, 503)
      }
      const pendingId = crypto.randomUUID()
      const { body, tempKeys } = request.method === 'POST' ? assignTemporaryKeys(endpoint, rawBody) : { body: rawBody, tempKeys: [] }
      const operation = {
        id: pendingId,
        createdAt: new Date().toISOString(),
        status: 'pending',
        kind: endpoint.kind,
        name: endpoint.name,
        schema: endpoint.schema,
        method: request.method,
        search: endpoint.url.search,
        body,
        tempKeys,
        contentType: request.headers.get('Content-Type') || 'application/json',
        prefer: request.headers.get('Prefer') || '',
        accept: request.headers.get('Accept') || 'application/json',
      }
      let cacheContext = null
      if (endpoint.kind === 'table') {
        const cacheKey = offlineTableKey(endpoint.schema, endpoint.name)
        const cached = await readOfflineValue(cacheKey)
        if (Array.isArray(cached)) {
          const affected = applyOfflineQuery(new Request(request.url, { method: 'GET', headers: request.headers }), cached)
          if (affected) {
            if (request.method === 'PATCH' || request.method === 'DELETE') operation.rollback = affected
            cacheContext = { cacheKey, cached, affected }
          }
        }
      }
      await saveOfflineValue(`queue:${pendingId}`, operation)
      window.dispatchEvent(new CustomEvent('mercurio-offline-queue'))
      if (cacheContext) {
        const { cacheKey, cached, affected } = cacheContext
          if (request.method === 'POST') {
            const additions = (Array.isArray(body) ? body : body ? [body] : []).map((row) => ({
              ...row,
              __mercurio_pending: pendingId,
            }))
            await saveOfflineValue(cacheKey, [...cached, ...additions])
          } else if (request.method === 'PATCH') {
            const changed = affected.map((row) => ({ ...row, ...body, __mercurio_pending: pendingId }))
            const identities = new Set(affected.map((row) => JSON.stringify(row[PRIMARY_KEYS[endpoint.name]])))
            await saveOfflineValue(cacheKey, cached.map((row) => identities.has(JSON.stringify(row[PRIMARY_KEYS[endpoint.name]])) ? changed.shift() || row : row))
          } else if (request.method === 'DELETE') {
            await saveOfflineValue(cacheKey, cached.filter((row) => !affected.some((item) => String(item[PRIMARY_KEYS[endpoint.name]]) === String(row[PRIMARY_KEYS[endpoint.name]]))))
          }
      }
      return offlineMutationResponse(request, endpoint, body, pendingId)
    }
  }
}
