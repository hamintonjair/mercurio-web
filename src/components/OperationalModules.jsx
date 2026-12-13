import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowRight, Building2, Check, CircleAlert, Eye, FilePlus2, LoaderCircle, MapPinned, Pencil, Plus, Printer, Search, Truck, UserRoundPlus, X, ReceiptText, ClipboardCheck } from 'lucide-react'
import { supabase } from '../lib/supabase.js'
import { printInvoiceDocument } from '../lib/printDocuments.js'
import { HelpTip } from './HelpTip.jsx'
import './operations.css'
import './distribution.css'
import './zoning.css'

const localKey = (name) => `mercurio-preview-${name}`
function readLocal(name) {
  try { return JSON.parse(localStorage.getItem(localKey(name)) || '[]') } catch { return [] }
}
function saveLocal(name, rows) { localStorage.setItem(localKey(name), JSON.stringify(rows)) }
function messageOf(error) { return error?.message || 'No fue posible completar la operación.' }

const directoryConfig = {
    clientes: {
    table: 'customers', title: 'Clientes', intro: 'Administra las empresas y personas que generan envíos.', singular: 'cliente', plural: 'clientes', primary: 'business_name', icon: UserRoundPlus,
    fields: [
      { name: 'business_name', label: 'Nombre o razón social', required: true },
      { name: 'code', label: 'Código de cliente' },
      { name: 'tax_id', label: 'NIT / identificación' },
      { name: 'contact_name', label: 'Persona de contacto' },
      { name: 'email', label: 'Correo', type: 'email' },
      { name: 'phone', label: 'Teléfono' },
      { name: 'city', label: 'Ciudad' },
      { name: 'address', label: 'Dirección' },
    ], columns: [{ name: 'business_name', label: 'CLIENTE' }, { name: 'tax_id', label: 'IDENTIFICACIÓN' }, { name: 'contact_name', label: 'CONTACTO' }, { name: 'city', label: 'CIUDAD' }],
  },
  agencias: {
    table: 'agencies', title: 'Agencias', intro: 'Organiza los puntos de operación y sus datos de contacto.', singular: 'agencia', plural: 'agencias', primary: 'name', icon: Building2,
    fields: [
      { name: 'name', label: 'Nombre de agencia', required: true },
      { name: 'code', label: 'Código', required: true },
      { name: 'city', label: 'Ciudad', required: true },
      { name: 'phone', label: 'Teléfono' },
      { name: 'address', label: 'Dirección' },
    ], columns: [{ name: 'name', label: 'AGENCIA' }, { name: 'code', label: 'CÓDIGO' }, { name: 'city', label: 'CIUDAD' }, { name: 'phone', label: 'TELÉFONO' }],
  },
  mensajeros: {
    table: 'couriers', title: 'Mensajeros', intro: 'Administra el personal de entrega y su agencia base.', singular: 'mensajero', plural: 'mensajeros', primary: 'full_name', icon: Truck,
    fields: [{ name: 'full_name', label: 'Nombre completo', required: true }, { name: 'employee_code', label: 'Código de empleado' }, { name: 'phone', label: 'Teléfono' }, { name: 'agency_id', label: 'Agencia base', type: 'relation', relation: 'agencies', optionLabel: 'name' }],
    columns: [{ name: 'full_name', label: 'MENSAJERO' }, { name: 'employee_code', label: 'CÓDIGO' }, { name: 'phone', label: 'TELÉFONO' }, { name: 'agency_id', label: 'AGENCIA' }],
  },
  municipalities: {
    table: 'municipalities', title: 'Municipios', intro: 'Gestiona los municipios y departamentos de cobertura.', singular: 'municipio', plural: 'municipios', primary: 'name', icon: MapPinned,
    fields: [{ name: 'name', label: 'Municipio', required: true }, { name: 'department', label: 'Departamento', required: true }, { name: 'code', label: 'Código de municipio' }, { name: 'postal_code', label: 'Código postal' }],
    columns: [{ name: 'name', label: 'MUNICIPIO' }, { name: 'department', label: 'DEPARTAMENTO' }, { name: 'code', label: 'CÓDIGO' }, { name: 'postal_code', label: 'CÓDIGO POSTAL' }],
  },
  zones: {
    table: 'zones', title: 'Zonas', intro: 'Asigna sectores de operación a los municipios.', singular: 'zona', plural: 'zonas', primary: 'name', icon: MapPinned,
    fields: [{ name: 'name', label: 'Nombre de zona', required: true }, { name: 'code', label: 'Código de zona', required: true }, { name: 'municipality_id', label: 'Municipio', type: 'relation', relation: 'municipalities', optionLabel: 'name', required: true }],
    columns: [{ name: 'name', label: 'ZONA' }, { name: 'code', label: 'CÓDIGO' }, { name: 'municipality_id', label: 'MUNICIPIO' }],
  },
}

function PageHeader({ eyebrow, title, intro, action, help }) {
  return <div className="ops-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}{help && <HelpTip {...help} />}</h1><p>{intro}</p></div>{action}</div>
}

function RecordDialog({ config, initial, onClose, onSave, relations }) {
  const [values, setValues] = useState(() => Object.fromEntries(config.fields.map(({ name }) => [name, initial?.[name] ?? ''])))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const result = await onSave(values, initial?.id)
    if (result.error) { setError(messageOf(result.error)); setBusy(false); return }
    setBusy(false)
    onClose()
  }
  return <div className="ops-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="ops-dialog" role="dialog" aria-modal="true" aria-labelledby="record-dialog-title"><div className="dialog-heading"><div><span className="eyebrow">{initial ? 'ACTUALIZACIÓN' : 'NUEVO REGISTRO'}</span><h2 id="record-dialog-title">{initial ? `Editar ${config.singular}` : `Crear ${config.singular}`}</h2></div><button className="icon-button" onClick={onClose} aria-label="Cerrar"><X size={18} /></button></div><form onSubmit={submit}><div className="dialog-fields">{config.fields.map((field) => <label className={field.name === 'address' ? 'field-wide' : ''} key={field.name}>{field.label}{field.required && <em> *</em>}{field.type === 'relation' ? <select value={values[field.name] || ''} required={field.required} onChange={(event) => setValues({ ...values, [field.name]: event.target.value })}><option value="">Seleccionar {field.label.toLowerCase()}</option>{(relations[field.relation] || []).map((row) => <option key={row.id} value={row.id}>{row[field.optionLabel]}</option>)}</select> : <input autoComplete="off" type={field.type || 'text'} value={values[field.name] || ''} required={field.required} onChange={(event) => setValues({ ...values, [field.name]: event.target.value })} />}</label>)}</div>{error && <div className="ops-error"><CircleAlert size={15} />{error}</div>}<div className="dialog-actions"><button className="outline-button" type="button" onClick={onClose}>Cancelar</button><button className="primary-button" disabled={busy}>{busy ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}{busy ? 'Guardando…' : 'Guardar'}</button></div></form></section></div>
}

