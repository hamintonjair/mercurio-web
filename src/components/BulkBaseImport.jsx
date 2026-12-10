import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, Check, CircleAlert, Database, FileSpreadsheet, LoaderCircle, Upload } from 'lucide-react'
import { supabase } from '../lib/supabase.js'
import { HelpTip } from './HelpTip.jsx'
import './operations.css'
import './distribution.css'

const TEMPLATE_COLS = [
  'guia', 'orden', 'remision', 'consecutivo', 'cod_cliente', 'remitente',
  'producto', 'tipo', 'id_destinatario', 'destinatario', 'telefono',
  'direccion', 'ciudad', 'barrio', 'municipio', 'departamento',
  'codigo_dane', 'zona', 'valor_cliente', 'valor_mensa', 'peso',
  'prioridad', 'comentario1', 'fechaingreso',
]

const HEADER_ALIASES = {
  guia: 'guia', numero_guia: 'guia', nro_guia: 'guia',
  orden: 'orden', remision: 'remision', consecutivo: 'consecutivo',
  cod_cliente: 'cod_cliente', cliente: 'cod_cliente', codigo_cliente: 'cod_cliente',
  remitente: 'remitente', producto: 'producto', tipo: 'tipo',
  id_destinatario: 'id_destinatario', cedula: 'id_destinatario', nit: 'id_destinatario',
  destinatario: 'destinatario', nombre: 'destinatario',
  telefono: 'telefono', celular: 'telefono',
  direccion: 'direccion', ciudad: 'ciudad', barrio: 'barrio',
  municipio: 'municipio', departamento: 'departamento',
  codigo_dane: 'codigo_dane', dane: 'codigo_dane', zona: 'zona',
  valor_cliente: 'valor_cliente', valor_mensa: 'valor_mensa', valor_mensajero: 'valor_mensa',
  peso: 'peso', prioridad: 'prioridad', fecham: 'fecham', fecha_maxima: 'fecham',
  comentario1: 'comentario1', observacion: 'comentario1', comentario2: 'comentario2',
  fechaingreso: 'fechaingreso', fecha_ingreso: 'fechaingreso',
}

function normalizeHeader(raw) {
  const clean = String(raw || '')
    .replace(/^\ufeff/, '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
  return HEADER_ALIASES[clean] || clean
}

function splitDelimitedLine(line, sep) {
  const out = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { cur += '"'; i += 1 }
      else inQuotes = !inQuotes
    } else if (ch === sep && !inQuotes) {
      out.push(cur.trim())
      cur = ''
    } else {
      cur += ch
    }
  }
  out.push(cur.trim())
  return out
}

function parseTabular(text) {
  const lines = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter(l => l.trim() !== '')
  if (lines.length < 2) return { headers: [], rows: [] }
  const first = lines[0]
  const sep = first.includes('\t') ? '\t' : first.includes(';') ? ';' : ','
  const headers = splitDelimitedLine(first, sep).map(normalizeHeader)
  const rows = lines.slice(1).map((line) => {
    const cells = splitDelimitedLine(line, sep)
    const obj = {}
    headers.forEach((h, idx) => {
      if (h && cells[idx] !== undefined && cells[idx] !== '') obj[h] = cells[idx]
    })
    return obj
  }).filter(obj => Object.keys(obj).length > 0)
  return { headers: headers.filter(Boolean), rows }
}

