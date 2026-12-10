import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, Check, CircleAlert, LoaderCircle, PhoneCall, Plus, Search, Trash2, X } from 'lucide-react'
import { supabase } from '../lib/supabase.js'
import { useConfirm } from './ConfirmDialog.jsx'
import { HelpTip } from './HelpTip.jsx'
import './operations.css'
import './distribution.css'

const errorText = (error) => error?.message || 'No se pudo completar la operación.'
const PARENTESCOS = ['TITULAR', 'FAMILIAR', 'RECEPCION', 'PORTERIA', 'COMPAÑERO', 'NO CONTESTA', 'OTRO']
const GESTIONES = [
  { code: 1, label: '1 · Confirmación de entrega' },
  { code: 2, label: '2 · Reprogramación / novedad' },
  { code: 3, label: '3 · Corrección de dirección' },
  { code: 4, label: '4 · No contesta / buzón' },
]

export function TelemarketingCenter() {
  const confirm = useConfirm()
  const [tab, setTab] = useState('llamadas')
  const [calls, setCalls] = useState([])
  const [actions, setActions] = useState([])
  const [guides, setGuides] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [term, setTerm] = useState('')

  // Paginación de a 5
  const [callPage, setCallPage] = useState(1)
  const [actPage, setActPage] = useState(1)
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

  // Modal nueva llamada
  const makeInitialCall = () => ({
    guia: '', proveedor: '', direccion: '', Municipio: '', telefonos: '',
    atendio: '', parentesco: 'TITULAR', telemercadeo: '1', llego: 'SI', atiempo: 'SI',
    barrio: '', email: '', obserbaciones: '', datosAdicionales: '',
  })
  const [callModal, setCallModal] = useState(false)
  const [callForm, setCallForm] = useState(makeInitialCall)

  // Modal nueva acción rápida
  const [actModal, setActModal] = useState(false)
  const [actForm, setActForm] = useState({ guia: '', accion: '' })

  async function reload() {
    setLoading(true); setError('')
    if (!supabase) { setLoading(false); return }
    const [callsRes, actRes, gRes] = await Promise.all([
      supabase.schema('legacy').from('tbl_telemercadeo').select('*').order('llamada', { ascending: false }).limit(500),
      supabase.schema('legacy').from('tbl_telemercadeo_acciones').select('*').order('id', { ascending: false }).limit(500),
      supabase.schema('legacy').from('principal').select('guia,remitente,destinatario,direccion,municipio,telefono,estado,devolucion').order('fechaingreso', { ascending: false, nullsFirst: true }).limit(500),
    ])
    if (callsRes.error) setError(errorText(callsRes.error))
    else setCalls(callsRes.data || [])
    if (!actRes.error) setActions(actRes.data || [])
    if (!gRes.error) setGuides(gRes.data || [])
    setLoading(false)
  }

  useEffect(() => { reload() }, [])

  const guideMap = useMemo(() => Object.fromEntries(guides.map((g) => [g.guia, g])), [guides])

  function handleSelectGuide(guiaCode) {
    const g = guideMap[guiaCode]
    if (!g) { setCallForm((f) => ({ ...f, guia: guiaCode })); return }
    setCallForm((f) => ({
      ...f,
      guia: g.guia,
      proveedor: g.remitente || f.proveedor,
      direccion: g.direccion || f.direccion,
      Municipio: g.municipio || f.Municipio,
      telefonos: g.telefono && g.telefono !== 'SIN TELEFONO' ? g.telefono : '',
      atendio: g.destinatario || f.atendio,
      telemercadeo: g.estado === 'DEVOLUCION' ? '2' : '1',
      llego: ['ENTREGA', 'ENTREGA EFECTIVA', 'ENTREGA BAJO PUERTA'].includes(g.estado) ? 'SI' : 'NO',
    }))
  }

  async function saveCall(event) {
    event.preventDefault()
    if (!supabase) return
    if (!callForm.guia.trim()) { setError('Selecciona o escribe una guía.'); return }
    setBusy(true); setError(''); setNotice('')
    try {
      const { data: { user } } = await supabase.auth.getUser()
      const usuario = (user?.email || user?.id || 'OPERADOR').slice(0, 50)
      const payload = {
        guia: callForm.guia.trim(),
        proveedor: callForm.proveedor.trim() || 'MERCURIO',
        direccion: callForm.direccion.trim() || 'SIN DIRECCION',
        Municipio: callForm.Municipio.trim() || 'SIN MUNICIPIO',
        datosAdicionales: callForm.datosAdicionales.trim(),
        telefonos: callForm.telefonos.trim(),
        telemercadeo: Number(callForm.telemercadeo || 1),
        atendio: callForm.atendio.trim(),
        parentesco: callForm.parentesco || 'TITULAR',
        usuario,
        llego: callForm.llego || '',
        atiempo: callForm.atiempo || '',
        obserbaciones: callForm.obserbaciones.trim(),
        email: callForm.email.trim(),
        barrio: callForm.barrio.trim(),
      }
      const { error: insErr } = await supabase.schema('legacy').from('tbl_telemercadeo').insert(payload)
      if (insErr) { setError(errorText(insErr)); return }
      // Registrar también en bitácora de acciones automáticamente
      const summary = `${GESTIONES.find((g) => String(g.code) === String(callForm.telemercadeo))?.label || 'Llamada'}${callForm.obserbaciones.trim() ? ` · ${callForm.obserbaciones.trim()}` : ''}`
      await supabase.schema('legacy').from('tbl_telemercadeo_acciones').insert({
        guia: payload.guia,
        accion: summary.slice(0, 150),
        usuario,
      })
      setCallModal(false)
      setCallForm(makeInitialCall())
      setNotice(`Llamada registrada para la guía ${payload.guia}.`)
      await reload()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  async function saveAction(event) {
    event.preventDefault()
    if (!supabase || !actForm.guia.trim() || !actForm.accion.trim()) return
    setBusy(true); setError(''); setNotice('')
    try {
      const { data: { user } } = await supabase.auth.getUser()
      const usuario = (user?.email || user?.id || 'OPERADOR').slice(0, 50)
      const { error: insErr } = await supabase.schema('legacy').from('tbl_telemercadeo_acciones').insert({
        guia: actForm.guia.trim(),
        accion: actForm.accion.trim(),
        usuario,
      })
      if (insErr) { setError(errorText(insErr)); return }
      setActModal(false)
      setActForm({ guia: '', accion: '' })
      setNotice(`Acción registrada en la guía ${actForm.guia.trim()}.`)
      await reload()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  async function deleteCall(row) {
    if (!(await confirm({ title: `Eliminar llamada #${row.llamada}`, message: `¿Eliminar el registro de llamada de la guía ${row.guia}?`, confirmText: 'Eliminar', tone: 'danger' }))) return
    const { error: delErr } = await supabase.schema('legacy').from('tbl_telemercadeo').delete().eq('llamada', row.llamada)
    if (delErr) setError(errorText(delErr))
    else reload()
  }

  async function deleteAction(row) {
    if (!(await confirm({ title: 'Eliminar acción de telemercadeo', message: `¿Eliminar esta acción de la guía ${row.guia}?`, confirmText: 'Eliminar', tone: 'danger' }))) return
    const { error: delErr } = await supabase.schema('legacy').from('tbl_telemercadeo_acciones').delete().eq('id', row.id)
    if (delErr) setError(errorText(delErr))
    else reload()
  }

  const visibleCalls = calls.filter((c) => `${c.guia} ${c.proveedor} ${c.Municipio} ${c.atendio} ${c.obserbaciones}`.toLowerCase().includes(term.toLowerCase()))
  const visibleActions = actions.filter((a) => `${a.guia} ${a.accion} ${a.usuario}`.toLowerCase().includes(term.toLowerCase()))
  const callPaged = paginate(visibleCalls, callPage)
  const actPaged = paginate(visibleActions, actPage)

  return <>
    <div className="ops-heading">
      <div>
        <div className="eyebrow">ANÁLISIS · SERVICIO AL CLIENTE</div>
        <h1>Telemercadeo<HelpTip title="¿Para qué sirve Telemercadeo?" summary="Registra llamadas telefónicas a destinatarios para rescatar novedades/devoluciones o confirmar calidad de entrega." steps={['Pulsa "+ Registrar llamada" y elige la guía en el desplegable para auto-rellenar dirección, municipio y teléfono.', 'Indica quién atendió, si llegó a tiempo y las observaciones acordadas.', 'Cada llamada se guarda también automáticamente en Acciones de telemercadeo y alimenta Informes → Telemercadeo.']} /></h1>
        <p>Selecciona una guía para auto-rellenar sus datos y registra llamadas de confirmación o rescate de novedades.</p>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" className="outline-button" onClick={reload}>Actualizar <ArrowDown size={13} /></button>
        <button type="button" className="primary-button" onClick={() => { setError(''); if (tab === 'llamadas') { setCallForm(makeInitialCall()); setCallModal(true) } else { setActForm({ guia: '', accion: '' }); setActModal(true) } }}><Plus size={15} />{tab === 'llamadas' ? 'Registrar llamada' : 'Nueva acción'}</button>
      </div>
    </div>

    <div className="dist-tabs" role="tablist" aria-label="Secciones de telemercadeo">
      <button type="button" role="tab" aria-selected={tab === 'llamadas'} className={`dist-tab ${tab === 'llamadas' ? 'active' : ''}`} onClick={() => { setTab('llamadas'); setTerm('') }}><PhoneCall size={14} />Seguimiento de llamadas ({calls.length})</button>
      <button type="button" role="tab" aria-selected={tab === 'acciones'} className={`dist-tab ${tab === 'acciones' ? 'active' : ''}`} onClick={() => { setTab('acciones'); setTerm('') }}>Acciones de telemercadeo ({actions.length})</button>
    </div>

    {notice && <div className="ops-success ops-page-error"><Check size={15} />{notice}</div>}
    {error && <div className="ops-error ops-page-error"><CircleAlert size={15} />{error}</div>}

    {tab === 'llamadas' ? <section className="panel ops-list-panel">
      <div className="ops-list-toolbar">
        <div className="ops-count"><span className="ops-icon"><PhoneCall size={17} /></span><span><strong>{visibleCalls.length}</strong> llamadas</span></div>
        <label className="ops-search"><Search size={15} /><input placeholder="Buscar guía, destinatario o municipio…" value={term} onChange={(e) => { setTerm(e.target.value); setCallPage(1) }} /></label>
      </div>
      {loading ? <div className="ops-state"><LoaderCircle size={18} className="spin" />Cargando llamadas…</div> : visibleCalls.length === 0 ? <div className="ops-empty"><strong>Aún no hay llamadas registradas</strong><span>Haz clic en "Registrar llamada", elige una guía y sus datos se completarán solos.</span></div> : <><div className="table-wrap">
        <table className="ops-table">
          <thead><tr><th>GUÍA</th><th>ATENDIÓ / PARENTESCO</th><th>MUNICIPIO / DIR.</th><th>¿LLEGÓ?</th><th>¿A TIEMPO?</th><th>OBSERVACIÓN</th><th>FECHA</th><th>ACCIONES</th></tr></thead>
          <tbody>
            {callPaged.items.map((row) => <tr key={row.llamada}>
              <td><strong className="guide-number">{row.guia}</strong><small className="muted" style={{ display: 'block' }}>{row.proveedor}</small></td>
              <td><strong>{row.atendio || '—'}</strong><small className="muted" style={{ display: 'block' }}>{row.parentesco}</small></td>
              <td>{row.Municipio}<small className="muted" style={{ display: 'block' }}>{row.direccion}</small></td>
              <td><span className={`bulk-pill ${row.llego === 'SI' ? 'ok' : 'fail'}`}>{row.llego || '—'}</span></td>
              <td><span className={`bulk-pill ${row.atiempo === 'SI' ? 'ok' : 'doc'}`}>{row.atiempo || '—'}</span></td>
              <td>{row.obserbaciones || '—'}</td>
              <td>{row.fecha ? String(row.fecha).slice(0, 16).replace('T', ' ') : '—'}</td>
              <td><button type="button" className="row-icon-btn danger" title="Eliminar llamada" aria-label="Eliminar llamada" onClick={() => deleteCall(row)}><Trash2 size={14} /></button></td>
            </tr>)}
          </tbody>
        </table>
      </div>{renderPager(callPaged.safe, callPaged.total, setCallPage, visibleCalls.length)}</>}
      <div className="ops-list-footer"><span>Supabase · legacy.tbl_telemercadeo</span><span>Al registrar una llamada también se guarda su acción automática</span></div>
    </section> : <section className="panel ops-list-panel">
      <div className="ops-list-toolbar">
        <div className="ops-count"><span className="ops-icon"><PhoneCall size={17} /></span><span><strong>{visibleActions.length}</strong> acciones</span></div>
        <label className="ops-search"><Search size={15} /><input placeholder="Buscar guía o acción…" value={term} onChange={(e) => { setTerm(e.target.value); setActPage(1) }} /></label>
      </div>
      {loading ? <div className="ops-state"><LoaderCircle size={18} className="spin" />Cargando acciones…</div> : visibleActions.length === 0 ? <div className="ops-empty"><strong>Aún no hay acciones de telemercadeo</strong><span>Las llamadas registradas y acciones manuales aparecerán aquí.</span></div> : <><div className="table-wrap">
        <table className="ops-table">
          <thead><tr><th>ID</th><th>GUÍA</th><th>ACCIÓN / GESTIÓN</th><th>USUARIO</th><th>FECHA</th><th>ACCIONES</th></tr></thead>
          <tbody>
            {actPaged.items.map((row) => <tr key={row.id}>
              <td>#{row.id}</td>
              <td><strong className="guide-number">{row.guia}</strong></td>
              <td>{row.accion}</td>
              <td>{row.usuario}</td>
              <td>{row.fecha ? String(row.fecha).slice(0, 16).replace('T', ' ') : '—'}</td>
              <td><button type="button" className="row-icon-btn danger" title="Eliminar acción" aria-label="Eliminar acción" onClick={() => deleteAction(row)}><Trash2 size={14} /></button></td>
            </tr>)}
          </tbody>
        </table>
      </div>{renderPager(actPaged.safe, actPaged.total, setActPage, visibleActions.length)}</>}
      <div className="ops-list-footer"><span>Supabase · legacy.tbl_telemercadeo_acciones</span></div>
    </section>}

    {callModal && <div className="ops-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setCallModal(false) }}>
      <section className="ops-dialog smart-dialog" role="dialog" aria-modal="true" aria-labelledby="new-call-title">
        <div className="dialog-heading">
          <div><span className="eyebrow">TELEMERCADEO · SEGUIMIENTO</span><h2 id="new-call-title">Registrar llamada</h2></div>
          <button className="icon-button" aria-label="Cerrar" onClick={() => setCallModal(false)}><X size={18} /></button>
        </div>
        <form onSubmit={saveCall}>
          <div className="dialog-body">
            <div className="form-section">
              <div className="form-section-head"><span className="form-section-title"><i>1</i>Guía y datos auto-rellenados</span></div>
              <div className="dialog-fields">
                <label className="field-wide">Guía registrada <em>*</em>
                  <select required value={callForm.guia} onChange={(e) => handleSelectGuide(e.target.value)}>
                    <option value="">Seleccionar guía (auto-rellena dirección, municipio y destinatario)…</option>
                    {guides.map((g) => <option key={g.guia} value={g.guia}>{g.guia} · {g.destinatario} · {g.municipio || '—'} ({g.estado})</option>)}
                  </select>
                </label>
                <label>Remitente / Proveedor<input value={callForm.proveedor} onChange={(e) => setCallForm((f) => ({ ...f, proveedor: e.target.value }))} /></label>
                <label>Municipio<input value={callForm.Municipio} onChange={(e) => setCallForm((f) => ({ ...f, Municipio: e.target.value }))} /></label>
                <label>Dirección<input value={callForm.direccion} onChange={(e) => setCallForm((f) => ({ ...f, direccion: e.target.value }))} /></label>
                <label>Teléfonos<input placeholder="Celular o fijo" value={callForm.telefonos} onChange={(e) => setCallForm((f) => ({ ...f, telefonos: e.target.value }))} /></label>
              </div>
            </div>
            <div className="form-section">
              <div className="form-section-head"><span className="form-section-title"><i>2</i>Resultado de la llamada</span></div>
              <div className="dialog-fields">
                <label>Tipo de gestión
                  <select value={callForm.telemercadeo} onChange={(e) => setCallForm((f) => ({ ...f, telemercadeo: e.target.value }))}>
                    {GESTIONES.map((g) => <option key={g.code} value={g.code}>{g.label}</option>)}
                  </select>
                </label>
                <label>Persona que atendió<input placeholder="Nombre de quien contestó" value={callForm.atendio} onChange={(e) => setCallForm((f) => ({ ...f, atendio: e.target.value }))} /></label>
                <label>Parentesco
                  <select value={callForm.parentesco} onChange={(e) => setCallForm((f) => ({ ...f, parentesco: e.target.value }))}>
                    {PARENTESCOS.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </label>
                <label>¿Llegó el envío?
                  <div className="chip-group">{['SI', 'NO', 'EN CAMINO'].map((v) => <button key={v} type="button" className={`chip ${callForm.llego === v ? 'active' : ''}`} onClick={() => setCallForm((f) => ({ ...f, llego: v }))}>{v}</button>)}</div>
                </label>
                <label>¿Llegó a tiempo?
                  <div className="chip-group">{['SI', 'NO', 'N/A'].map((v) => <button key={v} type="button" className={`chip ${callForm.atiempo === v ? 'active' : ''}`} onClick={() => setCallForm((f) => ({ ...f, atiempo: v }))}>{v}</button>)}</div>
                </label>
                <label className="field-wide">Observaciones / acuerdo de entrega<input placeholder="Ej. Confirma nueva dirección o entrega mañana en la tarde…" value={callForm.obserbaciones} onChange={(e) => setCallForm((f) => ({ ...f, obserbaciones: e.target.value }))} /></label>
              </div>
            </div>
            {error && <div className="ops-error"><CircleAlert size={15} />{error}</div>}
          </div>
          <div className="dialog-actions">
            <span className="muted">Tu usuario y la fecha se guardan automáticamente</span>
            <div className="dialog-actions-right">
              <button type="button" className="outline-button" onClick={() => setCallModal(false)}>Cancelar</button>
              <button className="primary-button" disabled={busy}>{busy ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}Guardar llamada</button>
            </div>
          </div>
        </form>
      </section>
    </div>}

    {actModal && <div className="ops-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setActModal(false) }}>
      <section className="ops-dialog smart-dialog" role="dialog" aria-modal="true" aria-labelledby="new-act-title" style={{ maxWidth: 480 }}>
        <div className="dialog-heading">
          <div><span className="eyebrow">TELEMERCADEO · BITÁCORA</span><h2 id="new-act-title">Registrar acción rápida</h2></div>
          <button className="icon-button" aria-label="Cerrar" onClick={() => setActModal(false)}><X size={18} /></button>
        </div>
        <form onSubmit={saveAction}>
          <div className="dialog-body">
            <div className="form-section">
              <div className="dialog-fields">
                <label className="field-wide">Guía <em>*</em>
                  <select required value={actForm.guia} onChange={(e) => setActForm((f) => ({ ...f, guia: e.target.value }))}>
                    <option value="">Seleccionar guía…</option>
                    {guides.map((g) => <option key={g.guia} value={g.guia}>{g.guia} · {g.destinatario} ({g.estado})</option>)}
                  </select>
                </label>
                <label className="field-wide">Acción / gestión realizada <em>*</em>
                  <input required placeholder="Ej. Se llamó y se reprogramó entrega para mañana" value={actForm.accion} onChange={(e) => setActForm((f) => ({ ...f, accion: e.target.value }))} />
                </label>
              </div>
            </div>
          </div>
          <div className="dialog-actions">
            <span className="muted">Se asocia a tu usuario automáticamente</span>
            <div className="dialog-actions-right">
              <button type="button" className="outline-button" onClick={() => setActModal(false)}>Cancelar</button>
              <button className="primary-button" disabled={busy}>{busy ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}Guardar acción</button>
            </div>
          </div>
        </form>
      </section>
    </div>}
  </>
}