export function OperationalDirectory({ type }) {
  const config = directoryConfig[type]
  const Icon = config.icon
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [term, setTerm] = useState('')
  const [editing, setEditing] = useState(null)
  const [creating, setCreating] = useState(false)
  const [creatingClient, setCreatingClient] = useState(false)
  const [includeInactive, setIncludeInactive] = useState(false)
  const [relations, setRelations] = useState({})

  async function reload() {
    setLoading(true)
    setError('')
    if (!supabase) {
      setRows(readLocal(config.table))
      setRelations(Object.fromEntries([...new Set(config.fields.filter((field) => field.relation).map((field) => field.relation))].map((relation) => [relation, readLocal(relation)])))
      setLoading(false)
      return
    }
    const [records, ...related] = await Promise.all([
      supabase.from(config.table).select('*').order(config.primary),
      ...[...new Set(config.fields.filter((field) => field.relation).map((field) => field.relation))].map((relation) => supabase.from(relation).select('*').eq('active', true).order(relation === 'agencies' ? 'name' : 'name')),
    ])
    const { data, error: queryError } = records
    if (queryError) setError(messageOf(queryError))
    else setRows(data || [])
    const relationNames = [...new Set(config.fields.filter((field) => field.relation).map((field) => field.relation))]
    const relationFailure = related.find((result) => result.error)
    if (relationFailure) setError(messageOf(relationFailure.error))
    setRelations(Object.fromEntries(relationNames.map((name, index) => [name, related[index]?.data || []])))
    setLoading(false)
  }
  useEffect(() => { reload() }, [type])
  const valueFor = (row, name) => {
    const field = config.fields.find((item) => item.name === name)
    return field?.relation ? relations[field.relation]?.find((item) => item.id === row[name])?.[field.optionLabel] : row[name]
  }
  const visibleRows = useMemo(() => rows.filter((row) => (includeInactive || row.active !== false) && config.fields.some(({ name }) => String(valueFor(row, name) || '').toLowerCase().includes(term.toLowerCase()))), [rows, term, includeInactive, config, relations])

  async function save(values, id) {
    const record = { ...Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.trim() === '' ? null : value.trim()])), active: true }
    if (!supabase) {
      const previous = readLocal(config.table)
      const next = id ? previous.map((row) => row.id === id ? { ...row, ...record, updated_at: new Date().toISOString() } : row) : [{ ...record, id: crypto.randomUUID(), created_at: new Date().toISOString() }, ...previous]
      saveLocal(config.table, next)
      setRows(next)
      return { data: true }
    }
    const result = id
      ? await supabase.from(config.table).update(record).eq('id', id).select().single()
      : await supabase.from(config.table).insert(record).select().single()
    if (!result.error) await reload()
    return result
  }
  async function toggleActive(row) {
    const updated = { ...row, active: !row.active }
    if (!supabase) {
      const next = readLocal(config.table).map((item) => item.id === row.id ? updated : item)
      saveLocal(config.table, next)
      setRows(next)
      return
    }
    const { error: updateError } = await supabase.from(config.table).update({ active: updated.active }).eq('id', row.id)
    if (updateError) setError(messageOf(updateError))
    else await reload()
  }
  return <>
    <PageHeader eyebrow="GESTIÓN · DIRECTORIO" title={config.title} intro={config.intro} action={<button className="primary-button" onClick={() => setCreating(true)}><Plus size={16} />Nuevo {config.singular}</button>} />
    <section className="panel ops-list-panel"><div className="ops-list-toolbar"><div className="ops-count"><span className="ops-icon"><Icon size={17} /></span><span><strong>{visibleRows.length}</strong> {visibleRows.length === 1 ? config.singular : config.plural}</span></div><div className="ops-list-tools"><label className="ops-search"><Search size={15} /><input placeholder={`Buscar ${config.singular}...`} value={term} onChange={(event) => setTerm(event.target.value)} /></label><label className="inactive-toggle"><input type="checkbox" checked={includeInactive} onChange={(event) => setIncludeInactive(event.target.checked)} />Incluir inactivos</label></div></div>
      {error && <div className="ops-error ops-page-error"><CircleAlert size={15} /><span>{error}<small>Revisa que el esquema esté instalado y que tu cuenta tenga permisos de Mercurio.</small></span></div>}
      {loading ? <div className="ops-state"><LoaderCircle size={18} className="spin" />Cargando {config.title.toLowerCase()}…</div> : visibleRows.length === 0 ? <div className="ops-empty"><div className="ops-empty-icon"><Icon size={22} /></div><strong>{term ? 'No encontramos coincidencias' : `Aún no hay ${config.plural}`}</strong><span>{term ? 'Prueba con otro nombre o código.' : 'Crea el primer registro para comenzar a trabajar.'}</span>{!term && <button className="outline-button" onClick={() => setCreating(true)}><Plus size={15} />Crear {config.singular}</button>}</div> : <div className="table-wrap"><table className="ops-table"><thead><tr>{config.columns.map((column) => <th key={column.name}>{column.label}</th>)}<th>ESTADO</th><th></th></tr></thead><tbody>{visibleRows.map((row) => <tr key={row.id}><td><strong>{row[config.primary] || '—'}</strong></td>{config.columns.filter(({ name }) => name !== config.primary).map(({ name }) => <td key={name}>{valueFor(row, name) || '—'}</td>)}<td><span className={`status ${row.active === false ? 'status-inactivo' : 'status-activo'}`}><i></i>{row.active === false ? 'Inactivo' : 'Activo'}</span></td><td className="ops-row-actions"><button className="row-action" onClick={() => setEditing(row)}>Editar</button><button className="row-action" onClick={() => toggleActive(row)}>{row.active === false ? 'Activar' : 'Desactivar'}</button></td></tr>)}</tbody></table></div>}
      <div className="ops-list-footer"><span>{supabase ? 'Datos de Supabase' : 'Vista previa · datos locales de este navegador'}</span><button className="row-action" onClick={reload}>Actualizar lista <ArrowDown size={13} /></button></div>
    </section>
    {(creating || editing) && <RecordDialog config={config} initial={editing} relations={relations} onClose={() => { setCreating(false); setEditing(null) }} onSave={save} />}
  </>
}