export function BulkBaseImport() {
  const todayIso = new Date().toLocaleDateString('en-CA')
  const [modo, setModo] = useState('insertar')
  const [rawText, setRawText] = useState('')
  const [clients, setClients] = useState([])
  const [defaults, setDefaults] = useState({ cod_cliente: '', remision: '', orden: '', producto: '', fechaingreso: todayIso })
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const [results, setResults] = useState(null)

  useEffect(() => {
    if (!supabase) return
    supabase.schema('legacy').from('tbl_clientes').select('codigo_cliente,razon_social').order('razon_social').limit(500)
      .then(({ data }) => { if (data) setClients(data) })
  }, [])

  const parsed = useMemo(() => parseTabular(rawText), [rawText])

  const preparedRows = useMemo(() => parsed.rows.map((row) => ({
    ...row,
    ...(defaults.cod_cliente && !row.cod_cliente ? { cod_cliente: Number(defaults.cod_cliente) } : {}),
    ...(defaults.remision && !row.remision ? { remision: Number(defaults.remision) } : {}),
    ...(defaults.orden && !row.orden ? { orden: defaults.orden } : {}),
    ...(defaults.producto && !row.producto ? { producto: defaults.producto } : {}),
    ...(modo === 'insertar' && defaults.fechaingreso && !row.fechaingreso ? { fechaingreso: defaults.fechaingreso } : {}),
  })), [parsed.rows, defaults, modo])

  function handleFile(event) {
    const file = event.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      setRawText(String(reader.result || ''))
      setResults(null)
      setError('')
    }
    reader.readAsText(file, 'utf-8')
    event.target.value = ''
  }

  function downloadTemplate() {
    const sample = [
      TEMPLATE_COLS.join(';'),
      `100001;ORD-01;500;1;0;REMITENTE EJEMPLO;DOCUMENTOS;URBANO;123456;DESTINATARIO EJEMPLO;3001234567;CALLE 10 # 20-30;MEDELLIN;CENTRO;MEDELLIN;ANTIOQUIA;05001;Z1;5000;1500;1;NORMAL;SIN NOVEDAD;${todayIso}`,
    ].join('\n')
    const url = URL.createObjectURL(new Blob(['\ufeff', sample], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'plantilla-mercurio-base.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  function exportRejected() {
    if (!results) return
    const failed = results.filter(r => !r.ok)
    const quote = v => `"${String(v ?? '').replaceAll('"', '""')}"`
    const text = ['FILA;GUIA;ESTADO;DETALLE', ...failed.map(r => [r.fila, r.guia, r.estado, r.detalle].map(quote).join(';'))].join('\n')
    const url = URL.createObjectURL(new Blob(['\ufeff', text], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `mercurio-rechazadas-${modo}-${todayIso}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function runImport(event) {
    event.preventDefault()
    if (preparedRows.length === 0) { setError('Carga un archivo CSV o pega filas con encabezados (incluyendo la columna guia).'); return }
    if (!parsed.headers.includes('guia')) { setError('No se detectó la columna obligatoria "guia" en la primera fila.'); return }
    setBusy(true); setError(''); setResults(null)

    if (!supabase) {
      const local = JSON.parse(localStorage.getItem('mercurio-preview-principal') || '[]')
      const map = new Map(local.map(r => [r.guia, { ...r }]))
      const res = preparedRows.map((row, idx) => {
        const g = String(row.guia || '').trim()
        if (!g) return { fila: idx + 1, guia: '', ok: false, estado: 'INVALIDO', detalle: 'Número de guía vacío' }
        if (modo === 'insertar') {
          if (map.has(g)) return { fila: idx + 1, guia: g, ok: false, estado: 'DUPLICADO', detalle: 'La guía ya existe' }
          map.set(g, { ...row, guia: g, estado: 'BASE DE DATOS', devolucion: 'N/A' })
          return { fila: idx + 1, guia: g, ok: true, estado: 'INGRESADA', detalle: 'Insertada en vista previa' }
        }
        if (!map.has(g)) return { fila: idx + 1, guia: g, ok: false, estado: 'NO EXISTE', detalle: 'La guía no existe' }
        map.set(g, { ...map.get(g), ...row, guia: g })
        return { fila: idx + 1, guia: g, ok: true, estado: 'ACTUALIZADA', detalle: 'Actualizada en vista previa' }
      })
      localStorage.setItem('mercurio-preview-principal', JSON.stringify(Array.from(map.values())))
      setResults(res); setBusy(false); return
    }

    const allResults = []
    const chunkSize = 500
    for (let offset = 0; offset < preparedRows.length; offset += chunkSize) {
      const chunk = preparedRows.slice(offset, offset + chunkSize)
      setProgress(`Procesando filas ${offset + 1} a ${offset + chunk.length} de ${preparedRows.length}…`)
      const { data, error: rpcError } = await supabase.rpc('mercurio_cargar_base_guias', { p_filas: chunk, p_modo: modo })
      if (rpcError) {
        setError(rpcError.message || 'Error al cargar el lote.')
        setBusy(false); setProgress(''); return
      }
      ;(data || []).forEach(item => allResults.push({ ...item, fila: item.fila + offset }))
    }
    setResults(allResults)
    setBusy(false)
    setProgress('')
  }

  const stats = useMemo(() => {
    if (!results) return null
    const ok = results.filter(r => r.ok).length
    const fail = results.length - ok
    return { ok, fail }
  }, [results])

  return <>
    <div className="ops-heading">
      <div>
        <div className="eyebrow">OPERACIÓN · BASES DE DATOS</div>
        <h1>Carga masiva de bases<HelpTip title="¿Cómo cargar bases CSV / Excel?" summary="Importa o actualiza cientos de guías en lotes de 500 filas." steps={['Pulsa "Descargar plantilla CSV" (arriba a la derecha) para bajar el formato exacto con los 24 campos y una fila de ejemplo lista para Excel.', 'Solo la columna "guia" es obligatoria; los demás campos son opcionales (o se toman de los valores por defecto de arriba).', 'Pega las filas desde Excel en el cuadro o sube el archivo CSV y pulsa "Ingresar guías".']} /></h1>
        <p>Importa o actualiza lotes de guías desde CSV o pegando directamente desde Excel, validando duplicados y registrando historial.</p>
      </div>
      <button type="button" className="outline-button" onClick={downloadTemplate}><FileSpreadsheet size={15} />Descargar plantilla CSV</button>
    </div>

    <div className="dist-tabs" role="tablist" aria-label="Modo de carga de base">
      <button type="button" role="tab" aria-selected={modo === 'insertar'} className={`dist-tab ${modo === 'insertar' ? 'active' : ''}`} onClick={() => { setModo('insertar'); setResults(null); setError('') }}><Database size={14} />Ingresar base nueva</button>
      <button type="button" role="tab" aria-selected={modo === 'actualizar'} className={`dist-tab ${modo === 'actualizar' ? 'active' : ''}`} onClick={() => { setModo('actualizar'); setResults(null); setError('') }}><Upload size={14} />Actualizar base existente</button>
    </div>

    {error && <div className="ops-error ops-page-error"><CircleAlert size={15} />{error}</div>}

    <section className="panel ops-list-panel">
      <form className="bulk-panel" onSubmit={runImport}>
        <div className="bulk-grid">
          <label>Cliente por defecto (opcional)
            <select aria-label="Cliente por defecto" value={defaults.cod_cliente} onChange={e => setDefaults(d => ({ ...d, cod_cliente: e.target.value }))}>
              <option value="">Usar columna cod_cliente</option>
              {clients.map(c => <option key={c.codigo_cliente} value={c.codigo_cliente}>{c.razon_social} ({c.codigo_cliente})</option>)}
            </select>
          </label>
          <label>Remisión por defecto
            <input aria-label="Remisión por defecto" type="number" min="0" placeholder="Ej. 500" value={defaults.remision} onChange={e => setDefaults(d => ({ ...d, remision: e.target.value }))} />
          </label>
          <label>Orden por defecto
            <input aria-label="Orden por defecto" maxLength="70" placeholder="Ej. ORD-2026" value={defaults.orden} onChange={e => setDefaults(d => ({ ...d, orden: e.target.value }))} />
          </label>
          <label>Producto por defecto
            <input aria-label="Producto por defecto" maxLength="100" placeholder="Ej. DOCUMENTOS" value={defaults.producto} onChange={e => setDefaults(d => ({ ...d, producto: e.target.value }))} />
          </label>
          {modo === 'insertar' && <label>Fecha de ingreso por defecto
            <input aria-label="Fecha de ingreso por defecto" type="date" value={defaults.fechaingreso} onChange={e => setDefaults(d => ({ ...d, fechaingreso: e.target.value }))} />
          </label>}
        </div>

        <div className="bulk-textarea-wrap">
          <div className="bulk-actions">
            <span>Pega desde Excel (con encabezados) o sube un archivo CSV / TXT</span>
            <label className="outline-button" style={{ cursor: 'pointer' }}>
              <Upload size={14} />Subir archivo CSV
              <input type="file" accept=".csv,.txt" onChange={handleFile} style={{ display: 'none' }} />
            </label>
          </div>
          <textarea
            aria-label="Datos de base CSV o Excel"
            placeholder={"guia;destinatario;direccion;municipio;telefono;valor_cliente\n100001;ANA LOPEZ;CALLE 10 # 20-30;MEDELLIN;3001234567;5000"}
            value={rawText}
            onChange={e => { setRawText(e.target.value); setResults(null); setError('') }}
          />
        </div>

        <div className="bulk-actions">
          <div className="bulk-actions-left">
            <span><strong>{preparedRows.length}</strong> fila(s) detectada(s){parsed.headers.length > 0 ? ` · Columnas: ${parsed.headers.slice(0, 8).join(', ')}${parsed.headers.length > 8 ? '…' : ''}` : ''}</span>
            {rawText && <button type="button" className="outline-button" onClick={() => { setRawText(''); setResults(null); setError('') }}>Limpiar</button>}
          </div>
          <button className="primary-button" disabled={busy || preparedRows.length === 0}>
            {busy ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}
            {busy ? (progress || 'Cargando base…') : (modo === 'insertar' ? `Ingresar ${preparedRows.length} guía(s)` : `Actualizar ${preparedRows.length} guía(s)`)}
          </button>
        </div>

        {stats && <div className="bulk-summary">
          <span className="bulk-pill ok">{stats.ok} {modo === 'insertar' ? 'ingresada(s)' : 'actualizada(s)'}</span>
          {stats.fail > 0 && <span className="bulk-pill fail">{stats.fail} rechazada(s)</span>}
          {stats.fail > 0 && <button type="button" className="outline-button" onClick={exportRejected}><ArrowDown size={13} />Exportar rechazadas CSV</button>}
        </div>}
      </form>

      {results ? <div className="table-wrap">
        <table className="ops-table">
          <thead><tr>{['FILA', 'GUÍA', 'RESULTADO', 'ESTADO', 'DETALLE'].map(h => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{results.slice(0, 200).map(r => <tr key={`${r.fila}-${r.guia}`}><td>{r.fila}</td><td><strong className="guide-number">{r.guia || '—'}</strong></td><td><span className={`bulk-pill ${r.ok ? 'ok' : 'fail'}`}>{r.ok ? 'OK' : 'Rechazada'}</span></td><td>{r.estado}</td><td>{r.detalle}</td></tr>)}</tbody>
        </table>
      </div> : preparedRows.length > 0 && <div className="table-wrap">
        <table className="ops-table">
          <thead><tr>{['GUÍA', 'DESTINATARIO', 'DIRECCIÓN', 'MUNICIPIO', 'TELÉFONO', 'REMISIÓN', 'VALOR CLIENTE'].map(h => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{preparedRows.slice(0, 15).map((r, i) => <tr key={`${r.guia || i}-${i}`}><td><strong className="guide-number">{r.guia || '—'}</strong></td><td>{r.destinatario || '—'}</td><td>{r.direccion || '—'}</td><td>{r.municipio || '—'}</td><td>{r.telefono || '—'}</td><td>{r.remision ?? '—'}</td><td>{r.valor_cliente ?? '—'}</td></tr>)}</tbody>
        </table>
      </div>}

      <div className="ops-list-footer">
        <span>{supabase ? 'Supabase · RPC mercurio_cargar_base_guias (principal / gestion / acciones)' : 'Vista previa · datos locales'}</span>
        <span>Lotes automáticos de 500 filas</span>
      </div>
    </section>
  </>
}
