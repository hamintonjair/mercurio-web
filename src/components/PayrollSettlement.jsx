import { useEffect, useState } from 'react'
import { ArrowDown, BriefcaseBusiness, Check, CircleAlert, LoaderCircle, Search } from 'lucide-react'
import { supabase } from '../lib/supabase.js'
import { HelpTip } from './HelpTip.jsx'
import './operations.css'
import './distribution.css'

const money = (value) => Number(value || 0).toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })

export function PayrollSettlement({ renderTables }) {
  const todayIso = new Date().toLocaleDateString('en-CA')
  const fifteenAgo = new Date(Date.now() - 15 * 86400000).toLocaleDateString('en-CA')
  const [tab, setTab] = useState('liquidar')
  const [couriers, setCouriers] = useState([])
  const [desde, setDesde] = useState(fifteenAgo)
  const [hasta, setHasta] = useState(todayIso)
  const [mensajero, setMensajero] = useState('')
  const [soloEntregadas, setSoloEntregadas] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(null)
  const [generated, setGenerated] = useState(null)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(5)

  useEffect(() => {
    if (!supabase) return
    supabase.schema('legacy').from('mensajero').select('cod_mensa,nombre,nombre1,apellido1').order('nombre1').limit(500)
      .then(({ data }) => { if (data) setCouriers(data) })
  }, [])

  async function runPreview(event) {
    event?.preventDefault()
    if (!supabase) { setError('La liquidación automática requiere conexión a Supabase.'); return }
    setBusy(true); setError(''); setGenerated(null)
    const { data, error: rpcError } = await supabase.rpc('mercurio_preliquidar_nomina', {
      p_desde: desde || null,
      p_hasta: hasta || null,
      p_mensajero: mensajero ? Number(mensajero) : null,
      p_solo_entregadas: soloEntregadas,
    })
    if (rpcError) { setError(rpcError.message || 'Error al preliquidar nómina.'); setPreview(null) }
    else { setPreview(data); setPage(1) }
    setBusy(false)
  }

  async function runGenerate() {
    if (!preview || !preview.total_guias) return
    setBusy(true); setError('')
    const { data, error: rpcError } = await supabase.rpc('mercurio_generar_nomina', {
      p_desde: desde || null,
      p_hasta: hasta || null,
      p_mensajero: mensajero ? Number(mensajero) : null,
      p_solo_entregadas: soloEntregadas,
    })
    if (rpcError) { setError(rpcError.message || 'Error al generar corte de nómina.'); setBusy(false); return }
    setGenerated(data)
    setBusy(false)
  }

  function exportCsv() {
    if (!preview?.mensajeros?.length) return
    const cols = [['cod_mensa', 'CODIGO'], ['mensajero', 'MENSAJERO'], ['guias', 'GUIAS'], ['entregadas', 'ENTREGADAS'], ['devoluciones', 'DEVOLUCIONES'], ['bruto', 'BRUTO'], ['costos_fijos', 'COSTOS FIJOS'], ['neto', 'NETO A PAGAR']]
    const quote = v => `"${String(v ?? '').replaceAll('"', '""')}"`
    const text = [cols.map(c => c[1]).join(';'), ...preview.mensajeros.map(r => cols.map(c => quote(r[c[0]])).join(';'))].join('\n')
    const url = URL.createObjectURL(new Blob(['\ufeff', text], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `mercurio-nomina-${desde}-a-${hasta}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (tab === 'tablas') {
    return <>
      <div className="dist-tabs" role="tablist" aria-label="Modos de contabilidad">
        <button type="button" role="tab" aria-selected={false} className="dist-tab" onClick={() => setTab('liquidar')}>Liquidación automática de nómina</button>
        <button type="button" role="tab" aria-selected={true} className="dist-tab active" onClick={() => setTab('tablas')}>Cortes y costos fijos (tablas)</button>
      </div>
      {renderTables()}
    </>
  }

  return <>
    <div className="ops-heading">
      <div>
        <div className="eyebrow">ADMINISTRACIÓN · CONTABILIDAD Y NÓMINA</div>
        <h1>Liquidación de nómina de mensajeros<HelpTip title="¿Cómo se calcula la nómina?" summary="Calcula el pago variable por guía a cada mensajero y descuenta sus costos fijos automáticamente." steps={['Usa el Valor mensajero de la guía; si está en 0, toma automáticamente el Precio base del mensajero.', 'Marca "Liquidar solo guías entregadas" si solo pagas entregas efectivas, o desmárcala para incluir devoluciones.', 'Haz clic en "Preliquidar nómina", revisa el neto y pulsa "Generar corte" (y "Exportar CSV" para tesorería).']} /></h1>
        <p>Calcula el valor a pagar por mensajero descontando costos fijos (`tbl_costos_fijos`) y genera el corte oficial en `tbl_nomina`.</p>
      </div>
      <button type="button" className="outline-button" onClick={exportCsv} disabled={!preview?.mensajeros?.length}><ArrowDown size={14} />Exportar CSV</button>
    </div>

    <div className="dist-tabs" role="tablist" aria-label="Modos de contabilidad">
      <button type="button" role="tab" aria-selected={true} className="dist-tab active" onClick={() => setTab('liquidar')}>Liquidación automática de nómina</button>
      <button type="button" role="tab" aria-selected={false} className="dist-tab" onClick={() => setTab('tablas')}>Cortes y costos fijos (tablas)</button>
    </div>

    {error && <div className="ops-error ops-page-error"><CircleAlert size={15} />{error}</div>}

    <section className="panel ops-list-panel">
      <form className="bulk-panel" onSubmit={runPreview}>
        <div className="bulk-grid">
          <label>Fecha inicial<input aria-label="Fecha inicial nómina" type="date" value={desde} onChange={e => setDesde(e.target.value)} /></label>
          <label>Fecha final<input aria-label="Fecha final nómina" type="date" value={hasta} onChange={e => setHasta(e.target.value)} /></label>
          <label>Mensajero (opcional)
            <select aria-label="Mensajero para nómina" value={mensajero} onChange={e => setMensajero(e.target.value)}>
              <option value="">Todos los mensajeros</option>
              {couriers.map(m => <option key={m.cod_mensa} value={m.cod_mensa}>{m.nombre || [m.nombre1, m.apellido1].filter(Boolean).join(' ')} ({m.cod_mensa})</option>)}
            </select>
          </label>
        </div>
        <div className="bulk-actions">
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#475467', cursor: 'pointer' }}>
            <input type="checkbox" checked={soloEntregadas} onChange={e => setSoloEntregadas(e.target.checked)} />
            Liquidar solo guías entregadas
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="outline-button" type="submit" disabled={busy}>{busy ? <LoaderCircle size={15} className="spin" /> : <Search size={15} />}Preliquidar nómina</button>
            {preview && preview.total_guias > 0 && <button className="primary-button" type="button" disabled={busy} onClick={runGenerate}>{busy ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}Generar corte ({money(preview.total_neto)})</button>}
          </div>
        </div>
        {generated && <div className="bulk-summary">
          <span className="bulk-pill ok">Corte de nómina #{generated.id} registrado</span>
          <span>{generated.mensajeros_liquidados} mensajero(s) · {generated.total_guias} guía(s) · Neto <strong>{money(generated.total_neto)}</strong></span>
          <button type="button" className="outline-button" onClick={() => setTab('tablas')}>Ver cortes en tabla</button>
        </div>}
      </form>

      {preview && <>
        <div className="stats-grid" style={{ padding: '0 18px 14px' }}>
          <article className="stat-card"><div className="stat-top"><span>Guías liquidadas</span></div><div className="stat-value">{preview.total_guias}</div><div className="stat-foot"><span>{preview.mensajeros?.length || 0} mensajero(s)</span></div></article>
          <article className="stat-card"><div className="stat-top"><span>Total bruto</span></div><div className="stat-value">{money(preview.total_bruto)}</div><div className="stat-foot"><span>Valor mensajero</span></div></article>
          <article className="stat-card"><div className="stat-top"><span>Costos fijos</span></div><div className="stat-value">-{money(preview.total_deducciones)}</div><div className="stat-foot"><span>Descuentos `tbl_costos_fijos`</span></div></article>
          <article className="stat-card"><div className="stat-top"><span>Neto a pagar</span></div><div className="stat-value">{money(preview.total_neto)}</div><div className="stat-foot"><span>{preview.desde} a {preview.hasta}</span></div></article>
        </div>
        {preview.mensajeros?.length > 0 ? (() => {
          const list = preview.mensajeros
          const totalPages = Math.max(1, Math.ceil(list.length / pageSize))
          const safePage = Math.min(page, totalPages)
          const start = (safePage - 1) * pageSize
          const paged = list.slice(start, start + pageSize)
          return <><div className="table-wrap"><table className="ops-table">
            <thead><tr>{['CÓD.', 'MENSAJERO', 'GUÍAS', 'ENTREGADAS', 'DEVOLUCIONES', 'BRUTO', 'COSTOS FIJOS', 'NETO A PAGAR'].map(h => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>{paged.map(m => <tr key={m.cod_mensa}><td>{m.cod_mensa}</td><td><strong>{m.mensajero}</strong></td><td>{m.guias}</td><td>{m.entregadas}</td><td>{m.devoluciones}</td><td>{money(m.bruto)}</td><td>-{money(m.costos_fijos)}</td><td><strong>{money(m.neto)}</strong></td></tr>)}</tbody>
          </table></div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 18px', fontSize: 11, color: '#475467', borderTop: '1px solid #f0f2f7' }}>
            <span>Mostrando {start + 1}–{Math.min(start + pageSize, list.length)} de {list.length} mensajero(s)</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <select aria-label="Mensajeros por página" value={pageSize} onChange={e => { setPageSize(Number(e.target.value)); setPage(1) }} style={{ height: 26, borderRadius: 5, border: '1px solid #e2e5ef', fontSize: 10, padding: '0 6px' }}>{[5, 10, 25].map(n => <option key={n} value={n}>{n} / pág.</option>)}</select>
              <button type="button" className="row-action" disabled={safePage <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}>Anterior</button>
              <strong>Pág. {safePage} / {totalPages}</strong>
              <button type="button" className="row-action" disabled={safePage >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>Siguiente</button>
            </div>
          </div></>
        })() : <div className="ops-empty"><div className="ops-empty-icon"><BriefcaseBusiness size={22} /></div><strong>Sin guías para liquidar</strong><span>No se encontraron guías asignadas a mensajeros en este rango.</span></div>}
      </>}

      <div className="ops-list-footer">
        <span>Supabase · RPC mercurio_preliquidar_nomina / mercurio_generar_nomina</span>
        <span>Descuenta costos fijos y registra auditoría</span>
      </div>
    </section>
  </>
}