const statusLabel = { created: 'Creada', received: 'Recibida', in_transit: 'En tránsito', out_for_delivery: 'En reparto', delivered: 'Entregada', exception: 'Novedad', returned: 'Devuelta', cancelled: 'Cancelada' }
const guideStatusOptions = Object.entries(statusLabel)
function GuideForm({ customers, agencies, municipalities, onClose, onSave }) {
  const [values, setValues] = useState({ guide_number: '', customer_id: '', origin_agency_id: '', destination_municipality_id: '', recipient_name: '', recipient_phone: '', destination_address: '', service_type: 'Paquetería', piece_count: 1, declared_value: 0, notes: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('')
    const result = await onSave({ ...values, customer_id: values.customer_id || null, origin_agency_id: values.origin_agency_id || null, destination_municipality_id: values.destination_municipality_id || null, piece_count: Number(values.piece_count), declared_value: Number(values.declared_value) })
    if (result.error) { setError(messageOf(result.error)); setBusy(false); return }
    onClose()
  }
  const set = (name, value) => setValues((previous) => ({ ...previous, [name]: value }))
  return <div className="ops-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="ops-dialog guide-dialog" role="dialog" aria-modal="true" aria-labelledby="guide-dialog-title"><div className="dialog-heading"><div><span className="eyebrow">INGRESO DE ENVÍO</span><h2 id="guide-dialog-title">Crear guía</h2></div><button className="icon-button" onClick={onClose} aria-label="Cerrar"><X size={18} /></button></div><form onSubmit={submit}><div className="dialog-fields">
    <label>Número de guía *<input required value={values.guide_number} onChange={(e) => set('guide_number', e.target.value.trim())} placeholder="Ingresa el consecutivo asignado" /></label>
    <label>Cliente<select value={values.customer_id} onChange={(e) => set('customer_id', e.target.value)}><option value="">Seleccionar cliente (opcional)</option>{customers.map((row) => <option key={row.id} value={row.id}>{row.business_name}</option>)}</select></label>
    <label>Agencia de origen<select value={values.origin_agency_id} onChange={(e) => set('origin_agency_id', e.target.value)}><option value="">Seleccionar agencia</option>{agencies.map((row) => <option key={row.id} value={row.id}>{row.name} · {row.city}</option>)}</select></label>
    <label>Municipio de destino<select value={values.destination_municipality_id} onChange={(e) => set('destination_municipality_id', e.target.value)}><option value="">Seleccionar municipio</option>{municipalities.map((row) => <option key={row.id} value={row.id}>{row.name} · {row.department}</option>)}</select></label>
    <label>Destinatario *<input required value={values.recipient_name} onChange={(e) => set('recipient_name', e.target.value)} /></label>
    <label>Teléfono del destinatario<input value={values.recipient_phone} onChange={(e) => set('recipient_phone', e.target.value)} /></label>
    <label className="field-wide">Dirección de entrega *<input required value={values.destination_address} onChange={(e) => set('destination_address', e.target.value)} /></label>
    <label>Tipo de servicio<input required value={values.service_type} onChange={(e) => set('service_type', e.target.value)} /></label>
    <label>Número de piezas<input type="number" min="1" step="1" required value={values.piece_count} onChange={(e) => set('piece_count', e.target.value)} /></label>
    <label>Valor declarado<input type="number" min="0" step="100" value={values.declared_value} onChange={(e) => set('declared_value', e.target.value)} /></label>
    <label className="field-wide">Observaciones<textarea rows="2" value={values.notes} onChange={(e) => set('notes', e.target.value)} /></label>
    </div>{error && <div className="ops-error"><CircleAlert size={15} />{error}</div>}<div className="dialog-actions"><button type="button" className="outline-button" onClick={onClose}>Cancelar</button><button className="primary-button" disabled={busy}>{busy ? <LoaderCircle size={15} className="spin" /> : <FilePlus2 size={15} />}{busy ? 'Guardando…' : 'Crear guía'}</button></div></form></section></div>
}

export function GuideOperations({ type }) {
  const [guides, setGuides] = useState([])
  const [customers, setCustomers] = useState([])
  const [agencies, setAgencies] = useState([])
  const [municipalities, setMunicipalities] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [term, setTerm] = useState('')
  const [creating, setCreating] = useState(false)
  const [creatingClient, setCreatingClient] = useState(false)
  const [tracking, setTracking] = useState(null)
  const isTracking = type === 'seguimiento'
  async function reload() {
    setLoading(true); setError('')
    if (!supabase) {
      setGuides(readLocal('guides'))
      setCustomers(readLocal('customers'))
      setAgencies(readLocal('agencies'))
      setMunicipalities(readLocal('municipalities'))
      setLoading(false); return
    }
    const [guideResult, customerResult, agencyResult, municipalityResult] = await Promise.all([
      supabase.from('guides').select('*').order('created_at', { ascending: false }).limit(100),
      supabase.from('customers').select('id,business_name').eq('active', true).order('business_name'),
      supabase.from('agencies').select('id,name,city').eq('active', true).order('name'),
      supabase.from('municipalities').select('id,name,department').eq('active', true).order('name'),
    ])
    const failure = [guideResult, customerResult, agencyResult, municipalityResult].find((result) => result.error)
    if (failure) setError(messageOf(failure.error))
    setGuides(guideResult.data || []); setCustomers(customerResult.data || []); setAgencies(agencyResult.data || []); setMunicipalities(municipalityResult.data || [])
    setLoading(false)
  }
  useEffect(() => { reload() }, [type])
  const customerMap = useMemo(() => Object.fromEntries(customers.map((row) => [row.id, row.business_name])), [customers])
  const agencyMap = useMemo(() => Object.fromEntries(agencies.map((row) => [row.id, row.name])), [agencies])
  const municipalityMap = useMemo(() => Object.fromEntries(municipalities.map((row) => [row.id, `${row.name}, ${row.department}`])), [municipalities])
  const visible = guides.filter((row) => [row.guide_number, row.recipient_name, row.destination_address].some((value) => String(value || '').toLowerCase().includes(term.toLowerCase())))

  async function saveGuide(values) {
    const record = { ...values, status: 'created' }
    if (!supabase) {
      const next = [{ ...record, id: crypto.randomUUID(), created_at: new Date().toISOString() }, readLocal('guides')].flat()
      saveLocal('guides', next); setGuides(next)
      const events = readLocal('guide_events')
      saveLocal('guide_events', [{ id: crypto.randomUUID(), guide_id: next[0].id, status: 'created', description: 'Guía creada', occurred_at: new Date().toISOString() }, ...events])
      return { data: next[0] }
    }
    const { data, error: insertError } = await supabase.from('guides').insert(record).select().single()
    if (insertError) return { error: insertError }
    await reload()
    return { data }
  }
  async function searchTracking(event) {
    event.preventDefault(); setTracking(null); setError('')
    if (!supabase) {
      const guide = readLocal('guides').find((row) => row.guide_number.toLowerCase() === term.trim().toLowerCase())
      if (!guide) { setError('No encontramos una guía con ese número.'); return }
      setTracking({ guide, events: readLocal('guide_events').filter((item) => item.guide_id === guide.id).sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)) })
      return
    }
    const { data: guide, error: guideError } = await supabase.from('guides').select('*').eq('guide_number', term.trim()).maybeSingle()
    if (guideError) { setError(messageOf(guideError)); return }
    if (!guide) { setError('No encontramos una guía con ese número.'); return }
    const { data: events, error: eventError } = await supabase.from('guide_events').select('*').eq('guide_id', guide.id).order('occurred_at', { ascending: false })
    if (eventError) { setError(messageOf(eventError)); return }
    setTracking({ guide, events: events || [] })
  }
  const title = isTracking ? 'Seguimiento de guías' : type === 'guias' ? 'Guías y manifiestos' : 'Ingreso de envíos'
  return <>
    <PageHeader eyebrow={isTracking ? 'OPERACIÓN · TRAZABILIDAD' : 'OPERACIÓN · ENVÍOS'} title={title} intro={isTracking ? 'Consulta el recorrido y los movimientos registrados de una guía.' : type === 'guias' ? 'Busca guías registradas y revisa su estado actual.' : 'Registra un envío para iniciar su trazabilidad en Mercurio.'} action={!isTracking && <button className="primary-button" onClick={() => setCreating(true)}><Plus size={16} />Crear envío</button>} />
    {isTracking && <form className="tracking-search" onSubmit={searchTracking}><Search size={17} /><input value={term} onChange={(event) => setTerm(event.target.value)} placeholder="Escribe el número de guía" required /><button className="primary-button">Consultar <ArrowRight size={15} /></button></form>}
    {error && <div className="ops-error ops-page-error"><CircleAlert size={15} /><span>{error}{supabase && <small>Verifica los permisos de tu cuenta y que el esquema esté instalado.</small>}</span></div>}
    {isTracking && tracking ? <section className="tracking-card"><div className="tracking-summary"><div><span className="eyebrow">GUÍA</span><h2>{tracking.guide.guide_number}</h2><span className={`status status-${tracking.guide.status}`}><i></i>{statusLabel[tracking.guide.status] || tracking.guide.status}</span></div><div className="tracking-recipient"><strong>{tracking.guide.recipient_name}</strong><span>{tracking.guide.destination_address}</span><small>{municipalityMap[tracking.guide.destination_municipality_id] || ''}</small></div></div><div className="timeline">{tracking.events.length ? tracking.events.map((item) => <div className="timeline-entry" key={item.id}><span className="timeline-dot"></span><div><strong>{statusLabel[item.status] || item.status}</strong><p>{item.description}</p><small>{new Date(item.occurred_at).toLocaleString('es-CO')}</small></div></div>) : <div className="ops-empty compact-empty">No hay movimientos registrados para esta guía.</div>}</div></section> : !isTracking && <section className="panel ops-list-panel"><div className="ops-list-toolbar"><div className="ops-count"><span className="ops-icon"><Truck size={17} /></span><span><strong>{visible.length}</strong> guías recientes</span></div><label className="ops-search"><Search size={15} /><input placeholder="Buscar por guía o destinatario..." value={term} onChange={(event) => setTerm(event.target.value)} /></label></div>{loading ? <div className="ops-state"><LoaderCircle size={18} className="spin" />Cargando guías…</div> : visible.length === 0 ? <div className="ops-empty"><div className="ops-empty-icon"><Truck size={22} /></div><strong>{term ? 'No encontramos coincidencias' : 'Aún no hay guías'}</strong><span>{term ? 'Prueba con otro número o destinatario.' : 'Crea la primera guía para iniciar el seguimiento.'}</span>{!term && <button className="outline-button" onClick={() => setCreating(true)}><Plus size={15} />Crear envío</button>}</div> : <div className="table-wrap"><table className="ops-table"><thead><tr><th>NÚMERO DE GUÍA</th><th>DESTINATARIO</th><th>CLIENTE</th><th>DESTINO</th><th>ESTADO</th><th>CREACIÓN</th></tr></thead><tbody>{visible.map((row) => <tr key={row.id}><td><strong className="guide-number">{row.guide_number}</strong></td><td>{row.recipient_name}</td><td>{customerMap[row.customer_id] || '—'}</td><td>{municipalityMap[row.destination_municipality_id] || row.destination_address}</td><td><span className={`status status-${row.status}`}><i></i>{statusLabel[row.status] || row.status}</span></td><td>{row.created_at ? new Date(row.created_at).toLocaleDateString('es-CO') : '—'}</td></tr>)}</tbody></table></div>}<div className="ops-list-footer"><span>{supabase ? 'Datos de Supabase' : 'Vista previa · datos locales de este navegador'}</span><button className="row-action" onClick={reload}>Actualizar lista <ArrowDown size={13} /></button></div></section>}
    {creating && <GuideForm customers={customers} agencies={agencies} municipalities={municipalities} onClose={() => setCreating(false)} onSave={saveGuide} />}
  </>
}

const nextStatuses = {
  created: ['received'], received: ['in_transit'], in_transit: ['out_for_delivery'],
  out_for_delivery: ['delivered', 'exception'], exception: ['out_for_delivery', 'returned'],
  delivered: [], returned: [], cancelled: [],
}

