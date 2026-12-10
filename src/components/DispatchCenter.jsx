import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, Boxes, Building2, Check, CircleAlert, Eye, LoaderCircle, PackageCheck, PackageOpen, Plus, Search, Send, Trash2, X } from 'lucide-react'
import { supabase } from '../lib/supabase.js'
import { useConfirm } from './ConfirmDialog.jsx'
import { HelpTip } from './HelpTip.jsx'
import './operations.css'
import './distribution.css'

const errorText = (error) => error?.message || 'No se pudo completar la operación.'
const localNow = () => {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

export function DispatchCenter() {
  const confirm = useConfirm()
  const [tab, setTab] = useState('despachos')
  const [dispatches, setDispatches] = useState([])
  const [recipients, setRecipients] = useState([])
  const [active, setActive] = useState(null)
  const [scanned, setScanned] = useState([])
  const [loading, setLoading] = useState(true)
  const [scanLoading, setScanLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [term, setTerm] = useState('')

  // Nuevo despacho
  const [destId, setDestId] = useState('')
  const [boxNum, setBoxNum] = useState('1')

  // Pistoleo
  const [guideInput, setGuideInput] = useState('')
  const [scanBox, setScanBox] = useState('1')

  // Nuevo destinatario modal
  const [creatingDest, setCreatingDest] = useState(false)
  const [destForm, setDestForm] = useState({ cliente: '', destinatario: '', ciudad: '', direccion: '', telefono: '' })
  const [dispPage, setDispPage] = useState(1)
  const [scanPage, setScanPage] = useState(1)
  const [recPage, setRecPage] = useState(1)
  const pageSize = 5
  const paginate = (list, p) => {
    const total = Math.max(1, Math.ceil(list.length / pageSize))
    const safe = Math.min(p, total)
    const start = (safe - 1) * pageSize
    return { items: list.slice(start, start + pageSize), safe, total }
  }
  const renderPager = (safe, total, onChange, count) => count > pageSize && (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8, padding: '10px 16px', fontSize: 11, color: '#475467' }}>
      <button type="button" className="row-action" disabled={safe <= 1} onClick={() => onChange(Math.max(1, safe - 1))}>Anterior</button>
      <strong>Pág. {safe} / {total}</strong>
      <button type="button" className="row-action" disabled={safe >= total} onClick={() => onChange(Math.min(total, safe + 1))}>Siguiente</button>
    </div>
  )

  async function reload() {
    setLoading(true); setError('')
    if (!supabase) { setLoading(false); return }
    const [dispRes, destRes] = await Promise.all([
      supabase.schema('legacy').from('tbl_despacho').select('id,destinatario,caja,fechaCreacion,fechaDespacho,estado').order('id', { ascending: false }).limit(200),
      supabase.schema('legacy').from('tbl_despacho_destinatarios').select('id,cliente,destinatario,telefono,direccion,ciudad').order('destinatario'),
    ])
    if (dispRes.error) setError(errorText(dispRes.error))
    else if (destRes.error) setError(errorText(destRes.error))
    setDispatches(dispRes.data || [])
    setRecipients(destRes.data || [])
    setLoading(false)
  }

  useEffect(() => { reload() }, [])

  const recipientMap = useMemo(() => Object.fromEntries(recipients.map((r) => [r.id, r])), [recipients])

  async function openDispatch(row) {
    setActive(row)
    setScanBox(String(row.caja || 1))
    setScanLoading(true); setError(''); setNotice('')
    if (!supabase) { setScanned([]); setScanLoading(false); return }
    const { data, error: scanErr } = await supabase.schema('legacy').from('tbl_despacho_pistoleo').select('id,guia,despacho,caja').eq('despacho', row.id).order('id', { ascending: false })
    if (scanErr) { setError(errorText(scanErr)); setScanned([]); setScanLoading(false); return }
    const items = data || []
    if (items.length) {
      const guides = Array.from(new Set(items.map((i) => i.guia).filter(Boolean)))
      const { data: gRows } = await supabase.schema('legacy').from('principal').select('guia,destinatario,municipio,estado').in('guia', guides)
      const gMap = Object.fromEntries((gRows || []).map((g) => [g.guia, g]))
      setScanned(items.map((i) => ({ ...i, guideInfo: gMap[i.guia] || null })))
    } else {
      setScanned([])
    }
    setScanLoading(false)
  }

  async function createDispatch(event) {
    event.preventDefault()
    if (!destId) { setError('Selecciona un destinatario o sede destino (si no hay, créalo con + Nuevo destinatario).'); return }
    setBusy(true); setError(''); setNotice('')
    const { data, error: insErr } = await supabase.schema('legacy').from('tbl_despacho').insert({
      destinatario: Number(destId),
      caja: Number(boxNum || 1),
      fechaCreacion: localNow(),
      estado: 'ABIERTO',
    }).select('id,destinatario,caja,fechaCreacion,fechaDespacho,estado').single()
    if (insErr) { setError(errorText(insErr)); setBusy(false); return }
    setNotice(`Despacho #${data.id} creado. Ya puedes pistolear las guías de esta caja abajo.`)
    setBusy(false)
    await reload()
    await openDispatch(data)
  }

  async function addGuideToDispatch(event) {
    event.preventDefault()
    if (!active) return
    const clean = guideInput.trim()
    if (!clean) return
    setBusy(true); setError(''); setNotice('')
    const { error: insErr } = await supabase.schema('legacy').from('tbl_despacho_pistoleo').insert({
      guia: clean,
      despacho: active.id,
      caja: Number(scanBox || active.caja || 1),
    })
    if (insErr) { setError(errorText(insErr)); setBusy(false); return }
    setGuideInput('')
    setNotice(`Guía ${clean} agregada al Despacho #${active.id} (Caja #${scanBox || 1}).`)
    setBusy(false)
    await openDispatch(active)
  }

  async function removeScannedGuide(item) {
    if (!supabase || !active) return
    const { error: delErr } = await supabase.schema('legacy').from('tbl_despacho_pistoleo').delete().eq('id', item.id)
    if (delErr) setError(errorText(delErr))
    else await openDispatch(active)
  }

  async function markDispatched(row) {
    if (!supabase) return
    if (!(await confirm({ title: `Despachar lote #${row.id}`, message: 'Las guías pistoleadas en este despacho pasarán a estado DESPACHADO en toda la plataforma y el lote quedará cerrado.', confirmText: 'Despachar lote', tone: 'primary' }))) return
    setBusy(true); setError(''); setNotice('')
    const { data: updatedCount, error: rpcErr } = await supabase.rpc('mercurio_despachar_lote', { p_despacho: Number(row.id) })
    if (rpcErr) { setError(errorText(rpcErr)); setBusy(false); return }
    setNotice(`Despacho #${row.id} marcado como DESPACHADO. ${updatedCount ?? 0} guía(s) actualizadas a estado DESPACHADO.`)
    if (active?.id === row.id) setActive({ ...row, estado: 'DESPACHADO' })
    setBusy(false)
    await reload()
    if (active?.id === row.id) await openDispatch({ ...row, estado: 'DESPACHADO' })
  }

  async function deleteDispatch(row) {
    if (!supabase || row.estado === 'DESPACHADO') return
    if (!(await confirm({ title: `Eliminar despacho #${row.id}`, message: 'Se eliminará este despacho abierto junto con las guías escaneadas en él.', confirmText: 'Eliminar despacho', tone: 'danger' }))) return
    setBusy(true); setError(''); setNotice('')
    await supabase.schema('legacy').from('tbl_despacho_pistoleo').delete().eq('despacho', row.id)
    const { error: delErr } = await supabase.schema('legacy').from('tbl_despacho').delete().eq('id', row.id)
    if (delErr) setError(errorText(delErr))
    else {
      if (active?.id === row.id) { setActive(null); setScanned([]) }
      setNotice(`Despacho #${row.id} eliminado.`)
      await reload()
    }
    setBusy(false)
  }

  async function saveRecipient(event) {
    event.preventDefault()
    if (!destForm.destinatario.trim() || !destForm.ciudad.trim()) {
      setError('Indica al menos el nombre del destinatario/sede y la ciudad.')
      return
    }
    setBusy(true); setError(''); setNotice('')
    const { data, error: insErr } = await supabase.schema('legacy').from('tbl_despacho_destinatarios').insert({
      cliente: destForm.cliente.trim() || destForm.destinatario.trim(),
      destinatario: destForm.destinatario.trim(),
      ciudad: destForm.ciudad.trim(),
      direccion: destForm.direccion.trim() || 'SIN DIRECCION',
      telefono: destForm.telefono.trim() || '0',
    }).select('id,cliente,destinatario,telefono,direccion,ciudad').single()
    if (insErr) { setError(errorText(insErr)); setBusy(false); return }
    setDestId(String(data.id))
    setDestForm({ cliente: '', destinatario: '', ciudad: '', direccion: '', telefono: '' })
    setCreatingDest(false)
    setNotice(`Sede / destinatario "${data.destinatario}" creado y seleccionado.`)
    setBusy(false)
    await reload()
  }

  async function deleteRecipient(row) {
    if (!(await confirm({ title: 'Eliminar destinatario / sede', message: `¿Eliminar a "${row.destinatario}" (${row.ciudad || 'sin ciudad'}) del directorio de despachos?`, confirmText: 'Eliminar', tone: 'danger' }))) return
    const { error: delErr } = await supabase.schema('legacy').from('tbl_despacho_destinatarios').delete().eq('id', row.id)
    if (delErr) setError(errorText(delErr))
    else reload()
  }

  const visibleDispatches = dispatches.filter((d) => {
    const dest = recipientMap[d.destinatario]
    return `${d.id} ${d.estado || ''} ${dest?.destinatario || ''} ${dest?.ciudad || ''}`.toLowerCase().includes(term.toLowerCase())
  })
  const dispPaged = paginate(visibleDispatches, dispPage)
  const scanPaged = paginate(scanned, scanPage)
  const recPaged = paginate(recipients, recPage)

  return <>
    <div className="ops-heading">
      <div>
        <div className="eyebrow">OPERACIÓN · CONSOLIDACIÓN REGIONAL</div>
        <h1>Despachos<HelpTip title="¿Cuándo usar Despachos?" summary="Usa Despachos para consolidar guías en cajas y enviarlas hacia otra ciudad, sede o aliado." steps={['1. Registra la sede o aliado destino con "+ Nuevo destinatario / sede".', '2. Selecciona la sede, indica la caja inicial y pulsa "Crear despacho".', '3. Pistolea las guías dentro de la caja y al enviar haz clic en el ícono verde de Despachar: todas pasan a estado DESPACHADO.']} /></h1>
        <p>Empaca guías en cajas y despáchalas hacia otras ciudades, agencias o aliados sin digitar IDs manualmente.</p>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" className="outline-button" onClick={reload}>Actualizar <ArrowDown size={13} /></button>
        <button type="button" className="primary-button" onClick={() => { setError(''); setCreatingDest(true) }}><Plus size={15} />Nuevo destinatario / sede</button>
      </div>
    </div>

    <div className="dist-tabs" role="tablist" aria-label="Secciones de despachos">
      <button type="button" role="tab" aria-selected={tab === 'despachos'} className={`dist-tab ${tab === 'despachos' ? 'active' : ''}`} onClick={() => setTab('despachos')}><Boxes size={14} />Despachos y pistoleo ({dispatches.length})</button>
      <button type="button" role="tab" aria-selected={tab === 'destinatarios'} className={`dist-tab ${tab === 'destinatarios' ? 'active' : ''}`} onClick={() => setTab('destinatarios')}><Building2 size={14} />Destinatarios / Sedes ({recipients.length})</button>
    </div>

    {notice && <div className="ops-success ops-page-error"><Check size={15} />{notice}</div>}
    {error && <div className="ops-error ops-page-error"><CircleAlert size={15} />{error}</div>}

    {tab === 'despachos' ? <>
      <section className="panel ops-list-panel" style={{ marginBottom: 16 }}>
        <form className="bulk-panel" onSubmit={createDispatch}>
          <div className="bulk-grid">
            <label>1. Sede / Destinatario de envío *
              <select value={destId} onChange={(e) => setDestId(e.target.value)} required>
                <option value="">{recipients.length ? 'Elegir sede o aliado…' : 'Crea primero un destinatario (+ Nuevo destinatario)'}</option>
                {recipients.map((r) => <option key={r.id} value={r.id}>{r.destinatario} · {r.ciudad} (#{r.id})</option>)}
              </select>
            </label>
            <label>2. Número de caja inicial
              <input type="number" min="1" value={boxNum} onChange={(e) => setBoxNum(e.target.value)} />
            </label>
            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <button className="primary-button" disabled={busy || !recipients.length} style={{ width: '100%', justifyContent: 'center' }}>
                {busy ? <LoaderCircle size={15} className="spin" /> : <Plus size={15} />}Crear despacho
              </button>
            </div>
          </div>
        </form>
      </section>

      {active && <section className="panel ops-list-panel" style={{ marginBottom: 16, borderColor: '#c9c1fa' }}>
        <div className="ops-list-toolbar" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div className="ops-count">
            <span className="ops-icon"><PackageCheck size={17} /></span>
            <span>
              <strong>Despacho #{active.id}</strong> · {recipientMap[active.destinatario]?.destinatario || `Destinatario #${active.destinatario}`} ({recipientMap[active.destinatario]?.ciudad || '—'})
            </span>
            <span className={`bulk-pill ${active.estado === 'DESPACHADO' ? 'ok' : 'doc'}`}>{active.estado || 'ABIERTO'}</span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {active.estado !== 'DESPACHADO' && <button type="button" className="primary-button" disabled={busy} onClick={() => markDispatched(active)}><Send size={13} />Marcar despachado</button>}
            <button type="button" className="outline-button" onClick={() => setActive(null)}>Cerrar panel</button>
          </div>
        </div>
        {active.estado !== 'DESPACHADO' && <form onSubmit={addGuideToDispatch} className="bulk-panel" style={{ paddingTop: 12, paddingBottom: 12 }}>
          <div className="bulk-grid">
            <label>3. Escanear o escribir número de guía *
              <input autoFocus placeholder="Escanea con pistola o escribe la guía (ej. MG12081196)" value={guideInput} onChange={(e) => setGuideInput(e.target.value)} required />
            </label>
            <label>Caja #
              <input type="number" min="1" value={scanBox} onChange={(e) => setScanBox(e.target.value)} />
            </label>
            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <button className="primary-button" disabled={busy} style={{ width: '100%', justifyContent: 'center' }}>
                {busy ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}Agregar guía al despacho
              </button>
            </div>
          </div>
        </form>}
        {scanLoading ? <div className="ops-state"><LoaderCircle size={18} className="spin" />Cargando guías del despacho…</div> : scanned.length === 0 ? <div className="ops-empty compact-empty"><strong>Este despacho aún no tiene guías</strong><span>Escanea o escribe el número de guía arriba para empacarla en la caja.</span></div> : <><div className="table-wrap">
          <table className="ops-table">
            <thead><tr><th>GUÍA</th><th>CAJA</th><th>DESTINATARIO</th><th>MUNICIPIO</th><th>ESTADO GUÍA</th><th>ACCIONES</th></tr></thead>
            <tbody>
              {scanPaged.items.map((item) => <tr key={item.id}>
                <td><strong className="guide-number">{item.guia}</strong></td>
                <td>Caja #{item.caja || 1}</td>
                <td>{item.guideInfo?.destinatario || '—'}</td>
                <td>{item.guideInfo?.municipio || '—'}</td>
                <td>{item.guideInfo?.estado || 'No encontrada en principal'}</td>
                <td>{active.estado !== 'DESPACHADO' && <button type="button" className="row-icon-btn danger" title="Quitar guía del despacho" aria-label="Quitar guía" onClick={() => removeScannedGuide(item)}><Trash2 size={14} /></button>}</td>
              </tr>)}
            </tbody>
          </table>
        </div>{renderPager(scanPaged.safe, scanPaged.total, setScanPage, scanned.length)}</>}
      </section>}

      <section className="panel ops-list-panel">
        <div className="ops-list-toolbar">
          <div className="ops-count"><span className="ops-icon"><Boxes size={17} /></span><span><strong>{visibleDispatches.length}</strong> despachos</span></div>
          <label className="ops-search"><Search size={15} /><input placeholder="Buscar despacho, sede o ciudad…" value={term} onChange={(e) => { setTerm(e.target.value); setDispPage(1) }} /></label>
        </div>
        {loading ? <div className="ops-state"><LoaderCircle size={18} className="spin" />Cargando despachos…</div> : visibleDispatches.length === 0 ? <div className="ops-empty"><strong>Aún no hay despachos</strong><span>Crea primero una sede/destinatario y luego abre el primer despacho arriba.</span></div> : <><div className="table-wrap">
          <table className="ops-table">
            <thead><tr><th>DESPACHO</th><th>SEDE / DESTINATARIO</th><th>CAJA</th><th>ESTADO</th><th>CREACIÓN</th><th>DESPACHO</th><th>ACCIONES</th></tr></thead>
            <tbody>
              {dispPaged.items.map((row) => {
                const dest = recipientMap[row.destinatario]
                return <tr key={row.id}>
                  <td><strong>#{row.id}</strong></td>
                  <td>{dest ? <><strong>{dest.destinatario}</strong><small className="muted" style={{ display: 'block' }}>{dest.ciudad}</small></> : `Destinatario #${row.destinatario || '—'}`}</td>
                  <td>Caja #{row.caja || 1}</td>
                  <td><span className={`bulk-pill ${row.estado === 'DESPACHADO' ? 'ok' : 'doc'}`}>{row.estado || 'ABIERTO'}</span></td>
                  <td>{row.fechaCreacion ? String(row.fechaCreacion).slice(0, 16).replace('T', ' ') : '—'}</td>
                  <td>{row.fechaDespacho ? String(row.fechaDespacho).slice(0, 16).replace('T', ' ') : '—'}</td>
                  <td>
                    <div className="row-icon-actions">
                      <button type="button" className="row-icon-btn primary" title={row.estado === 'DESPACHADO' ? 'Ver guías del despacho' : 'Abrir y pistolear guías'} aria-label={row.estado === 'DESPACHADO' ? 'Ver guías' : 'Abrir despacho'} onClick={() => { setScanPage(1); openDispatch(row) }}>{row.estado === 'DESPACHADO' ? <Eye size={14} /> : <PackageOpen size={14} />}</button>
                      {row.estado !== 'DESPACHADO' && <button type="button" className="row-icon-btn success" title="Marcar lote como despachado" aria-label="Despachar" onClick={() => markDispatched(row)}><Send size={14} /></button>}
                      {row.estado !== 'DESPACHADO' && <button type="button" className="row-icon-btn danger" title="Eliminar despacho abierto" aria-label="Eliminar despacho" onClick={() => deleteDispatch(row)}><Trash2 size={14} /></button>}
                    </div>
                  </td>
                </tr>
              })}
            </tbody>
          </table>
        </div>{renderPager(dispPaged.safe, dispPaged.total, setDispPage, visibleDispatches.length)}</>}
        <div className="ops-list-footer"><span>Supabase · legacy.tbl_despacho + tbl_despacho_pistoleo</span><span>Flujo: 1) Sede → 2) Despacho → 3) Pistolear guías</span></div>
      </section>
    </> : <section className="panel ops-list-panel">
      <div className="ops-list-toolbar">
        <div className="ops-count"><span className="ops-icon"><Building2 size={17} /></span><span><strong>{recipients.length}</strong> sedes / destinatarios</span></div>
        <button type="button" className="primary-button" onClick={() => setCreatingDest(true)}><Plus size={14} />Nuevo destinatario</button>
      </div>
      {recipients.length === 0 ? <div className="ops-empty"><strong>Sin sedes registradas</strong><span>Registra aquí las agencias, ciudades o aliados a los que envías cajas consolidadas.</span></div> : <><div className="table-wrap">
        <table className="ops-table">
          <thead><tr><th>ID</th><th>SEDE / DESTINATARIO</th><th>EMPRESA / CLIENTE</th><th>CIUDAD</th><th>DIRECCIÓN</th><th>TELÉFONO</th><th>ACCIONES</th></tr></thead>
          <tbody>
            {recPaged.items.map((r) => <tr key={r.id}>
              <td>#{r.id}</td>
              <td><strong>{r.destinatario}</strong></td>
              <td>{r.cliente || '—'}</td>
              <td>{r.ciudad || '—'}</td>
              <td>{r.direccion || '—'}</td>
              <td>{r.telefono || '—'}</td>
              <td><button type="button" className="row-icon-btn danger" title="Eliminar sede / destinatario" aria-label="Eliminar destinatario" onClick={() => deleteRecipient(r)}><Trash2 size={14} /></button></td>
            </tr>)}
          </tbody>
        </table>
      </div>{renderPager(recPaged.safe, recPaged.total, setRecPage, recipients.length)}</>}
      <div className="ops-list-footer"><span>Supabase · legacy.tbl_despacho_destinatarios</span></div>
    </section>}

    {creatingDest && <div className="ops-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setCreatingDest(false) }}>
      <section className="ops-dialog smart-dialog" role="dialog" aria-modal="true" aria-labelledby="new-dest-title">
        <div className="dialog-heading">
          <div><span className="eyebrow">DESPACHOS · NUEVA SEDE</span><h2 id="new-dest-title">Crear destinatario / sede</h2></div>
          <button className="icon-button" aria-label="Cerrar" onClick={() => setCreatingDest(false)}><X size={18} /></button>
        </div>
        <form onSubmit={saveRecipient}>
          <div className="dialog-body">
            <div className="form-section">
              <div className="form-section-head"><span className="form-section-title"><i>1</i>Datos de la sede o aliado destino</span></div>
              <div className="dialog-fields">
                <label>Nombre de sede / destinatario <em>*</em><input required autoFocus placeholder="Ej. Agencia Medellín" value={destForm.destinatario} onChange={(e) => setDestForm((f) => ({ ...f, destinatario: e.target.value }))} /></label>
                <label>Ciudad destino <em>*</em><input required placeholder="Ej. Medellín" value={destForm.ciudad} onChange={(e) => setDestForm((f) => ({ ...f, ciudad: e.target.value }))} /></label>
                <label>Empresa / Aliado<input placeholder="Ej. Mercurio Antioquia" value={destForm.cliente} onChange={(e) => setDestForm((f) => ({ ...f, cliente: e.target.value }))} /></label>
                <label>Teléfono<input placeholder="Celular o fijo" value={destForm.telefono} onChange={(e) => setDestForm((f) => ({ ...f, telefono: e.target.value }))} /></label>
                <label className="field-wide">Dirección<input placeholder="Dirección de la agencia o bodega destino" value={destForm.direccion} onChange={(e) => setDestForm((f) => ({ ...f, direccion: e.target.value }))} /></label>
              </div>
            </div>
          </div>
          <div className="dialog-actions">
            <span className="muted">Queda disponible de inmediato en el selector de Despachos</span>
            <div className="dialog-actions-right">
              <button type="button" className="outline-button" onClick={() => setCreatingDest(false)}>Cancelar</button>
              <button className="primary-button" disabled={busy}>{busy ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}Guardar sede</button>
            </div>
          </div>
        </form>
      </section>
    </div>}
  </>
}
