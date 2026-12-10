import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, Camera, Check, CircleAlert, LoaderCircle, MapPin, PackageCheck, Phone, RotateCcw, Search, Truck, X } from 'lucide-react'
import { supabase } from '../lib/supabase.js'
import { HelpTip } from './HelpTip.jsx'
import './operations.css'
import './distribution.css'

const errorText = (error) => error?.message || 'No se pudo completar la operación.'

export function CourierPortal() {
  const [rows, setRows] = useState([])
  const [reasons, setReasons] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [filter, setFilter] = useState('pendientes')
  const [term, setTerm] = useState('')
  const [modal, setModal] = useState(null) // { row, mode: 'entrega' | 'devolucion' }
  const [motivo, setMotivo] = useState('')
  const [obs, setObs] = useState('')
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)

  async function reload(silent = false) {
    if (!silent) setLoading(true)
    setError('')
    if (!supabase) { setRows([]); setLoading(false); return }
    const [guidesRes, reasonsRes] = await Promise.all([
      supabase.rpc('mercurio_mis_entregas'),
      supabase.schema('legacy').from('tbl_motivos').select('estado,motivo').eq('estado', 'DEVOLUCION').order('motivo'),
    ])
    if (guidesRes.error) { if (!silent) setError(errorText(guidesRes.error)) }
    else setRows(guidesRes.data || [])
    if (!reasonsRes.error) setReasons(reasonsRes.data || [])
    if (!silent) setLoading(false)
  }

  useEffect(() => {
    reload()
    if (!supabase) return undefined
    const channel = supabase
      .channel('courier-principal-live')
      .on('postgres_changes', { event: '*', schema: 'legacy', table: 'principal' }, () => {
        reload(true)
      })
      .subscribe()
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') reload(true)
    }, 8000)
    const onFocus = () => reload(true)
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onFocus)
    return () => {
      supabase.removeChannel(channel)
      clearInterval(timer)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
    }
  }, [])

  const stats = useMemo(() => {
    const pendientes = rows.filter((r) => r.estado === 'EN ZONA').length
    const entregadas = rows.filter((r) => ['ENTREGA', 'ENTREGA EFECTIVA', 'ENTREGA BAJO PUERTA'].includes(r.estado)).length
    const devoluciones = rows.filter((r) => r.estado === 'DEVOLUCION').length
    return { pendientes, entregadas, devoluciones, total: rows.length }
  }, [rows])

  const visible = useMemo(() => rows.filter((r) => {
    if (filter === 'pendientes' && r.estado !== 'EN ZONA') return false
    if (filter === 'gestionadas' && r.estado === 'EN ZONA') return false
    return `${r.guia} ${r.destinatario} ${r.direccion} ${r.municipio} ${r.zona_cargue || ''}`.toLowerCase().includes(term.toLowerCase())
  }), [rows, filter, term])

  function openModal(row, mode) {
    setModal({ row, mode })
    setMotivo(reasons[0]?.motivo || '')
    setObs('')
    setFile(null)
    setError('')
  }

  async function submitAction(event) {
    event.preventDefault()
    if (!modal || !supabase) return
    if (modal.mode === 'devolucion' && !motivo.trim()) {
      setError('Indica el motivo de la devolución.')
      return
    }
    setBusy(true); setError(''); setNotice('')
    let imagePath = null
    if (modal.mode === 'entrega' && file) {
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
      const path = `${modal.row.guia}/${Date.now()}.${ext}`
      const { error: upErr } = await supabase.storage.from('mercurio-pod').upload(path, file, { upsert: true })
      if (upErr) { setError(`No se pudo subir la foto: ${errorText(upErr)}`); setBusy(false); return }
      imagePath = path
    }
    const estado = modal.mode === 'entrega' ? 'ENTREGA EFECTIVA' : 'DEVOLUCION'
    const { data: docId, error: rpcErr } = await supabase.rpc('mercurio_mensajero_registrar_gestion', {
      p_guia: modal.row.guia,
      p_estado: estado,
      p_motivo: modal.mode === 'devolucion' ? motivo.trim() : null,
      p_observacion: obs.trim() || null,
      p_imagen: imagePath,
    })
    if (rpcErr) { setError(errorText(rpcErr)); setBusy(false); return }
    setNotice(`Guía ${modal.row.guia} registrada como ${estado}${docId ? ` (descargue #${docId})` : ''}.`)
    setModal(null); setBusy(false)
    await reload()
  }

  return <>
    <div className="ops-heading">
      <div>
        <div className="eyebrow">PORTAL DE MENSAJERO · EN RUTA</div>
        <h1>Mis entregas<HelpTip title="Guía rápida para el mensajero" summary="Aquí aparecen en tiempo real solo las guías cargadas a tu código." steps={['Toca el teléfono del destinatario si necesitas llamarlo desde la calle.', 'Usa el botón verde (✓) para confirmar entrega y adjuntar la foto de prueba de entrega.', 'Usa el botón rojo (↺) para reportar devolución con el motivo; una vez reportada queda en revisión de oficina.']} /></h1>
        <p>Consulta las guías cargadas a tu código y registra entregas con foto o devoluciones en tiempo real.</p>
      </div>
      <button type="button" className="outline-button" onClick={() => reload(false)}>Actualizar <ArrowDown size={13} /></button>
    </div>

    <div className="stats-grid">
      <article className="stat-card"><div className="stat-top"><span>Pendientes en zona</span><span className="stat-icon"><Truck size={17} /></span></div><div className="stat-value">{stats.pendientes}</div><div className="stat-foot"><span>Listas para gestionar</span></div></article>
      <article className="stat-card"><div className="stat-top"><span>Entregadas</span><span className="stat-icon"><PackageCheck size={17} /></span></div><div className="stat-value">{stats.entregadas}</div><div className="stat-foot"><span>Confirmadas</span></div></article>
      <article className="stat-card"><div className="stat-top"><span>Devoluciones</span><span className="stat-icon"><RotateCcw size={17} /></span></div><div className="stat-value">{stats.devoluciones}</div><div className="stat-foot"><span>Con novedad</span></div></article>
      <article className="stat-card"><div className="stat-top"><span>Total asignadas</span><span className="stat-icon"><MapPin size={17} /></span></div><div className="stat-value">{stats.total}</div><div className="stat-foot"><span>Historial reciente</span></div></article>
    </div>

    <div className="dist-tabs" role="tablist" aria-label="Filtrar entregas">
      <button type="button" role="tab" aria-selected={filter === 'pendientes'} className={`dist-tab ${filter === 'pendientes' ? 'active' : ''}`} onClick={() => setFilter('pendientes')}>Pendientes ({stats.pendientes})</button>
      <button type="button" role="tab" aria-selected={filter === 'gestionadas'} className={`dist-tab ${filter === 'gestionadas' ? 'active' : ''}`} onClick={() => setFilter('gestionadas')}>Gestionadas ({stats.total - stats.pendientes})</button>
      <button type="button" role="tab" aria-selected={filter === 'todas'} className={`dist-tab ${filter === 'todas' ? 'active' : ''}`} onClick={() => setFilter('todas')}>Todas ({stats.total})</button>
    </div>

    {notice && <div className="ops-success ops-page-error"><Check size={15} />{notice}</div>}
    {error && <div className="ops-error ops-page-error"><CircleAlert size={15} />{error}</div>}

    <section className="panel ops-list-panel">
      <div className="ops-list-toolbar">
        <div className="ops-count"><span className="ops-icon"><Truck size={17} /></span><span><strong>{visible.length}</strong> guía(s)</span></div>
        <label className="ops-search"><Search size={15} /><input placeholder="Buscar guía, destinatario o dirección…" value={term} onChange={(e) => setTerm(e.target.value)} /></label>
      </div>
      {loading ? <div className="ops-state"><LoaderCircle size={18} className="spin" />Cargando tus entregas…</div> : visible.length === 0 ? <div className="ops-empty"><div className="ops-empty-icon"><PackageCheck size={22} /></div><strong>{filter === 'pendientes' ? 'No tienes entregas pendientes' : 'Sin guías para mostrar'}</strong><span>Cuando despacho te cargue guías en zona aparecerán aquí automáticamente.</span></div> : <div className="table-wrap">
        <table className="ops-table">
          <thead><tr><th>GUÍA</th><th>DESTINATARIO Y DIRECCIÓN</th><th>ZONA / MUNICIPIO</th><th>ESTADO</th><th>ACCIONES</th></tr></thead>
          <tbody>
            {visible.map((row) => {
              const canManage = row.estado === 'EN ZONA'
              return <tr key={row.guia}>
                <td><strong className="guide-number">{row.guia}</strong><small className="muted" style={{ display: 'block', marginTop: 2 }}>{row.doc_cargue ? `Planilla #${row.doc_cargue}` : ''}</small></td>
                <td>
                  <strong>{row.destinatario}</strong>
                  <div style={{ fontSize: 11, color: '#475467', marginTop: 2 }}>{row.direccion}</div>
                  {row.telefono && <a href={`tel:${row.telefono}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, color: '#5a48d6', marginTop: 2 }}><Phone size={11} />{row.telefono}</a>}
                  {row.comentario1 && <small className="muted" style={{ display: 'block', marginTop: 2 }}>Nota: {row.comentario1}</small>}
                </td>
                <td><strong>{row.zona_cargue || '—'}</strong><small className="muted" style={{ display: 'block' }}>{row.municipio || ''}</small></td>
                <td>
                  <span className={`bulk-pill ${row.estado === 'EN ZONA' ? 'doc' : row.estado === 'DEVOLUCION' ? 'fail' : 'ok'}`}>{row.estado}</span>
                  {row.devolucion && row.devolucion !== 'N/A' && <small className="muted" style={{ display: 'block', marginTop: 3 }}>{row.devolucion}</small>}
                </td>
                <td>
                  {canManage ? <div className="row-icon-actions">
                    <button type="button" className="row-icon-btn success" title="Confirmar entrega" aria-label="Confirmar entrega" onClick={() => openModal(row, 'entrega')}><Check size={15} /></button>
                    <button type="button" className="row-icon-btn danger" title="Registrar devolución" aria-label="Registrar devolución" onClick={() => openModal(row, 'devolucion')}><RotateCcw size={15} /></button>
                  </div> : <span className="muted">{row.estado === 'DEVOLUCION' ? 'Devuelta · En revisión oficina' : `Cerrada ${row.fechaentrega || ''}`}</span>}
                </td>
              </tr>
            })}
          </tbody>
        </table>
      </div>}
      <div className="ops-list-footer"><span>Supabase · RPC mercurio_mis_entregas</span><span>Solo ves guías asignadas a tu código</span></div>
    </section>

    {modal && <div className="ops-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setModal(null) }}>
      <section className="ops-dialog smart-dialog" role="dialog" aria-modal="true" aria-labelledby="courier-action-title">
        <div className="dialog-heading">
          <div>
            <span className="eyebrow">{modal.mode === 'entrega' ? 'CONFIRMAR ENTREGA' : 'REPORTAR NOVEDAD / DEVOLUCIÓN'}</span>
            <h2 id="courier-action-title">Guía {modal.row.guia}</h2>
          </div>
          <button className="icon-button" aria-label="Cerrar" onClick={() => setModal(null)}><X size={18} /></button>
        </div>
        <form onSubmit={submitAction}>
          <div className="dialog-body">
            <div className="form-section">
              <div className="form-section-head">
                <span className="form-section-title"><i>1</i>{modal.row.destinatario}</span>
                <span className="smart-pill">{modal.row.municipio || 'En zona'}</span>
              </div>
              <div className="dialog-fields">
                {modal.mode === 'devolucion' && <label className="field-wide">Motivo de devolución <em>*</em>
                  <input list="courier-dev-reasons" required placeholder="Ej. Destinatario ausente, Dirección errada…" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
                  <datalist id="courier-dev-reasons">{reasons.map((r, i) => <option key={`${r.motivo}-${i}`} value={r.motivo} />)}</datalist>
                </label>}
                {modal.mode === 'entrega' && <label className="field-wide">Foto / prueba de entrega (opcional)
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input type="file" accept="image/*,.pdf" capture="environment" onChange={(e) => setFile(e.target.files?.[0] || null)} />
                    {file && <span className="smart-pill"><Camera size={11} /> {file.name}</span>}
                  </div>
                </label>}
                <label className="field-wide">Observaciones (quién recibe o detalle)
                  <input placeholder={modal.mode === 'entrega' ? 'Ej. Recibió titular con cédula…' : 'Ej. Se llamó dos veces sin respuesta…'} value={obs} onChange={(e) => setObs(e.target.value)} />
                </label>
              </div>
            </div>
            {error && <div className="ops-error"><CircleAlert size={15} />{error}</div>}
          </div>
          <div className="dialog-actions">
            <span className="muted">Se registra descarga y trazabilidad en Supabase</span>
            <div className="dialog-actions-right">
              <button type="button" className="outline-button" onClick={() => setModal(null)}>Cancelar</button>
              <button className="primary-button" disabled={busy}>{busy ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}{modal.mode === 'entrega' ? 'Confirmar entrega' : 'Registrar devolución'}</button>
            </div>
          </div>
        </form>
      </section>
    </div>}
  </>
}
