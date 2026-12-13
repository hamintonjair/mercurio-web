import { saveOfflineValue, readOfflineValue, setOfflineMeta } from './offlineVault.js'

const apiUrl = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const PAGE_SIZE = 500

// Mirrors the live legacy schema. RLS still decides which rows a signed-in
// person can download; credential tables are intentionally excluded.
export const OFFLINE_TABLES = [
  ...[
    'acciones', 'actualizacion_terreno', 'cargue', 'gestion', 'mensajero', 'pistoleo', 'principal',
    'reimprimir_guias', 'tbl_agencias', 'tbl_agencias_usuarios', 'tbl_automaticos', 'tbl_clientes',
    'tbl_clientes_precios', 'tbl_clientes_tarifas', 'tbl_consecutivos', 'tbl_correo_automatico',
    'tbl_costos_fijos', 'tbl_datos_empresa', 'tbl_facturas', 'tbl_facturas_detalle', 'tbl_motivos',
    'tbl_municipios', 'tbl_municipios_homologacion', 'tbl_nomina', 'tbl_numeros_guias',
    'tbl_ordenes', 'tbl_ordenes_productos', 'tbl_pistoleo_actualizaciones', 'tbl_sincronizacion_cali',
    'tbl_telemercadeo', 'tbl_telemercadeo_acciones', 'tbl_usuarios_permisos', 'tbl_variables',
    'tbl_zonas', 'telecomcel', 'telecomcel2', 'tmp_bd', 'tmp_incongruencias', 'tmp_munizon',
    'tmp_nomina', 'zonificacion', 'tbl_despacho_destinatarios', 'tbl_despacho_pistoleo', 'tbl_despacho',
    'tbl_cargue_planillado', 'descargue', 'destinatario_retorno', 'documento_devolucion', 'productos',
    'retorno_fisicos', 'web_users',
  ].map((table) => ({ schema: 'legacy', table })),
  { schema: 'public', table: 'profiles' },
]

export function offlineTableKey(schema, table) {
  return `table:${schema}.${table}`
}

export async function readOfflineTable(schema, table) {
  return readOfflineValue(offlineTableKey(schema, table))
}

export async function syncOfflineDataset(session, onProgress = () => {}) {
  if (!apiUrl || !publishableKey || !session?.access_token || session.offline) {
    throw new Error('Inicia sesión con internet para descargar los datos permitidos a este dispositivo.')
  }
  let completed = 0
  let totalRows = 0
  let skipped = 0
  const skippedTables = []
  for (const { schema, table } of OFFLINE_TABLES) {
    const rows = []
    let offset = 0
    let tableComplete = true
    while (true) {
      const url = new URL(`/rest/v1/${encodeURIComponent(table)}?select=*`, apiUrl)
      const response = await fetch(url, {
        headers: {
          apikey: publishableKey,
          Authorization: `Bearer ${session.access_token}`,
          'Accept-Profile': schema,
          'Range-Unit': 'items',
          Range: `${offset}-${offset + PAGE_SIZE - 1}`,
        },
        cache: 'no-store',
      })
      if (!response.ok) {
        // Some legacy tables are intentionally unreadable for a role. Preserve
        // the previous table snapshot and report the table as unavailable.
        tableComplete = false
        skipped += 1
        skippedTables.push(`${schema}.${table}`)
        break
      }
      const page = await response.json()
      if (!Array.isArray(page)) {
        tableComplete = false
        skipped += 1
        skippedTables.push(`${schema}.${table}`)
        break
      }
      rows.push(...page)
      onProgress({ completed, total: OFFLINE_TABLES.length, table: `${schema}.${table}`, rows: totalRows + rows.length })
      if (page.length < PAGE_SIZE) break
      offset += PAGE_SIZE
    }
    if (tableComplete) {
      await saveOfflineValue(offlineTableKey(schema, table), rows)
      totalRows += rows.length
    }
    completed += 1
    onProgress({ completed, total: OFFLINE_TABLES.length, table: `${schema}.${table}`, rows: totalRows, skipped })
  }
  const snapshot = { completedAt: new Date().toISOString(), tables: completed - skipped, skipped, skippedTables, rows: totalRows }
  await setOfflineMeta('last-snapshot', snapshot)
  return snapshot
}