export function DistributionBoard() {
  const [rows, setRows] = useState([])
  const [drafts, setDrafts] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  async function reload() {
    setLoading(true); setError('')
    if (!supabase) { setRows(readLocal('guides')); setLoading(false); return }
    const { data, error: queryError } = await supabase.from('guides').select('id,guide_number,recipient_name,destination_address,status,created_at').order('created_at', { ascending: false }).limit(200)
    if (queryError) setError(messageOf(queryError)); else setRows(data || [])
    setLoading(false)
  }
  useEffect(() => { reload() }, [])
  async function updateStatus(row) {
    const status = drafts[row.id]
    if (!status) return
    if (!supabase) {
      const next = readLocal('guides').map((item) => item.id === row.id ? { ...item, status, updated_at: new Date().toISOString() } : item)
      saveLocal('guides', next); setRows(next)
      saveLocal('guide_events', [{ id: crypto.randomUUID(), guide_id: row.id, status, description: 'Estado actualizado', occurred_at: new Date().toISOString() }, ...readLocal('guide_events')])
      setDrafts((current) => ({ ...current, [row.id]: '' })); return
    }
    const { error: updateError } = await supabase.from('guides').update({ status }).eq('id', row.id)
    if (updateError) setError(messageOf(updateError)); else { await reload(); setDrafts((current) => ({ ...current, [row.id]: '' })) }
  }
  return <><PageHeader eyebrow="OPERACIÓN · DISTRIBUCIÓN" title="Distribución" intro="Avanza cada envío por sus estados y consulta la cola operativa." action={<button className="outline-button" onClick={reload}>Actualizar <ArrowDown size={13} /></button>} />{error && <div className="ops-error ops-page-error"><CircleAlert size={15} />{error}</div>}<section className="panel ops-list-panel"><div className="ops-list-toolbar"><div className="ops-count"><span className="ops-icon"><MapPinned size={17} /></span><span><strong>{rows.length}</strong> guías en la cola</span></div><span className="ops-muted">El historial se registra automáticamente en cada cambio</span></div>{loading ? <div className="ops-state"><LoaderCircle size={18} className="spin" />Cargando distribución…</div> : rows.length === 0 ? <div className="ops-empty"><div className="ops-empty-icon"><Truck size={22} /></div><strong>La cola está vacía</strong><span>Ingresa una guía para iniciar la operación.</span></div> : <div className="table-wrap"><table className="ops-table"><thead><tr><th>GUÍA</th><th>DESTINATARIO</th><th>DIRECCIÓN</th><th>ESTADO ACTUAL</th><th>AVANZAR ESTADO</th><th></th></tr></thead><tbody>{rows.map((row) => { const options = nextStatuses[row.status] || []; return <tr key={row.id}><td><strong className="guide-number">{row.guide_number}</strong></td><td>{row.recipient_name}</td><td>{row.destination_address}</td><td><span className={`status status-${row.status}`}><i></i>{statusLabel[row.status] || row.status}</span></td><td>{options.length ? <select className="status-select" value={drafts[row.id] || ''} onChange={(event) => setDrafts((current) => ({ ...current, [row.id]: event.target.value }))}><option value="">Seleccionar</option>{options.map((status) => <option key={status} value={status}>{statusLabel[status]}</option>)}</select> : <span className="ops-muted">Sin acciones</span>}</td><td>{options.length > 0 && <button className="row-action" disabled={!drafts[row.id]} onClick={() => updateStatus(row)}>Guardar estado</button>}</td></tr> })}</tbody></table></div>}<div className="ops-list-footer"><span>{supabase ? 'Datos de Supabase' : 'Vista previa · datos locales de este navegador'}</span><button className="row-action" onClick={reload}>Actualizar lista <ArrowDown size={13} /></button></div></section></>
}

export function ZoningDirectory() {
  const [type, setType] = useState('municipalities')
  return <><div className="zoning-tabs" role="tablist" aria-label="Catálogo de zonificación"><button role="tab" aria-selected={type === 'municipalities'} className={type === 'municipalities' ? 'selected' : ''} onClick={() => setType('municipalities')}>Municipios</button><button role="tab" aria-selected={type === 'zones'} className={type === 'zones' ? 'selected' : ''} onClick={() => setType('zones')}>Zonas</button></div><OperationalDirectory key={type} type={type} /></>
}

const invoiceFields = [
  ['id', 'ID factura', 'number', false, true], ['fecha', 'Fecha de registro', 'datetime-local', false, true],
  ['id_cliente', 'ID cliente', 'number', true], ['cliente', 'Cliente / razón social', 'text', true], ['nit', 'NIT', 'text'],
  ['direccion', 'Dirección cliente', 'text'], ['ciudad', 'Ciudad cliente', 'text'], ['telefono', 'Teléfono cliente', 'text'],
  ['fecha_factura', 'Fecha de factura', 'date'], ['fecha_vencimiento', 'Fecha de vencimiento', 'date'],
  ['forma_pago', 'Forma de pago', 'text'], ['concepto', 'Concepto', 'text'], ['valor_letra', 'Valor en letras', 'text'],
  ['subtotal', 'Subtotal', 'number', true], ['iva', 'IVA', 'number', true], ['descuento', 'Descuento', 'number', true],
  ['retefuente', 'Retefuente', 'number', true], ['total', 'Total', 'number', true],
  ['direccion_empresa', 'Dirección empresa', 'text'], ['ciudad_empresa', 'Ciudad empresa', 'text'], ['pbx_empresa', 'PBX empresa', 'text'],
  ['nit_empresa', 'NIT empresa', 'text'], ['regimen_empresa', 'Régimen empresa', 'text'],
  ['resolucion_empresa', 'Resolución empresa', 'text'], ['usuario', 'Usuario', 'text'],
]

