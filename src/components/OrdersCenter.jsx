import { useEffect, useMemo, useState } from 'react'
import { Archive, ArrowDown, Check, CircleAlert, LoaderCircle, PackageOpen, Pencil, Plus, ReceiptText, Search, Trash2, X } from 'lucide-react'
import { supabase } from '../lib/supabase.js'
import { useConfirm } from './ConfirmDialog.jsx'
import { HelpTip } from './HelpTip.jsx'
import './operations.css'
import './distribution.css'

const errorText = (error) => error?.message || 'No se pudo completar la operación.'
const bogotaToday = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map(({ type, value }) => [type, value]))
  return `${p.year}-${p.month}-${p.day}`
}
const money = (v) => Number(v || 0).toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })

const PRODUCT_PRESETS = ['DOCUMENTOS', 'SOBRES', 'PAQUETERIA', 'ENCOMIENDA', 'EXTRACTOS', 'TARJETAS', 'CORRESPONDENCIA', 'MASIVO']
const TYPE_PRESETS = ['URBANO', 'REGIONAL', 'NACIONAL', 'PRIORITARIO', 'EXPRESS']
const PAY_PRESETS = ['CONTADO', 'CREDITO', 'TRANSFERENCIA']

export function OrdersCenter() {
  const confirm = useConfirm()
  const [orders, setOrders] = useState([])
  const [clients, setClients] = useState([])
  const [activeOrder, setActiveOrder] = useState(null)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [itemsLoading, setItemsLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [term, setTerm] = useState('')

  // Paginación de a 5
  const [ordPage, setOrdPage] = useState(1)
  const [itemPage, setItemPage] = useState(1)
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

  // Modal crear/editar orden
  const makeInitialOrder = () => ({
    cliente: '', remitente: '', nit: '', ciudad: '', direccion: '', telefono: '',
    fecha: bogotaToday(), pago: 'CONTADO', remision_cliente: '',
  })
  const [orderModal, setOrderModal] = useState(false)
  const [editingOrder, setEditingOrder] = useState(null)
  const [form, setForm] = useState(makeInitialOrder)

  // Form producto dentro de orden
  const [prodForm, setProdForm] = useState({ producto: 'DOCUMENTOS', tipo: 'URBANO', valor: '', cantidad: '1' })

  async function reload() {
    setLoading(true); setError('')
    if (!supabase) { setLoading(false); return }
    const [ordRes, cliRes] = await Promise.all([
      supabase.schema('legacy').from('tbl_ordenes').select('remision,ciudad,fecha,pago,remitente,cliente,nit,direccion,telefono,usuario,remision_cliente,modificar,tipo,factura').order('remision', { ascending: false }).limit(500),
      supabase.schema('legacy').from('tbl_clientes').select('codigo_cliente,razon_social,nit,municipio,direccion,telefono,forma_pago').order('razon_social'),
    ])
    if (ordRes.error) setError(errorText(ordRes.error))
    else setOrders(ordRes.data || [])
    if (!cliRes.error) setClients(cliRes.data || [])
    setLoading(false)
  }

  useEffect(() => { reload() }, [])

  const clientMap = useMemo(() => Object.fromEntries(clients.map((c) => [c.codigo_cliente, c])), [clients])

  async function openOrderItems(order) {
    setActiveOrder(order)
    setItemPage(1)
    setItemsLoading(true); setError('')
    if (!supabase) { setItems([]); setItemsLoading(false); return }
    const { data, error: qErr } = await supabase.schema('legacy').from('tbl_ordenes_productos').select('id,remision,producto,tipo,valor,cantidad').eq('remision', order.remision).order('id', { ascending: false })
    if (qErr) setError(errorText(qErr))
    else setItems(data || [])
    setItemsLoading(false)
  }

  function handleSelectClient(code) {
    const c = clients.find((row) => String(row.codigo_cliente) === String(code))
    if (!c) { setForm((f) => ({ ...f, cliente: '' })); return }
    setForm((f) => ({
      ...f,
      cliente: String(c.codigo_cliente),
      remitente: c.razon_social || f.remitente,
      nit: c.nit || f.nit,
      ciudad: c.municipio || f.ciudad,
      direccion: c.direccion || f.direccion,
      telefono: c.telefono || f.telefono,
      pago: c.forma_pago || f.pago || 'CONTADO',
    }))
  }

  function startCreate() {
    setEditingOrder(null)
    setForm(makeInitialOrder())
    setError('')
    setOrderModal(true)
  }

  function startEdit(row) {
    setEditingOrder(row)
    setForm({
      cliente: String(row.cliente || ''),
      remitente: row.remitente || '',
      nit: row.nit || '',
      ciudad: row.ciudad || '',
      direccion: row.direccion || '',
      telefono: row.telefono || '',
      fecha: row.fecha || bogotaToday(),
      pago: row.pago || 'CONTADO',
      remision_cliente: row.remision_cliente === 'N/A' ? '' : (row.remision_cliente || ''),
    })
    setError('')
    setOrderModal(true)
  }

  async function saveOrder(event) {
    event.preventDefault()
    if (!supabase) return
    if (!form.remitente.trim() || !form.ciudad.trim() || !form.nit.trim()) {
      setError('Selecciona un cliente o completa Remitente, NIT y Ciudad.')
      return
    }
    setBusy(true); setError(''); setNotice('')
    try {
      const { data: { user } } = await supabase.auth.getUser()
      const payload = {
        cliente: Number(form.cliente || 0),
        remitente: form.remitente.trim(),
        nit: form.nit.trim(),
        ciudad: form.ciudad.trim(),
        direccion: form.direccion.trim() || 'SIN DIRECCION',
        telefono: form.telefono.trim() || '0',
        fecha: form.fecha || bogotaToday(),
        pago: form.pago.trim() || 'CONTADO',
        remision_cliente: form.remision_cliente.trim() || 'N/A',
        usuario: (user?.email || user?.id || 'ADMIN').slice(0, 50),
      }
      const target = supabase.schema('legacy').from('tbl_ordenes')
      const { data, error: saveErr } = editingOrder
        ? await target.update(payload).eq('remision', editingOrder.remision).select().single()
        : await target.insert(payload).select().single()
      if (saveErr) { setError(errorText(saveErr)); return }
      setOrderModal(false)
      setEditingOrder(null)
      setNotice(editingOrder ? `Remisión #${data.remision} actualizada.` : `Remisión #${data.remision} creada. Ya puedes agregar sus productos abajo.`)
      await reload()
      await openOrderItems(data)
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  async function deleteOrder(row) {
    if (!supabase) return
    if (Number(row.factura || 0) > 0) {
      setError(`La remisión #${row.remision} ya está asociada a la factura #${row.factura} y no puede eliminarse.`)
      return
    }
    if (!(await confirm({ title: `Eliminar remisión #${row.remision}`, message: `Se eliminará la orden #${row.remision} (${row.remitente}) junto con todos sus productos registrados.`, confirmText: 'Eliminar orden', tone: 'danger' }))) return
    setBusy(true); setError(''); setNotice('')
    try {
      await supabase.schema('legacy').from('tbl_ordenes_productos').delete().eq('remision', row.remision)
      const { error: delErr } = await supabase.schema('legacy').from('tbl_ordenes').delete().eq('remision', row.remision)
      if (delErr) { setError(errorText(delErr)); return }
      if (activeOrder?.remision === row.remision) { setActiveOrder(null); setItems([]) }
      setNotice(`Remisión #${row.remision} eliminada.`)
      await reload()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  async function addProductLine(event) {
    event.preventDefault()
    if (!activeOrder || !supabase) return
    const valor = Number(prodForm.valor || 0)
    const cantidad = Number(prodForm.cantidad || 0)
    if (!prodForm.producto.trim() || !prodForm.tipo.trim() || cantidad <= 0) {
      setError('Indica producto, tipo de servicio y una cantidad mayor a 0.')
      return
    }
    setBusy(true); setError(''); setNotice('')
    try {
      const { error: insErr } = await supabase.schema('legacy').from('tbl_ordenes_productos').insert({
        remision: activeOrder.remision,
        producto: prodForm.producto.trim().toUpperCase(),
        tipo: prodForm.tipo.trim().toUpperCase(),
        valor,
        cantidad,
      })
      if (insErr) { setError(errorText(insErr)); return }
      setProdForm((p) => ({ ...p, valor: '', cantidad: '1' }))
      setNotice(`Servicio agregado a la remisión #${activeOrder.remision}.`)
      await openOrderItems(activeOrder)
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  async function billOrder(row) {
    if (!supabase || Number(row.factura || 0) > 0) return
    if (!(await confirm({ title: `Facturar Remisión #${row.remision}`, message: `Se generará la factura en Facturación con todos los productos registrados en la remisión #${row.remision} (${row.remitente}) y la orden quedará marcada como facturada.`, confirmText: 'Generar factura', tone: 'primary' }))) return
    setBusy(true); setError(''); setNotice('')
    try {
      const { data, error: rpcErr } = await supabase.rpc('mercurio_facturar_orden', { p_remision: Number(row.remision), p_iva_pct: 0, p_descuento: 0 })
      if (rpcErr) { setError(errorText(rpcErr)); return }
      setNotice(`Factura #${data?.factura_id} generada por ${money(data?.total)} desde la Remisión #${row.remision}. Ya puedes verla e imprimirla en Facturación.`)
      if (activeOrder?.remision === row.remision) setActiveOrder({ ...row, factura: data?.factura_id })
      await reload()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  async function removeProductLine(line) {
    if (!activeOrder || !supabase) return
    if (!(await confirm({ title: 'Quitar línea de producto', message: `¿Quitar "${line.producto} · ${line.tipo} (x${line.cantidad})" de la remisión #${activeOrder.remision}?`, confirmText: 'Quitar', tone: 'danger' }))) return
    const { error: delErr } = await supabase.schema('legacy').from('tbl_ordenes_productos').delete().eq('id', line.id)
    if (delErr) setError(errorText(delErr))
    else await openOrderItems(activeOrder)
  }

  const visibleOrders = orders.filter((o) => {
    const cli = clientMap[o.cliente]?.razon_social || ''
    return `${o.remision} ${o.remitente || ''} ${cli} ${o.ciudad || ''} ${o.remision_cliente || ''}`.toLowerCase().includes(term.toLowerCase())
  })
  const ordPaged = paginate(visibleOrders, ordPage)
  const itemPaged = paginate(items, itemPage)
  const orderTotal = items.reduce((sum, i) => sum + Number(i.valor || 0) * Number(i.cantidad || 0), 0)
  const orderUnits = items.reduce((sum, i) => sum + Number(i.cantidad || 0), 0)

  return <>
    <div className="ops-heading">
      <div>
        <div className="eyebrow">OPERACIÓN · ÓRDENES Y REMISIONES</div>
        <h1>Órdenes y remisiones<HelpTip title="¿Cómo usar Órdenes y remisiones?" summary="Agrupa lotes de envíos que te entrega un cliente empresarial y factúralos directo en un clic." steps={['1. Haz clic en "+ Nueva orden / remisión" y elige el cliente (sus datos se auto-rellenan).', '2. Agrega los servicios y cantidades (ej. 30 Sobres Urbanos) en el panel de productos.', '3. Cuando esté lista, haz clic en el ícono verde de factura para generar la factura oficial automáticamente.']} /></h1>
        <p>Registra lotes/remisiones de clientes con sus servicios y cantidades asociados para facturarlos fácilmente.</p>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" className="outline-button" onClick={reload}>Actualizar <ArrowDown size={13} /></button>
        <button type="button" className="primary-button" onClick={startCreate}><Plus size={15} />Nueva orden / remisión</button>
      </div>
    </div>

    {notice && <div className="ops-success ops-page-error"><Check size={15} />{notice}</div>}
    {error && <div className="ops-error ops-page-error"><CircleAlert size={15} />{error}</div>}

    {activeOrder && <section className="panel ops-list-panel" style={{ marginBottom: 16, borderColor: '#c9c1fa' }}>
      <div className="ops-list-toolbar" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div className="ops-count">
          <span className="ops-icon"><PackageOpen size={17} /></span>
          <span><strong>Remisión #{activeOrder.remision}</strong> · {activeOrder.remitente} ({activeOrder.ciudad})</span>
          <span className="bulk-pill doc">{orderUnits} pieza(s) · Total {money(orderTotal)}</span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {Number(activeOrder.factura || 0) === 0 && items.length > 0 && <button type="button" className="primary-button" disabled={busy} onClick={() => billOrder(activeOrder)}><ReceiptText size={14} />Generar factura</button>}
          <button type="button" className="outline-button" onClick={() => { setActiveOrder(null); setItems([]) }}>Cerrar panel</button>
        </div>
      </div>
      {Number(activeOrder.factura || 0) === 0 && <form onSubmit={addProductLine} className="bulk-panel" style={{ paddingTop: 12, paddingBottom: 12 }}>
        <div className="bulk-grid">
          <label>Servicio / Producto *
            <select required value={prodForm.producto} onChange={(e) => setProdForm((p) => ({ ...p, producto: e.target.value }))}>
              {PRODUCT_PRESETS.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </label>
          <label>Modalidad / Tipo *
            <select required value={prodForm.tipo} onChange={(e) => setProdForm((p) => ({ ...p, tipo: e.target.value }))}>
              {TYPE_PRESETS.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </label>
          <label>Valor unitario ($) *
            <input type="number" min="0" required value={prodForm.valor} onChange={(e) => setProdForm((p) => ({ ...p, valor: e.target.value }))} placeholder="Ej. 3500" />
          </label>
          <label>Cantidad *
            <input type="number" min="1" required value={prodForm.cantidad} onChange={(e) => setProdForm((p) => ({ ...p, cantidad: e.target.value }))} />
          </label>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <button className="primary-button" disabled={busy} style={{ width: '100%', justifyContent: 'center' }}>
              {busy ? <LoaderCircle size={15} className="spin" /> : <Plus size={15} />}Agregar producto
            </button>
          </div>
        </div>
      </form>}
      {itemsLoading ? <div className="ops-state"><LoaderCircle size={18} className="spin" />Cargando productos de la remisión…</div> : items.length === 0 ? <div className="ops-empty compact-empty"><strong>Sin productos en esta remisión</strong><span>Agrega arriba los tipos de envío y cantidades que entregó el cliente.</span></div> : <><div className="table-wrap">
        <table className="ops-table">
          <thead><tr><th>PRODUCTO</th><th>TIPO</th><th>VALOR UNITARIO</th><th>CANTIDAD</th><th>SUBTOTAL</th><th>ACCIONES</th></tr></thead>
          <tbody>
            {itemPaged.items.map((line) => <tr key={line.id}>
              <td><strong>{line.producto}</strong></td>
              <td>{line.tipo}</td>
              <td>{money(line.valor)}</td>
              <td>{line.cantidad}</td>
              <td><strong>{money(Number(line.valor || 0) * Number(line.cantidad || 0))}</strong></td>
              <td>{Number(activeOrder.factura || 0) === 0 && <button type="button" className="row-icon-btn danger" title="Quitar producto" aria-label="Quitar producto" onClick={() => removeProductLine(line)}><Trash2 size={14} /></button>}</td>
            </tr>)}
          </tbody>
        </table>
      </div>{renderPager(itemPaged.safe, itemPaged.total, setItemPage, items.length)}</>}
    </section>}

    <section className="panel ops-list-panel">
      <div className="ops-list-toolbar">
        <div className="ops-count"><span className="ops-icon"><Archive size={17} /></span><span><strong>{visibleOrders.length}</strong> órdenes / remisiones</span></div>
        <label className="ops-search"><Search size={15} /><input placeholder="Buscar remisión, cliente o ciudad…" value={term} onChange={(e) => { setTerm(e.target.value); setOrdPage(1) }} /></label>
      </div>
      {loading ? <div className="ops-state"><LoaderCircle size={18} className="spin" />Cargando órdenes…</div> : visibleOrders.length === 0 ? <div className="ops-empty"><strong>Aún no hay órdenes registradas</strong><span>Crea la primera orden seleccionando un cliente para agrupar sus envíos.</span></div> : <><div className="table-wrap">
        <table className="ops-table">
          <thead><tr><th>REMISIÓN</th><th>FECHA</th><th>CLIENTE / REMITENTE</th><th>CIUDAD</th><th>PAGO</th><th>REM. CLIENTE</th><th>FACTURA</th><th>ACCIONES</th></tr></thead>
          <tbody>
            {ordPaged.items.map((row) => <tr key={row.remision}>
              <td><strong>#{row.remision}</strong></td>
              <td>{row.fecha || '—'}</td>
              <td><strong>{row.remitente}</strong><small className="muted" style={{ display: 'block' }}>NIT {row.nit || '—'}</small></td>
              <td>{row.ciudad || '—'}</td>
              <td>{row.pago || '—'}</td>
              <td>{row.remision_cliente && row.remision_cliente !== 'N/A' ? row.remision_cliente : '—'}</td>
              <td>{Number(row.factura || 0) > 0 ? <span className="bulk-pill ok">Factura #{row.factura}</span> : <span className="bulk-pill doc">Pendiente</span>}</td>
              <td>
                <div className="row-icon-actions">
                  <button type="button" className="row-icon-btn primary" title="Ver y agregar productos de esta remisión" aria-label="Productos de la remisión" onClick={() => openOrderItems(row)}><PackageOpen size={14} /></button>
                  {Number(row.factura || 0) === 0 && <button type="button" className="row-icon-btn success" title="Generar factura desde esta remisión" aria-label="Facturar remisión" onClick={() => billOrder(row)}><ReceiptText size={14} /></button>}
                  <button type="button" className="row-icon-btn" title="Editar orden" aria-label="Editar orden" disabled={Number(row.factura || 0) > 0} onClick={() => startEdit(row)}><Pencil size={14} /></button>
                  <button type="button" className="row-icon-btn danger" title="Eliminar orden" aria-label="Eliminar orden" disabled={Number(row.factura || 0) > 0} onClick={() => deleteOrder(row)}><Trash2 size={14} /></button>
                </div>
              </td>
            </tr>)}
          </tbody>
        </table>
      </div>{renderPager(ordPaged.safe, ordPaged.total, setOrdPage, visibleOrders.length)}</>}
      <div className="ops-list-footer"><span>Supabase · legacy.tbl_ordenes + tbl_ordenes_productos</span><span>Al elegir un cliente se completan solos NIT, dirección, teléfono y ciudad</span></div>
    </section>

    {orderModal && <div className="ops-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setOrderModal(false) }}>
      <section className="ops-dialog smart-dialog" role="dialog" aria-modal="true" aria-labelledby="order-modal-title">
        <div className="dialog-heading">
          <div><span className="eyebrow">{editingOrder ? `ACTUALIZACIÓN · REMISIÓN #${editingOrder.remision}` : 'NUEVA ORDEN · MERCURIO'}</span><h2 id="order-modal-title">{editingOrder ? 'Editar orden' : 'Crear orden / remisión'}</h2></div>
          <button className="icon-button" aria-label="Cerrar" onClick={() => setOrderModal(false)}><X size={18} /></button>
        </div>
        <form onSubmit={saveOrder}>
          <div className="dialog-body">
            <div className="form-section">
              <div className="form-section-head"><span className="form-section-title"><i>1</i>Cliente y condiciones</span></div>
              <div className="dialog-fields">
                <label className="field-wide">Cliente registrado
                  <select value={form.cliente} onChange={(e) => handleSelectClient(e.target.value)}>
                    <option value="">Seleccionar cliente (auto-rellena los datos)…</option>
                    {clients.map((c) => <option key={c.codigo_cliente} value={c.codigo_cliente}>{c.razon_social} · NIT {c.nit} (#{c.codigo_cliente})</option>)}
                  </select>
                </label>
                <label>Remitente / Razón social <em>*</em><input required value={form.remitente} onChange={(e) => setForm((f) => ({ ...f, remitente: e.target.value }))} /></label>
                <label>NIT <em>*</em><input required value={form.nit} onChange={(e) => setForm((f) => ({ ...f, nit: e.target.value }))} /></label>
                <label>Ciudad <em>*</em><input required value={form.ciudad} onChange={(e) => setForm((f) => ({ ...f, ciudad: e.target.value }))} /></label>
                <label>Fecha <em>*</em><input type="date" required value={form.fecha} onChange={(e) => setForm((f) => ({ ...f, fecha: e.target.value }))} /></label>
                <label>Dirección<input value={form.direccion} onChange={(e) => setForm((f) => ({ ...f, direccion: e.target.value }))} /></label>
                <label>Teléfono<input value={form.telefono} onChange={(e) => setForm((f) => ({ ...f, telefono: e.target.value }))} /></label>
                <div className="field-wide" style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <span style={{ fontSize: 10, fontWeight: 600, color: '#62697a' }}>Forma de pago</span>
                  <div className="chip-group">{PAY_PRESETS.map((p) => <button key={p} type="button" className={`chip ${form.pago === p ? 'active' : ''}`} onClick={() => setForm((f) => ({ ...f, pago: p }))}>{p}</button>)}</div>
                </div>
                <label className="field-wide">Remisión / Orden del cliente (opcional)<input placeholder="Ej. OC-2026-045 (número del documento que entrega el cliente)" value={form.remision_cliente} onChange={(e) => setForm((f) => ({ ...f, remision_cliente: e.target.value }))} /></label>
              </div>
            </div>
            {error && <div className="ops-error"><CircleAlert size={15} />{error}</div>}
          </div>
          <div className="dialog-actions">
            <span className="muted">Tu usuario y número de remisión se asignan automáticamente</span>
            <div className="dialog-actions-right">
              <button type="button" className="outline-button" onClick={() => setOrderModal(false)}>Cancelar</button>
              <button className="primary-button" disabled={busy}>{busy ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}{editingOrder ? 'Actualizar orden' : 'Crear y agregar productos'}</button>
            </div>
          </div>
        </form>
      </section>
    </div>}
  </>
}