function QuickClientModal({ onClose, onCreated }) {
  const [form, setForm] = useState({ nit: '', razon_social: '', direccion: '', municipio: '', telefono: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(e) {
    e.preventDefault()
    if (!supabase) return
    setBusy(true); setError('')
    const { data, error: insErr } = await supabase.schema('legacy').from('tbl_clientes').insert({
      nit: form.nit.trim(),
      razon_social: form.razon_social.trim(),
      direccion: form.direccion.trim(),
      municipio: form.municipio.trim(),
      telefono: form.telefono.trim(),
    }).select('codigo_cliente,razon_social,nit,direccion,municipio,telefono,forma_pago,tiempo_pago').single()
    if (insErr) { setError(messageOf(insErr)); setBusy(false); return }
    setBusy(false)
    onCreated(data)
    onClose()
  }
  return <div className="ops-overlay confirm-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
    <section className="ops-dialog smart-dialog" role="dialog" aria-modal="true" aria-labelledby="quick-client-title" style={{ maxWidth: 480 }}>
      <div className="dialog-heading">
        <div><span className="eyebrow">REGISTRO RÁPIDO · CLIENTES</span><h2 id="quick-client-title">Nuevo cliente</h2></div>
        <button type="button" className="icon-button" aria-label="Cerrar" onClick={onClose}><X size={18} /></button>
      </div>
      <form onSubmit={submit}>
        <div className="dialog-body">
          <div className="form-section">
            <div className="form-section-head"><span className="form-section-title"><i>1</i>Datos principales</span></div>
            <div className="dialog-fields">
              <label>NIT <em>*</em><input required autoFocus value={form.nit} onChange={(e) => setForm((f) => ({ ...f, nit: e.target.value }))} /></label>
              <label>Razón social <em>*</em><input required value={form.razon_social} onChange={(e) => setForm((f) => ({ ...f, razon_social: e.target.value }))} /></label>
              <label>Dirección <em>*</em><input required value={form.direccion} onChange={(e) => setForm((f) => ({ ...f, direccion: e.target.value }))} /></label>
              <label>Municipio <em>*</em><input required value={form.municipio} onChange={(e) => setForm((f) => ({ ...f, municipio: e.target.value }))} /></label>
              <label className="field-wide">Teléfono <em>*</em><input required value={form.telefono} onChange={(e) => setForm((f) => ({ ...f, telefono: e.target.value }))} /></label>
            </div>
          </div>
          {error && <div className="ops-error"><CircleAlert size={15} />{error}</div>}
        </div>
        <div className="dialog-actions">
          <span className="muted">Se guardará en Clientes y se seleccionará automáticamente</span>
          <div className="dialog-actions-right">
            <button type="button" className="outline-button" onClick={onClose}>Cancelar</button>
            <button className="primary-button" disabled={busy}>{busy ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}Guardar cliente</button>
          </div>
        </div>
      </form>
    </section>
  </div>
}

function InvoiceDialog({ initial, clients = [], onClientCreated, onClose, onSave }) {
  const todayIso = new Date().toLocaleDateString('en-CA')
  const [creatingClient, setCreatingClient] = useState(false)
  const [values, setValues] = useState(() => Object.fromEntries(invoiceFields.map(([name]) => [
    name,
    name === 'fecha' ? (initial?.[name] || '').slice(0, 16)
      : initial?.[name] ?? (['id_cliente', 'subtotal', 'iva', 'descuento', 'retefuente', 'total'].includes(name) ? 0
        : ['fecha_factura', 'fecha_vencimiento'].includes(name) ? todayIso
          : name === 'forma_pago' ? 'CONTADO' : ''),
  ])))
  const [showExtra, setShowExtra] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const handleSelectClient = (code) => {
    const c = clients.find((item) => String(item.codigo_cliente) === String(code))
    if (!c) {
      setValues((cur) => ({ ...cur, id_cliente: 0 }))
      return
    }
    const plazo = Math.max(0, Number(c.tiempo_pago || 0))
    const baseDate = values.fecha_factura || todayIso
    const dueDate = new Date(new Date(`${baseDate}T12:00:00`).getTime() + plazo * 86400000).toLocaleDateString('en-CA')
    setValues((cur) => ({
      ...cur,
      id_cliente: Number(c.codigo_cliente),
      cliente: c.razon_social || cur.cliente,
      nit: c.nit || cur.nit,
      direccion: c.direccion || cur.direccion,
      ciudad: c.municipio || cur.ciudad,
      telefono: c.telefono || cur.telefono,
      forma_pago: c.forma_pago || cur.forma_pago || 'CONTADO',
      fecha_factura: baseDate,
      fecha_vencimiento: dueDate,
    }))
  }
  const updateField = (name, val) => {
    setValues((cur) => {
      const next = { ...cur, [name]: val }
      if (['subtotal', 'descuento', 'iva', 'retefuente'].includes(name)) {
        const sub = Number(next.subtotal || 0)
        const desc = Number(next.descuento || 0)
        const iva = Number(next.iva || 0)
        const rete = Number(next.retefuente || 0)
        next.total = Math.max(0, Math.round((sub - desc + iva - rete) * 100) / 100)
      }
      return next
    })
  }
  const clientKeys = ['cliente', 'nit', 'fecha_factura', 'fecha_vencimiento', 'forma_pago', 'concepto']
  const moneyKeys = ['subtotal', 'descuento', 'iva', 'retefuente', 'total']
  const extraFields = invoiceFields.filter(([name]) => name !== 'id_cliente' && !clientKeys.includes(name) && !moneyKeys.includes(name))
  const renderField = ([name, label, type, required, readOnly]) => (
    <label key={name} className={name === 'concepto' ? 'field-wide' : undefined}>
      {label}{required && <em> *</em>}
      <input type={type} step={type === 'number' ? '0.01' : undefined} min={type === 'number' ? '0' : undefined} required={required} disabled={readOnly} value={values[name]} onChange={(event) => updateField(name, event.target.value)} />
    </label>
  )
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('')
    const record = Object.fromEntries(invoiceFields.filter(([, , , , readOnly]) => !readOnly).map(([name, , type]) => [name, values[name] === '' ? null : type === 'number' ? Number(values[name]) : values[name]]))
    const result = await onSave(record, initial?.id)
    if (result.error) { setError(messageOf(result.error)); setBusy(false); return }
    setBusy(false); onClose()
  }
  return <div className="ops-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="ops-dialog invoice-dialog smart-dialog" role="dialog" aria-modal="true" aria-labelledby="invoice-dialog-title">
      <div className="dialog-heading">
        <div><span className="eyebrow">{initial ? 'ACTUALIZACIÓN' : 'NUEVA FACTURA MANUAL'}</span><h2 id="invoice-dialog-title">{initial ? `Factura #${initial.id}` : 'Registrar factura'}</h2></div>
        <button className="icon-button" onClick={onClose} aria-label="Cerrar"><X size={18} /></button>
      </div>
      <form onSubmit={submit}>
        <div className="dialog-body">
          <div className="form-section">
            <div className="form-section-head">
              <span className="form-section-title"><i>1</i>Cliente y fechas</span>
              {Number(values.id_cliente || 0) > 0 && <span className="smart-pill">Cliente #{values.id_cliente}</span>}
            </div>
            <div className="dialog-fields">
              <label className="field-wide">Cliente registrado
                <div className="input-row">
                  <select value={Number(values.id_cliente || 0) > 0 ? String(values.id_cliente) : ''} onChange={(e) => handleSelectClient(e.target.value)}>
                    <option value="">Cliente ocasional / digitar manualmente…</option>
                    {clients.map((c) => <option key={c.codigo_cliente} value={c.codigo_cliente}>{c.razon_social} · NIT {c.nit || '—'} (#{c.codigo_cliente})</option>)}
                  </select>
                  <button type="button" className="mini-btn" onClick={() => setCreatingClient(true)}>+ Registrar cliente</button>
                </div>
              </label>
              {invoiceFields.filter(([n]) => clientKeys.includes(n)).map(renderField)}
            </div>
          </div>
          <div className="form-section">
            <div className="form-section-head">
              <span className="form-section-title"><i>2</i>Valores y total automático</span>
              <span className="smart-pill">Total: {Number(values.total || 0).toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })}</span>
            </div>
            <div className="dialog-fields">{invoiceFields.filter(([n]) => moneyKeys.includes(n)).map(renderField)}</div>
          </div>
          <button type="button" className="collapsible-toggle" onClick={() => setShowExtra(v => !v)}>
            {showExtra ? `− Ocultar dirección y datos de empresa (${extraFields.length})` : `+ Mostrar dirección y datos de empresa (${extraFields.length})`}
          </button>
          <div className="form-section" style={{ display: showExtra ? 'flex' : 'none' }}>
            <div className="form-section-head"><span className="form-section-title"><i>3</i>Dirección y datos fiscales de empresa</span></div>
            <div className="dialog-fields">{extraFields.map(renderField)}</div>
          </div>
          {error && <div className="ops-error"><CircleAlert size={15} />{error}</div>}
        </div>
        <div className="dialog-actions">
          <span className="muted">El total se calcula automáticamente al editar montos</span>
          <div className="dialog-actions-right">
            <button type="button" className="outline-button" onClick={onClose}>Cancelar</button>
            <button className="primary-button" disabled={busy}>{busy ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}{busy ? 'Guardando…' : 'Guardar factura'}</button>
          </div>
        </div>
      </form>
    </section>
    {creatingClient && <QuickClientModal onClose={() => setCreatingClient(false)} onCreated={(created) => {
      if (onClientCreated) onClientCreated(created)
      const plazo = Math.max(0, Number(created.tiempo_pago || 0))
      const baseDate = values.fecha_factura || todayIso
      const dueDate = new Date(new Date(`${baseDate}T12:00:00`).getTime() + plazo * 86400000).toLocaleDateString('en-CA')
      setValues((cur) => ({
        ...cur,
        id_cliente: Number(created.codigo_cliente),
        cliente: created.razon_social || cur.cliente,
        nit: created.nit || cur.nit,
        direccion: created.direccion || cur.direccion,
        ciudad: created.municipio || cur.ciudad,
        telefono: created.telefono || cur.telefono,
        forma_pago: created.forma_pago || 'CONTADO',
        fecha_factura: baseDate,
        fecha_vencimiento: dueDate,
      }))
    }} />}
  </div>
}

export function InvoiceDirectory() {
  const todayIso = new Date().toLocaleDateString('en-CA')
  const thirtyAgo = new Date(Date.now() - 30 * 86400000).toLocaleDateString('en-CA')
  const [tab, setTab] = useState('lista')
  const [rows, setRows] = useState([])
  const [clients, setClients] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [term, setTerm] = useState('')
  const [editing, setEditing] = useState(null)
  const [detailFor, setDetailFor] = useState(null)
  const [creating, setCreating] = useState(false)
  const [creatingClient, setCreatingClient] = useState(false)

  const [autoClient, setAutoClient] = useState('')
  const [autoDesde, setAutoDesde] = useState(thirtyAgo)
  const [autoHasta, setAutoHasta] = useState(todayIso)
  const [autoRemision, setAutoRemision] = useState('')
  const [autoOnlyDelivered, setAutoOnlyDelivered] = useState(false)
  const [autoIva, setAutoIva] = useState('0')
  const [autoDesc, setAutoDesc] = useState('0')
  const [autoRete, setAutoRete] = useState('0')
  const [autoConcepto, setAutoConcepto] = useState('')
  const [autoBusy, setAutoBusy] = useState(false)
  const [preview, setPreview] = useState(null)
  const [generated, setGenerated] = useState(null)
  const [tariffs, setTariffs] = useState([])
  const [selectedTariff, setSelectedTariff] = useState('')
  const [tariffTier, setTariffTier] = useState('1')
  const [tariffNotice, setTariffNotice] = useState('')

  useEffect(() => {
    if (!supabase || !autoClient || Number(autoClient) <= 0) { setTariffs([]); setSelectedTariff(''); return }
    supabase.schema('legacy').from('tbl_clientes_tarifas').select('id,nombre,valor1,valor2,valor3').eq('cliente', Number(autoClient)).order('nombre')
      .then(({ data }) => { setTariffs(data || []); setSelectedTariff(data?.[0]?.id ? String(data[0].id) : '') })
  }, [autoClient])

  async function applyTariff() {
    if (!selectedTariff || !autoClient) return
    setAutoBusy(true); setError(''); setTariffNotice('')
    const { data, error: rpcErr } = await supabase.rpc('mercurio_aplicar_tarifa_guias', {
      p_cliente: Number(autoClient),
      p_tarifa_id: Number(selectedTariff),
      p_tramo: Number(tariffTier || 1),
      p_desde: autoDesde || null,
      p_hasta: autoHasta || null,
      p_remision: autoRemision ? Number(autoRemision) : null,
      p_sobrescribir: false,
    })
    if (rpcErr) setError(messageOf(rpcErr))
    else setTariffNotice(`Tarifa "${data?.tarifa}" (Tramo ${data?.tramo}) aplicada a ${data?.actualizadas ?? 0} guía(s) por ${money(data?.monto_total)}.`)
    setAutoBusy(false)
  }

  async function reload() {
    setLoading(true)
    setError('')
    if (!supabase) {
      setRows(readLocal('tbl_facturas'))
      setLoading(false)
      return
    }
    const [invRes, cliRes] = await Promise.all([
      supabase.schema('legacy').from('tbl_facturas').select('*').order('fecha', { ascending: false }).limit(500),
      supabase.schema('legacy').from('tbl_clientes').select('codigo_cliente,razon_social,nit,direccion,municipio,telefono,forma_pago,tiempo_pago').order('razon_social').limit(500),
    ])
    if (invRes.error) setError(messageOf(invRes.error))
    else setRows(invRes.data || [])
    if (cliRes.data) setClients(cliRes.data)
    setLoading(false)
  }
  useEffect(() => { reload() }, [])

  const visible = rows.filter((row) => `${row.id} ${row.cliente} ${row.nit} ${row.concepto}`.toLowerCase().includes(term.toLowerCase()))
  async function save(record, id) {
    if (!supabase) {
      const previous = readLocal('tbl_facturas')
      const next = id ? previous.map((row) => row.id === id ? { ...row, ...record } : row) : [{ ...record, id: Date.now(), fecha: new Date().toISOString() }, ...previous]
      saveLocal('tbl_facturas', next)
      setRows(next)
      return { data: true }
    }
    const target = supabase.schema('legacy').from('tbl_facturas')
    const result = id ? await target.update(record).eq('id', id).select().single() : await target.insert(record).select().single()
    if (!result.error) await reload()
    return result
  }

  async function runPreview(event) {
    event.preventDefault()
    if (!autoClient || Number(autoClient) <= 0) { setError('Indica un código de cliente válido.'); return }
    if (!supabase) { setError('La preliquidación automática requiere conexión a Supabase.'); return }
    setAutoBusy(true); setError(''); setGenerated(null)
    const { data, error: rpcError } = await supabase.rpc('mercurio_preliquidar_factura', {
      p_cliente: Number(autoClient),
      p_desde: autoDesde || null,
      p_hasta: autoHasta || null,
      p_remision: autoRemision ? Number(autoRemision) : null,
      p_solo_entregadas: autoOnlyDelivered,
    })
    if (rpcError) { setError(messageOf(rpcError)); setPreview(null) }
    else setPreview(data)
    setAutoBusy(false)
  }

  async function runGenerate() {
    if (!preview || !preview.total_guias) return
    setAutoBusy(true); setError('')
    const { data, error: rpcError } = await supabase.rpc('mercurio_generar_factura', {
      p_cliente: Number(autoClient),
      p_desde: autoDesde || null,
      p_hasta: autoHasta || null,
      p_remision: autoRemision ? Number(autoRemision) : null,
      p_solo_entregadas: autoOnlyDelivered,
      p_iva_pct: Number(autoIva || 0),
      p_descuento: Number(autoDesc || 0),
      p_retefuente_pct: Number(autoRete || 0),
      p_concepto: autoConcepto.trim() || null,
    })
    if (rpcError) { setError(messageOf(rpcError)); setAutoBusy(false); return }
    setGenerated(data)
    await reload()
    setAutoBusy(false)
  }

  const previewCalc = preview ? (() => {
    const sub = Number(preview.subtotal || 0)
    const desc = Math.min(Math.max(0, Number(autoDesc || 0)), sub)
    const base = Math.max(0, sub - desc)
    const iva = Math.round(base * Number(autoIva || 0)) / 100
    const rete = Math.round(base * Number(autoRete || 0)) / 100
    return { sub, desc, iva, rete, total: base + iva - rete }
  })() : null

  async function printInvoice(row) {
    let lines = []
    let company = {}
    if (supabase) {
      const [detRes, empRes] = await Promise.all([
        supabase.schema('legacy').from('tbl_facturas_detalle').select('*').eq('factura', row.id).order('id'),
        supabase.schema('legacy').from('tbl_datos_empresa').select('campo,valor'),
      ])
      lines = detRes.data || []
      ;(empRes.data || []).forEach((item) => {
        if (item.campo) company[String(item.campo).toLowerCase()] = item.valor
      })
    } else {
      lines = readLocal('tbl_facturas_detalle').filter((item) => item.factura === row.id)
    }
    printInvoiceDocument(row, lines, company)
  }
  const money = (value) => Number(value || 0).toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })
  return <div className="invoice-page">
    <PageHeader eyebrow="ADMINISTRACIÓN · FACTURACIÓN" title="Facturación" help={{ title: 'Facturación manual vs. automática', summary: 'Emite facturas oficiales en PDF a partir de guías entregadas, remisiones o conceptos manuales.', steps: ['Factura manual: usa "+ Nueva factura manual", selecciona el cliente y los montos se calculan solos.', 'Facturación automática: elige cliente y fechas, decide si marcas "Solo guías entregadas", pulsa "Preliquidar" y luego "Generar factura".'] }} intro="Administra facturas manuales y genera facturación automática por cliente, rango de fechas o remisión." action={<button className="primary-button" onClick={() => setCreating(true)}><Plus size={16} />Nueva factura manual</button>} />
    <div className="dist-tabs" role="tablist" aria-label="Modos de facturación">
      <button type="button" role="tab" aria-selected={tab === 'lista'} className={`dist-tab ${tab === 'lista' ? 'active' : ''}`} onClick={() => { setTab('lista'); setError('') }}>Facturas registradas ({rows.length})</button>
      <button type="button" role="tab" aria-selected={tab === 'auto'} className={`dist-tab ${tab === 'auto' ? 'active' : ''}`} onClick={() => { setTab('auto'); setError('') }}>Facturación automática / remisión</button>
    </div>
    {error && <div className="ops-error ops-page-error"><CircleAlert size={15} /><span>{error}</span></div>}
    {tab === 'auto' ? <section className="panel ops-list-panel">
      <form className="bulk-panel" onSubmit={runPreview}>
        <div className="bulk-grid">
          <label>Cliente registrado *
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <select aria-label="Cliente para facturar" required value={autoClient} onChange={e => { setAutoClient(e.target.value); setPreview(null); setGenerated(null) }} style={{ flex: 1 }}>
                <option value="">{clients.length ? 'Elegir cliente…' : 'Sin clientes registrados'}</option>
                {clients.map(c => <option key={c.codigo_cliente} value={c.codigo_cliente}>{c.razon_social} · NIT {c.nit || '—'} (#{c.codigo_cliente})</option>)}
              </select>
              <button type="button" className="row-icon-btn primary" title="Registrar nuevo cliente" aria-label="Registrar nuevo cliente" onClick={() => setCreatingClient(true)} style={{ height: 34, width: 34, flexShrink: 0 }}><Plus size={15} /></button>
            </div>
          </label>
          <label>Desde<input aria-label="Fecha desde facturación" type="date" value={autoDesde} onChange={e => setAutoDesde(e.target.value)} /></label>
          <label>Hasta<input aria-label="Fecha hasta facturación" type="date" value={autoHasta} onChange={e => setAutoHasta(e.target.value)} /></label>
          <label>Remisión (opcional)<input aria-label="Remisión a facturar" type="number" min="0" placeholder="Todas" value={autoRemision} onChange={e => setAutoRemision(e.target.value)} /></label>
          <label>IVA (%)<input aria-label="Porcentaje IVA" type="number" min="0" max="100" step="0.1" value={autoIva} onChange={e => setAutoIva(e.target.value)} /></label>
          <label>Retefuente (%)<input aria-label="Porcentaje Retefuente" type="number" min="0" max="100" step="0.1" value={autoRete} onChange={e => setAutoRete(e.target.value)} /></label>
          <label>Descuento ($)<input aria-label="Descuento" type="number" min="0" step="100" value={autoDesc} onChange={e => setAutoDesc(e.target.value)} /></label>
          <label>Concepto (opcional)<input aria-label="Concepto de factura" maxLength="250" placeholder="Automático si se deja vacío" value={autoConcepto} onChange={e => setAutoConcepto(e.target.value)} /></label>
        </div>
        <div className="bulk-actions">
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#475467', cursor: 'pointer' }}>
            <input type="checkbox" checked={autoOnlyDelivered} onChange={e => setAutoOnlyDelivered(e.target.checked)} />
            Facturar solo guías entregadas (ENTREGA / EFECTIVA / BAJO PUERTA)
          </label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {tariffs.length > 0 && <>
              <select aria-label="Tarifa del cliente" value={selectedTariff} onChange={e => setSelectedTariff(e.target.value)} style={{ height: 34, borderRadius: 7, border: '1px solid #e2e5ef', padding: '0 8px', fontSize: 12 }}>
                {tariffs.map(t => <option key={t.id} value={t.id}>{t.nombre} (T1:{t.valor1} / T2:{t.valor2} / T3:{t.valor3})</option>)}
              </select>
              <select aria-label="Tramo de tarifa" value={tariffTier} onChange={e => setTariffTier(e.target.value)} style={{ height: 34, borderRadius: 7, border: '1px solid #e2e5ef', padding: '0 8px', fontSize: 12 }}>
                <option value="1">Tramo 1</option><option value="2">Tramo 2</option><option value="3">Tramo 3</option>
              </select>
              <button className="outline-button" type="button" disabled={autoBusy} onClick={applyTariff}>Aplicar tarifa</button>
            </>}
            <button className="outline-button" type="submit" disabled={autoBusy}>{autoBusy ? <LoaderCircle size={15} className="spin" /> : <Search size={15} />}Preliquidar</button>
            {preview && preview.total_guias > 0 && <button className="primary-button" type="button" disabled={autoBusy} onClick={runGenerate}>{autoBusy ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}Generar factura ({money(previewCalc.total)})</button>}
          </div>
        </div>
        {tariffNotice && <div className="bulk-summary"><span className="bulk-pill ok">{tariffNotice}</span></div>}
        {generated && <div className="bulk-summary">
          <span className="bulk-pill ok">Factura #{generated.id} generada</span>
          <span>{generated.cliente} · {generated.total_guias} guía(s) · {generated.lineas_creadas} línea(s) · Total <strong>{money(generated.total)}</strong></span>
          <button type="button" className="outline-button" onClick={() => setTab('lista')}>Ver en facturas registradas</button>
        </div>}
      </form>
      {preview && <>
        <div className="stats-grid" style={{ padding: '0 18px 14px' }}>
          <article className="stat-card"><div className="stat-top"><span>Guías a facturar</span></div><div className="stat-value">{preview.total_guias}</div><div className="stat-foot"><span>{preview.cliente?.razon_social}</span></div></article>
          <article className="stat-card"><div className="stat-top"><span>Subtotal</span></div><div className="stat-value">{money(previewCalc.sub)}</div><div className="stat-foot"><span>Descuento: {money(previewCalc.desc)}</span></div></article>
          <article className="stat-card"><div className="stat-top"><span>IVA / Retefuente</span></div><div className="stat-value">{money(previewCalc.iva)}</div><div className="stat-foot"><span>Retefuente: -{money(previewCalc.rete)}</span></div></article>
          <article className="stat-card"><div className="stat-top"><span>Total estimado</span></div><div className="stat-value">{money(previewCalc.total)}</div><div className="stat-foot"><span>Plazo: {preview.cliente?.tiempo_pago ?? 30} días</span></div></article>
        </div>
        {preview.lineas?.length > 0 ? <div className="table-wrap"><table className="ops-table">
          <thead><tr>{['REMISIÓN', 'PRODUCTO', 'ESTADO', 'CANTIDAD', 'VALOR UNITARIO', 'SUBTOTAL'].map(h => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{preview.lineas.map((l, i) => <tr key={`${l.remision}-${l.producto}-${l.estado}-${i}`}><td>{l.remision}</td><td>{l.producto}</td><td>{l.estado}</td><td>{l.cantidad}</td><td>{money(l.valor_unitario)}</td><td><strong>{money(l.subtotal)}</strong></td></tr>)}</tbody>
        </table></div> : <div className="ops-empty"><strong>No hay guías para facturar con estos filtros</strong><span>Verifica el código de cliente, rango de fechas o remisión.</span></div>}
      </>}
      <div className="ops-list-footer"><span>Supabase · RPC mercurio_preliquidar_factura / mercurio_generar_factura</span><span>Crea encabezado + detalle + auditoría</span></div>
    </section> : <section className="panel ops-list-panel">
      <div className="ops-list-toolbar"><div className="ops-count"><span className="ops-icon"><ReceiptText size={17} /></span><span><strong>{visible.length}</strong> facturas</span></div><label className="ops-search"><Search size={15} /><input placeholder="Buscar factura, cliente o NIT..." value={term} onChange={(event) => setTerm(event.target.value)} /></label></div>
      {loading && <div className="ops-state"><LoaderCircle size={18} className="spin" />Cargando facturas…</div>}
      {!loading && visible.length === 0 && <div className="ops-empty"><div className="ops-empty-icon"><ReceiptText size={22} /></div><strong>{term ? 'No encontramos facturas' : 'Aún no hay facturas'}</strong><span>{term ? 'Prueba con otro número, cliente o NIT.' : 'Registra una factura manual o genera una automática por remisión.'}</span>{!term && <button className="outline-button" onClick={() => setTab('auto')}><Plus size={15} />Ir a facturación automática</button>}</div>}
      {!loading && visible.length > 0 && <div className="table-wrap"><table className="ops-table">
        <thead><tr>{['ID','CLIENTE','NIT','FECHA','VENCIMIENTO','SUBTOTAL','IVA','DESCUENTO','RETEFUENTE','TOTAL','USUARIO','REGISTRO','ACCIONES'].map((label, index) => <th key={`${label}-${index}`}>{label}</th>)}</tr></thead>
        <tbody>{visible.map((row) => <tr key={row.id}><td><strong>#{row.id}</strong></td><td>{row.cliente}</td><td>{row.nit || '—'}</td><td>{row.fecha_factura || '—'}</td><td>{row.fecha_vencimiento || '—'}</td><td>{money(row.subtotal)}</td><td>{money(row.iva)}</td><td>{money(row.descuento)}</td><td>{money(row.retefuente)}</td><td><strong>{money(row.total)}</strong></td><td>{row.usuario || '—'}</td><td>{row.fecha || '—'}</td><td><div className="row-icon-actions"><button type="button" className="row-icon-btn" title="Imprimir / PDF factura" aria-label="Imprimir factura" onClick={() => printInvoice(row)}><Printer size={14} /></button><button type="button" className="row-icon-btn primary" title="Ver detalle de factura" aria-label="Ver detalle" onClick={() => setDetailFor(row)}><Eye size={14} /></button><button type="button" className="row-icon-btn" title="Editar factura" aria-label="Editar factura" onClick={() => setEditing(row)}><Pencil size={14} /></button></div></td></tr>)}</tbody>
      </table></div>}
      <div className="ops-list-footer"><span>{supabase ? 'Datos Supabase · legacy.tbl_facturas' : 'Vista previa · datos locales de este navegador'}</span><button className="row-action" onClick={reload}>Actualizar lista <ArrowDown size={13} /></button></div>
    </section>}
    {(creating || editing) && <InvoiceDialog initial={editing} clients={clients} onClientCreated={(c) => setClients((cur) => [...cur, c].sort((a, b) => String(a.razon_social).localeCompare(String(b.razon_social))))} onClose={() => { setCreating(false); setEditing(null) }} onSave={save} />}
    {creatingClient && <QuickClientModal onClose={() => setCreatingClient(false)} onCreated={(c) => {
      setClients((cur) => [...cur, c].sort((a, b) => String(a.razon_social).localeCompare(String(b.razon_social))))
      setAutoClient(String(c.codigo_cliente))
      setPreview(null); setGenerated(null)
    }} />}
    {detailFor && <InvoiceDetailDialog invoice={detailFor} onClose={() => setDetailFor(null)} />}
  </div>
}

function InvoiceDetailDialog({ invoice, onClose }) {
  const [lines, setLines] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const detail = lines[0] || null
  useEffect(() => {
    async function load() {
      if (!supabase) {
        setLines(readLocal('tbl_facturas_detalle').filter((row) => row.factura === invoice.id))
        setLoading(false)
        return
      }
      const { data, error: queryError } = await supabase.schema('legacy').from('tbl_facturas_detalle').select('*').eq('factura', invoice.id).order('id')
      if (queryError) setError(messageOf(queryError)); else setLines(data || [])
      setLoading(false)
    }
    load()
  }, [invoice.id])
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('')
    const form = new FormData(event.currentTarget)
    const record = { factura: invoice.id, descripcion: String(form.get('descripcion') || ''), cantidad: Number(form.get('cantidad')), valor: Number(form.get('valor')), iva: Number(form.get('iva')), total: Number(form.get('total')) }
    let result
    if (!supabase) {
      const rows = readLocal('tbl_facturas_detalle')
      const next = detail ? rows.map((row) => row.id === detail.id ? { ...row, ...record } : row) : [{ ...record, id: Date.now() }, ...rows]
      saveLocal('tbl_facturas_detalle', next); result = { error: null }
    } else {
      const target = supabase.schema('legacy').from('tbl_facturas_detalle')
      result = detail ? await target.update(record).eq('id', detail.id) : await target.insert(record)
    }
    if (result.error) { setError(messageOf(result.error)); setBusy(false); return }
    setBusy(false); onClose()
  }
  return <div className="ops-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="ops-dialog invoice-line-dialog" role="dialog" aria-modal="true" aria-labelledby="invoice-line-title"><div className="dialog-heading"><div><span className="eyebrow">DETALLE DE FACTURA</span><h2 id="invoice-line-title">Factura #{invoice.id} · {invoice.cliente}</h2></div><button className="icon-button" onClick={onClose} aria-label="Cerrar"><X size={18} /></button></div>
    {loading ? <div className="ops-state"><LoaderCircle size={18} className="spin" />Cargando detalle…</div> : <>
      {lines.length > 1 && <div className="table-wrap" style={{ marginBottom: 14 }}><table className="ops-table"><thead><tr>{['DESCRIPCIÓN','CANT.','VALOR','IVA','TOTAL'].map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{lines.map(l => <tr key={l.id}><td>{l.descripcion}</td><td>{l.cantidad}</td><td>{Number(l.valor||0).toLocaleString('es-CO')}</td><td>{Number(l.iva||0).toLocaleString('es-CO')}</td><td><strong>{Number(l.total||0).toLocaleString('es-CO')}</strong></td></tr>)}</tbody></table></div>}
      <form onSubmit={submit}><div className="invoice-fields invoice-line-fields"><label>ID detalle<input value={detail?.id ?? 'Se asigna al guardar'} disabled readOnly /></label><label>ID factura<input value={invoice.id} disabled readOnly /></label><label className="field-wide">Descripción<input name="descripcion" required defaultValue={detail?.descripcion || ''} /></label><label>Cantidad<input name="cantidad" type="number" step="1" min="1" required defaultValue={detail?.cantidad ?? 1} /></label><label>Valor<input name="valor" type="number" step="0.01" min="0" required defaultValue={detail?.valor ?? 0} /></label><label>IVA<input name="iva" type="number" step="0.01" min="0" required defaultValue={detail?.iva ?? 0} /></label><label>Total<input name="total" type="number" step="0.01" min="0" required defaultValue={detail?.total ?? 0} /></label></div>{error && <div className="ops-error"><CircleAlert size={15} />{error}</div>}<div className="dialog-actions"><button type="button" className="outline-button" onClick={onClose}>Cancelar</button><button className="primary-button" disabled={busy}>{busy ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}{busy ? 'Guardando…' : detail ? 'Actualizar primera línea' : 'Guardar detalle'}</button></div></form>
    </>}</section></div>
}

export function AuditDirectory() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [term, setTerm] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  async function reload() {
    setLoading(true); setError('')
    if (!supabase) { setRows(readLocal('acciones')); setLoading(false); return }
    const { data, error: queryError } = await supabase.schema('legacy').from('acciones').select('id,usuario,accion,guia,fecha').order('fecha', { ascending: false }).limit(500)
    if (queryError) setError(messageOf(queryError)); else setRows(data || [])
    setLoading(false)
  }
  useEffect(() => { reload() }, [])
  const visible = rows.filter((row) => `${row.id} ${row.usuario} ${row.accion} ${row.guia}`.toLowerCase().includes(term.toLowerCase()))
  const totalPages = Math.max(1, Math.ceil(visible.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const start = (safePage - 1) * pageSize
  const paged = visible.slice(start, start + pageSize)
  return <>
    <PageHeader eyebrow="ANÁLISIS · CONTROL" title="Auditoría operativa" intro="Consulta las acciones registradas por usuario y guía en Mercurio." action={<button className="outline-button" onClick={reload}>Actualizar <ArrowDown size={13} /></button>} />
    {error && <div className="ops-error ops-page-error"><CircleAlert size={15} /><span>{error}<small>Confirma que `legacy` esté instalado y expuesto en Supabase Data API.</small></span></div>}
    <section className="panel ops-list-panel">
      <div className="ops-list-toolbar"><div className="ops-count"><span className="ops-icon"><ClipboardCheck size={17} /></span><span><strong>{visible.length}</strong> acciones</span></div><label className="ops-search"><Search size={15} /><input placeholder="Buscar usuario, acción o guía..." value={term} onChange={(event) => { setTerm(event.target.value); setPage(1) }} /></label></div>
      {loading && <div className="ops-state"><LoaderCircle size={18} className="spin" />Cargando auditoría…</div>}
      {!loading && visible.length === 0 && <div className="ops-empty"><div className="ops-empty-icon"><ClipboardCheck size={22} /></div><strong>{term ? 'No encontramos acciones' : 'Aún no hay actividad auditada'}</strong><span>{term ? 'Prueba con otro usuario, acción o número de guía.' : 'Las acciones aparecerán aquí cuando se importe la bitácora de Mercurio.'}</span></div>}
      {!loading && visible.length > 0 && <div className="table-wrap"><table className="ops-table"><thead><tr><th>ID</th><th>USUARIO</th><th>ACCIÓN</th><th>GUÍA</th><th>FECHA</th></tr></thead><tbody>{paged.map((row) => <tr key={row.id}><td>{row.id}</td><td>{row.usuario || '—'}</td><td>{row.accion || '—'}</td><td><strong className="guide-number">{row.guia || '—'}</strong></td><td>{row.fecha ? new Date(row.fecha).toLocaleString('es-CO') : '—'}</td></tr>)}</tbody></table></div>}
      <div className="ops-list-footer">
        <span>{supabase ? 'Datos Supabase · legacy.acciones' : 'Vista previa · datos locales'}{visible.length > 0 ? ` · Mostrando ${start + 1}–${Math.min(start + pageSize, visible.length)} de ${visible.length}` : ''}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {visible.length > 0 && <>
            <select aria-label="Acciones por página" value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1) }} style={{ height: 26, borderRadius: 5, border: '1px solid #e2e5ef', fontSize: 10, padding: '0 6px' }}>
              {[5, 10, 25, 50].map((n) => <option key={n} value={n}>{n} / pág.</option>)}
            </select>
            <button type="button" className="row-action" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Anterior</button>
            <span style={{ fontSize: 10, color: '#475467', fontWeight: 600 }}>Pág. {safePage} / {totalPages}</span>
            <button type="button" className="row-action" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Siguiente</button>
          </>}
          <button className="row-action" onClick={reload}>Actualizar lista <ArrowDown size={13} /></button>
        </div>
      </div>
    </section>
  </>
}
