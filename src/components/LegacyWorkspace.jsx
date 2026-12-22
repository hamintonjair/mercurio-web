import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, Check, CircleAlert, Eye, FileBarChart, KeyRound, LoaderCircle, PackageOpen, Pencil, Plus, Save, Search, Settings2, ShieldCheck, Trash2, Truck, Upload, X } from 'lucide-react'
import { supabase } from '../lib/supabase.js'
import { readOfflineFile } from '../lib/offlineVault.js'
import { usePrincipalRealtime } from '../lib/usePrincipalRealtime.js'
import { useConfirm } from './ConfirmDialog.jsx'
import { EmailConfigPanel } from './EmailConfigPanel.jsx'
import { HelpTip } from './HelpTip.jsx'
import { PayrollSettlement } from './PayrollSettlement.jsx'
import { DispatchCenter } from './DispatchCenter.jsx'
import { OrdersCenter } from './OrdersCenter.jsx'
import { TelemarketingCenter } from './TelemarketingCenter.jsx'
import { printCourierManifest } from '../lib/printDocuments.js'
import './operations.css'

const tableSets = {
  agencias: [
    { table: 'tbl_agencias', title: 'Agencias', key: 'id', label: 'Agencia', fields: [['nombre','Nombre de agencia','text',true],['descripcion','Descripción','text',true]], columns: ['id','nombre','descripcion'] },
    { table: 'tbl_agencias_usuarios', title: 'Asignación de usuarios', key: 'id', label: 'Asignación', fields: [['usuario','Usuario','text',true],['agencia','Código de agencia','number',true]], columns: ['id','usuario','agencia'] },
  ],
  clientes: [
    { table: 'tbl_clientes', title: 'Directorio de clientes', key: 'codigo_cliente', label: 'Cliente', fields: [['nit','NIT','text',true],['razon_social','Razón social','text',true],['direccion','Dirección','text',true],['municipio','Municipio','text',true],['telefono','Teléfono','text',true],['barrio','Barrio','text',false],['representante','Representante legal','text',false,'Opcional · nombre del representante para contratos/facturas'],['cedula_representante','Identificación del representante','text',false,'Opcional · cédula del representante legal'],['tiempo_pago','Plazo de pago en días','number',false,'Opcional · días de crédito (ej. 0 contado, 30 días)'],['forma_pago','Forma de pago','text',false,'Opcional · ej. CONTADO, CRÉDITO, TRANSFERENCIA'],['facturacion','Periodicidad de facturación','text',false,'Opcional · ej. MENSUAL, QUINCENAL, POR ENVÍO'],['nombre_contacto','Contacto operativo','text',false,'Opcional · persona encargada de coordinar envíos'],['cargo_contacto','Cargo del contacto','text',false,'Opcional · ej. Jefe de logística, Compras'],['telefono_contacto','Teléfono de contacto','text',false,'Opcional · celular o extensión del contacto'],['mail_contacto','Correo de contacto','email',false,'Opcional · correo principal para facturas y reportes'],['mails','Correos adicionales','text',false,'Opcional · otros correos en copia separados por coma'],['fecha_creacion','Fecha de creación','date',false,'Se asigna hoy automáticamente si se deja vacía'],['codigo_aliado','Código de aliado','number',false,'Opcional · 0 si es cliente directo sin intermediario']], columns: ['codigo_cliente','razon_social','nit','municipio','telefono','nombre_contacto','mail_contacto'] },
    { table: 'tbl_clientes_precios', title: 'Precios por cliente', key: 'id', label: 'Precio', fields: [['codigo_cliente','Cliente','client',true],['numero','Número de precio','number',true,'Ej. 1, 2, 3…'],['nombre','Descripción','text',true,'Ej. Sobre urbano, Paquete nacional'],['precio','Valor ($)','number',true]], columns: ['id','codigo_cliente','numero','nombre','precio'] },
    { table: 'tbl_clientes_tarifas', title: 'Tarifas por cliente', key: 'id', label: 'Tarifa', fields: [['cliente','Cliente','client',true],['nombre','Nombre de tarifa','text',true,'Ej. Tarifa 2026 Urbana'],['valor1','Valor tramo 1 ($)','number',true],['descripcion','Descripción','text',true,'Ej. Hasta 1 kg urbano'],['valor2','Valor tramo 2 ($)','number',false,'Opcional (0 por defecto)'],['valor3','Valor tramo 3 ($)','number',false,'Opcional (0 por defecto)'],['dias1','Días tramo 1','number',false],['dias2','Días tramo 2','number',false],['dias3','Días tramo 3','number',false],['adicional1','Adicional tramo 1 ($)','number',false],['adicional2','Adicional tramo 2 ($)','number',false],['adicional3','Adicional tramo 3 ($)','number',false],['kilo1','Peso tramo 1 (kg)','number',false],['kilo2','Peso tramo 2 (kg)','number',false],['kilo3','Peso tramo 3 (kg)','number',false],['kilo_adicional1','Kilo adicional 1 ($)','number',false],['kilo_adicional2','Kilo adicional 2 ($)','number',false],['kilo_adicional3','Kilo adicional 3 ($)','number',false]], columns: ['id','cliente','nombre','valor1','valor2','valor3','descripcion'] },
  ],
  mensajeros: [
    { table: 'mensajero', title: 'Directorio de mensajeros', key: 'cod_mensa', label: 'Mensajero', fields: [['cedula','Cédula','number',true],['nombre','Nombre completo','text',false],['nombre1','Primer nombre','text',true],['nombre2','Segundo nombre','text',false],['apellido1','Primer apellido','text',false],['apellido2','Segundo apellido','text',false],['zona1','Zona principal','text',false],['zona2','Zona alterna 2','text',false],['zona3','Zona alterna 3','text',false],['direccion','Dirección','text',false],['ciudad','Ciudad','text',false],['telefono1','Teléfono principal','text',false],['telefono2','Teléfono alterno','text',false],['contacto','Contacto','text',false],['referencia','Referencia','text',false],['telefono3','Teléfono adicional','text',false],['precio','Precio (valor base por entrega)','number',false,'Opcional · referencia de pago por guía (la nómina usa valor_mensa)'],['dias','Días (plazo máx. de entrega)','number',false,'Por defecto 2 · ej. 1-2 urbano, 3-5 poblaciones'],['reimpresion','Reimpresiones (opcional · legado)','number',false,'Control interno heredado; puedes dejarlo vacío'],['pueblo','Mensajero de pueblo (s/n)','text',true],['activo','Activo (s/n)','text',true]], columns: ['cod_mensa','cedula','nombre','ciudad','telefono1','zona1','zona2','zona3','activo'] },
  ],
  zonificacion: [
    { table: 'tbl_municipios', title: 'Municipios y códigos DANE', key: 'id', label: 'Municipio', fields: [['codigo_dane','Código DANE','text',true],['codigo_departamento','Código departamento','text',true],['codigo_municipio','Código municipio','text',true],['departamento','Departamento','text',true],['municipio','Municipio','text',true],['prioridad','Prioridad','text',true]], columns: ['id','codigo_dane','departamento','municipio','prioridad'] },
    { table: 'tbl_municipios_homologacion', title: 'Nombres homologados', key: 'id', label: 'Homologación', fields: [['codigo_municipio','Código de municipio','number',true],['escritura','Nombre alternativo','text',true]], columns: ['id','codigo_municipio','escritura'] },
    { table: 'tbl_zonas', title: 'Zonas y límites', key: 'id', label: 'Zona', fields: [['zona','Código','text',true],['nomzona','Nombre','text',true],['municipio','Municipio','text',true],['cruce1','Cruce 1','text',true],['cruce2','Cruce 2','text',true],['lim_sup','Límite superior','number',true],['lim_sup_letra','Letra superior','text',true],['lim_sup_cardinal','Cardinal superior','text',true],['lim_inf','Límite inferior','number',true],['lim_inf_letra','Letra inferior','text',true],['lim_inf_cardinal','Cardinal inferior','text',true],['lim_izq','Límite izquierdo','number',true],['lim_izq_letra','Letra izquierda','text',true],['lim_izq_cardinal','Cardinal izquierda','text',true],['lim_der','Límite derecho','number',true],['lim_der_letra','Letra derecha','text',true],['lim_der_cardinal','Cardinal derecha','text',true],['valor','Valor','number',true],['c1','Regla 1','number',true],['c2','Regla 2','number',true],['c3','Regla 3','number',true],['c4','Regla 4','number',true]], columns: ['id','zona','nomzona','municipio','cruce1','cruce2','valor'] },
    { table: 'zonificacion', title: 'Direcciones zonificadas', key: 'id', label: 'Dirección', fields: [['direccion','Dirección original','text',true],['guia','Número de guía','text',true],['municipio','Municipio','text',true],['nom','Vía principal','text',false],['num1','Número 1','text',false],['letra','Letra','text',false],['sur','Orientación','text',false],['nom2','Vía secundaria','text',true],['num2','Número 2','text',false],['sur2','Orientación 2','text',false],['letra2','Letra 2','text',false],['num3','Número 3','text',false],['resto','Complemento','text',false],['zona','Zona','text',false],['usuario','Usuario','text',true]], columns: ['id','guia','direccion','municipio','zona','usuario'] },
  ],
  contabilidad: [
    { table: 'tbl_nomina', title: 'Cortes de nómina', key: 'id', label: 'Corte', fields: [['usuario','Usuario que liquida','text',true],['fechaInicial','Fecha inicial','date',true],['fechaFinal','Fecha final','date',true]], columns: ['id','usuario','fechaInicial','fechaFinal','fecha'] },
    { table: 'tmp_nomina', title: 'Liquidación por guía', key: 'guia', label: 'Guía', fields: [['usuario','Usuario','text',true],['guia','Número de guía','number',true],['cod_mensa','Mensajero','courier',true],['valor_mensa','Valor mensajero','number',true]], columns: ['usuario','guia','cod_mensa','valor_mensa'] },
    { table: 'tbl_costos_fijos', title: 'Costos fijos', key: 'id', label: 'Concepto', fields: [['cod_mensa','Mensajero','courier',true],['nombre','Concepto','text',true],['valor','Valor ($)','number',true],['porcentaje','Porcentaje (%)','number',true]], columns: ['id','cod_mensa','nombre','valor','porcentaje'] },
  ],
  configuracion: [
    { table: 'tbl_datos_empresa', title: 'Datos de la empresa', key: 'id', label: 'Dato', fields: [['id','Identificador','number',true],['campo','Campo','text',true],['valor','Valor','text',true]], columns: ['id','campo','valor'] },
    { table: '__email_service__', title: 'Servicio de correo', key: 'id', label: 'Correo', fields: [], columns: [] },
    { table: 'tbl_motivos', title: 'Motivos operativos', key: 'id', label: 'Motivo', fields: [['estado','Estado asociado','text',true],['motivo','Motivo','text',true]], columns: ['id','estado','motivo'] },
    { table: 'tbl_variables', title: 'Variables de usuario', key: 'id', label: 'Variable', fields: [['usuario','Usuario','text',true],['variable','Nombre de variable','text',true],['valor','Valor','text',true]], columns: ['id','usuario','variable','valor'] },
    { table: 'tbl_correo_automatico', title: 'Avisos automáticos', key: 'id', label: 'Aviso', fields: [['cliente','Cliente','client',true],['correo','Correo destinatario','email',true],['dias','Días de anticipación','number',true]], columns: ['id','cliente','correo','dias','fecha'] },
    { table: 'tbl_automaticos', title: 'Correos automáticos por cliente', key: 'id', label: 'Regla', fields: [['cliente','Cliente','client',true],['mail','Correo','email',true]], columns: ['id','cliente','mail'] },
  ],
  ordenes: [
    { table: 'tbl_ordenes', title: 'Órdenes y remisiones', key: 'remision', label: 'Orden', fields: [['ciudad','Ciudad','text',true],['fecha','Fecha','date',true],['pago','Forma de pago','text',true],['remitente','Remitente','text',true],['cliente','Código de cliente','number',true],['nit','NIT','text',true],['direccion','Dirección','text',true],['telefono','Teléfono','text',true],['usuario','Usuario','text',true],['remision_cliente','Remisión del cliente','text',true],['modificar','Permite modificar (1/0)','number',false],['tipo','Tipo de orden','number',false],['factura','ID de factura (0 si pendiente)','number',false]], columns: ['remision','fecha','cliente','remitente','ciudad','pago','factura'] },
    { table: 'tbl_ordenes_productos', title: 'Productos por remisión', key: 'id', label: 'Producto', fields: [['remision','Número de remisión','number',true],['producto','Producto','text',true],['tipo','Tipo','text',true],['valor','Valor unitario','number',true],['cantidad','Cantidad','number',true]], columns: ['id','remision','producto','tipo','valor','cantidad'] },
  ],
  despachos: [
    { table: 'tbl_despacho', title: 'Despachos', key: 'id', label: 'Despacho', fields: [['destinatario','ID del destinatario','number',false],['caja','Número de caja','number',false],['fechaCreacion','Fecha de creación','datetime-local',false],['fechaDespacho','Fecha de despacho','datetime-local',false],['estado','Estado','text',false]], columns: ['id','destinatario','caja','fechaCreacion','fechaDespacho','estado'] },
    { table: 'tbl_despacho_destinatarios', title: 'Destinatarios', key: 'id', label: 'Destinatario', fields: [['cliente','Cliente','text',true],['destinatario','Destinatario','text',true],['telefono','Teléfono','text',true],['direccion','Dirección','text',true],['ciudad','Ciudad','text',true]], columns: ['id','cliente','destinatario','telefono','direccion','ciudad'] },
    { table: 'tbl_despacho_pistoleo', title: 'Guías escaneadas', key: 'id', label: 'Guía escaneada', fields: [['guia','Número de guía','text',false],['despacho','ID del despacho','number',false],['caja','Número de caja','number',false]], columns: ['id','guia','despacho','caja'] },
    { table: 'tbl_cargue_planillado', title: 'Planillado de cargue', key: 'id', label: 'Registro planillado', fields: [['guia','Número de guía','text',false],['doc_cargue','Documento de cargue','number',false]], columns: ['id','guia','doc_cargue'] },
  ],
  telemercadeo: [
    { table: 'tbl_telemercadeo', title: 'Seguimiento de llamadas', key: 'llamada', label: 'Llamada', fields: [['guia','Número de guía','number',true],['proveedor','Proveedor','text',true],['direccion','Dirección','text',true],['Municipio','Municipio','text',true],['datosAdicionales','Datos adicionales','text',true],['telefonos','Teléfonos','text',false],['telemercadeo','Código de gestión','number',true],['atendio','Persona que atendió','text',false],['parentesco','Parentesco','text',true],['usuario','Usuario','text',true],['llego','¿Llegó?','text',false],['atiempo','¿Llegó a tiempo?','text',false],['obserbaciones','Observaciones','text',false],['email','Correo','email',false],['barrio','Barrio','text',false]], columns: ['llamada','guia','proveedor','Municipio','telemercadeo','atendio','usuario','fecha'] },
    { table: 'tbl_telemercadeo_acciones', title: 'Acciones de telemercadeo', key: 'id', label: 'Acción', fields: [['guia','Número de guía','number',true],['accion','Acción','text',true],['usuario','Usuario','text',true]], columns: ['id','guia','accion','usuario','fecha'] },
  ],
}

const headings = { id:'ID', usuario:'USUARIO', fechaInicial:'DESDE', fechaFinal:'HASTA', fecha:'FECHA', guia:'GUÍA', cod_mensa:'CÓD. MENSAJERO', valor_mensa:'VALOR', valor:'VALOR', nombre:'NOMBRE', porcentaje:'PORCENTAJE', campo:'CAMPO', estado:'ESTADO', motivo:'MOTIVO', variable:'VARIABLE', cliente:'CLIENTE', correo:'CORREO', mail:'CORREO', dias:'DÍAS' }
// Los valores del informe deben coincidir literalmente con `principal.estado` en Java.
const reportNames = ['Todos los estados','BASE DE DATOS','VERIFICADO','LIBERADO','EN ZONA','ENTREGA','ENTREGA EFECTIVA','ENTREGA BAJO PUERTA','DEVOLUCION','RETENIDO','FALTANTE']
const errorText = (error) => error?.message || 'No se pudo completar la operación.'
const bogotaDate = () => { const p=Object.fromEntries(new Intl.DateTimeFormat('en',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(({type,value})=>[type,value]));return `${p.year}-${p.month}-${p.day}` }

function Header({ icon: Icon, eyebrow, title, intro, action, help }) {
  return <div className="ops-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}{help && <HelpTip {...help} />}</h1><p>{intro}</p></div>{action}</div>
}

const COMPANY_FIELDS = [
  { id: 1, campo: 'nombre', label: 'Razón social / Nombre de la empresa', placeholder: 'Ej. Mercurio Logística S.A.S.' },
  { id: 2, campo: 'nit', label: 'NIT', placeholder: 'Ej. 900123456-7' },
  { id: 3, campo: 'direccion', label: 'Dirección principal', placeholder: 'Ej. Calle 30 # 5-20 Centro' },
  { id: 4, campo: 'ciudad', label: 'Ciudad', placeholder: 'Ej. Quibdó - Chocó' },
  { id: 5, campo: 'pbx', label: 'Teléfono / PBX', placeholder: 'Ej. 604 671 0000 / 310 000 0000' },
  { id: 6, campo: 'regimen', label: 'Régimen tributario', placeholder: 'Ej. Responsable de IVA / No responsable' },
  { id: 7, campo: 'resolucion', label: 'Resolución de facturación DIAN', placeholder: 'Ej. Res. 18764000001 del 2026-01-01 · Rango 1 al 10000' },
]

function CompanySettingsPanel({ rows, onSaved }) {
  const [form, setForm] = useState({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const next = {}
    COMPANY_FIELDS.forEach((f) => {
      const match = rows.find((r) => Number(r.id) === f.id || String(r.campo || '').toLowerCase().includes(f.campo))
      next[f.campo] = match?.valor || ''
    })
    setForm(next)
  }, [rows])

  async function saveCompany(event) {
    event.preventDefault()
    if (!supabase) return
    setBusy(true); setError(''); setNotice('')
    const payload = COMPANY_FIELDS.map((f) => ({ id: f.id, campo: f.campo, valor: String(form[f.campo] || '').trim() }))
    const { error: upErr } = await supabase.schema('legacy').from('tbl_datos_empresa').upsert(payload, { onConflict: 'id' })
    if (upErr) setError(errorText(upErr))
    else { setNotice('Datos fiscales de la empresa guardados. Se usarán automáticamente al generar facturas.'); onSaved() }
    setBusy(false)
  }

  return <section className="panel ops-list-panel" style={{ padding: 20 }}>
    {notice && <div className="ops-success" style={{ marginBottom: 14 }}><Check size={15} />{notice}</div>}
    {error && <div className="ops-error" style={{ marginBottom: 14 }}><CircleAlert size={15} />{error}</div>}
    <form onSubmit={saveCompany}>
      <div className="dialog-fields">
        {COMPANY_FIELDS.map((f) => (
          <label key={f.campo} className={f.campo === 'resolucion' ? 'field-wide' : undefined}>
            {f.label}
            <input placeholder={f.placeholder} value={form[f.campo] || ''} onChange={(e) => setForm((cur) => ({ ...cur, [f.campo]: e.target.value }))} />
          </label>
        ))}
      </div>
      <div className="dialog-actions" style={{ marginTop: 18 }}>
        <span className="muted">Estos datos aparecen en el encabezado de tus facturas PDF</span>
        <button className="primary-button" disabled={busy}>{busy ? <LoaderCircle size={15} className="spin" /> : <Save size={15} />}Guardar datos de empresa</button>
      </div>
    </form>
  </section>
}

export function LegacyWorkspace({ type }) {
  if (type === 'entregas') return <ProofOfDelivery />
  if (type === 'planillado') return <CourierManifest />
  if (type === 'despachos') return <DispatchCenter />
  if (type === 'ordenes') return <OrdersCenter />
  if (type === 'telemercadeo') return <TelemarketingCenter />
  if (type === 'devoluciones') return <PhysicalReturns />
  if (type === 'informes') return <LegacyReports />
  if (type === 'usuarios') return <UserPermissions />
  if (type === 'contabilidad') return <PayrollSettlement renderTables={() => <ConfiguredTables key={type} type={type} />} />
  return <ConfiguredTables key={type} type={type} />
}

function CourierManifest() {
  const [guide,setGuide]=useState(''),[documentNumber,setDocumentNumber]=useState(''),[courier,setCourier]=useState('')
  const [cargues,setCargues]=useState([]),[couriers,setCouriers]=useState([])
  const [loadedGuides,setLoadedGuides]=useState([]),[scannedIds,setScannedIds]=useState(new Set())
  const [loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('')

  const courierMap=useMemo(()=>Object.fromEntries(couriers.map(c=>[String(c.cod_mensa),c.nombre||[c.nombre1,c.nombre2,c.apellido1,c.apellido2].filter(Boolean).join(' ')])),[couriers])
  const activeCourierName=courierMap[String(courier)]||(courier?`Mensajero ${courier}`:'—')

  useEffect(()=>{
    if(!supabase)return
    Promise.all([
      supabase.schema('legacy').from('cargue').select('id,cod_mensa,nombre_mensa,usuario,fecha').order('id',{ascending:false}).limit(100),
      supabase.schema('legacy').from('mensajero').select('cod_mensa,nombre,nombre1,nombre2,apellido1,apellido2').order('cod_mensa'),
      supabase.schema('legacy').from('principal').select('doc_cargue').not('doc_cargue','is',null).limit(2000),
    ]).then(([cRes,mRes,pRes])=>{
      const counts={}
      ;(pRes.data||[]).forEach(r=>{if(r.doc_cargue)counts[r.doc_cargue]=(counts[r.doc_cargue]||0)+1})
      if(!cRes.error)setCargues((cRes.data||[]).map(c=>({...c,guiaCount:counts[c.id]||0})).filter(c=>c.guiaCount>0))
      if(!mRes.error)setCouriers(mRes.data||[])
    })
  },[])

  async function fetchManifest(docNum, courierCode) {
    setLoading(true);setError('');setNotice('')
    if(!docNum){setError('Selecciona una planilla de cargue o ingresa el número de documento.');setLoading(false);return}
    if(!supabase){setLoadedGuides([]);setScannedIds(new Set());setLoading(false);return}
    let q=supabase.schema('legacy').from('principal').select('guia,destinatario,direccion,ciudad,municipio,zona_cargue,estado,cod_mensa,mensajero').eq('doc_cargue',Number(docNum))
    if(courierCode)q=q.eq('cod_mensa',Number(courierCode))
    const [guideResult,manifestResult]=await Promise.all([
      q.order('guia'),
      supabase.schema('legacy').from('tbl_cargue_planillado').select('id,guia').eq('doc_cargue',Number(docNum)).limit(2000),
    ])
    if(guideResult.error){setError(errorText(guideResult.error));setLoadedGuides([]);setLoading(false);return}
    if(manifestResult.error){setError(errorText(manifestResult.error))}
    setLoadedGuides(guideResult.data||[])
    setScannedIds(new Set((manifestResult.data||[]).map(r=>r.guia)))
    setLoading(false)
  }

  async function reload(event) {
    event?.preventDefault()
    await fetchManifest(documentNumber, courier)
  }

  function selectCargue(idStr) {
    const found=cargues.find(c=>String(c.id)===String(idStr))
    if(!found){setDocumentNumber('');setCourier('');setLoadedGuides([]);setScannedIds(new Set());return}
    setDocumentNumber(String(found.id))
    setCourier(String(found.cod_mensa||''))
    fetchManifest(String(found.id), String(found.cod_mensa||''))
  }

  async function scan(event) {
    event.preventDefault();setBusy(true);setError('');setNotice('')
    const next={guia:guide.trim(),doc_cargue:Number(documentNumber)}
    if(!next.guia||next.guia.length>20||!Number.isInteger(next.doc_cargue)||next.doc_cargue<=0){setError('Selecciona una planilla e ingresa una guía válida (máx. 20 caracteres).');setBusy(false);return}
    if(!supabase){setBusy(false);return}
    if(scannedIds.has(next.guia)){setNotice(`La guía ${next.guia} ya estaba verificada en la planilla #${next.doc_cargue}.`);setGuide('');setBusy(false);return}
    const {error:insertError}=await supabase.schema('legacy').from('tbl_cargue_planillado').insert(next)
    if(insertError){setError(errorText(insertError));setBusy(false);return}
    setGuide('')
    await fetchManifest(documentNumber, courier)
    setNotice(`Guía ${next.guia} verificada en la planilla #${next.doc_cargue}.`)
    setBusy(false)
  }

  async function verifyAll() {
    const pending=loadedGuides.filter(g=>!scannedIds.has(g.guia))
    if(!pending.length||!documentNumber||!supabase)return
    setBusy(true);setError('');setNotice('')
    const {error:insErr}=await supabase.schema('legacy').from('tbl_cargue_planillado').insert(pending.map(g=>({guia:g.guia,doc_cargue:Number(documentNumber)})))
    if(insErr){setError(errorText(insErr));setBusy(false);return}
    await fetchManifest(documentNumber, courier)
    setNotice(`${pending.length} guía(s) verificadas en la planilla #${documentNumber}.`)
    setBusy(false)
  }

  const verifiedCount=loadedGuides.filter(g=>scannedIds.has(g.guia)).length

  return <>
    <Header icon={Truck} eyebrow="OPERACIÓN · PLANILLADO" title="Planillado de cargue" help={{ title: '¿Cómo usar Planillado de cargue?', summary: 'Verifica físicamente las guías cargadas a un mensajero antes de salir a reparto e imprime su manifiesto.', steps: ['Elige una planilla reciente creada en Distribución.', 'Escanea con pistola cada guía (o usa "Verificar todas").', 'Haz clic en "Imprimir planilla" para entregar el soporte al mensajero.'] }} intro="Elige una planilla generada en Distribución, verifica físicamente las guías con pistola e imprime el manifiesto del mensajero." action={<div style={{display:'flex',gap:8}}>{loadedGuides.length>0&&verifiedCount<loadedGuides.length&&<button type="button" className="outline-button" disabled={busy} onClick={verifyAll}><Check size={14}/>Verificar todas ({loadedGuides.length-verifiedCount})</button>}<button type="button" className="primary-button" disabled={!loadedGuides.length} onClick={()=>printCourierManifest({documentNumber,courierName:activeCourierName,rows:loadedGuides})}>Imprimir planilla <ArrowDown size={13}/></button></div>} />
    {error&&<div className="ops-error ops-page-error"><CircleAlert size={15}/>{error}</div>}{notice&&<div className="ops-success ops-page-error"><Check size={15}/>{notice}</div>}
    <section className="panel ops-list-panel" style={{padding:20,marginBottom:16}}>
      <form onSubmit={reload} className="bulk-grid">
        <label>Planilla de cargue reciente (creada en Distribución)
          <select value={documentNumber} onChange={e=>selectCargue(e.target.value)}>
            <option value="">{cargues.length?'Elegir planilla…':'Aún no hay planillas (carga guías en Distribución)'}</option>
            {cargues.map(c=><option key={c.id} value={c.id}>Planilla #{c.id} · {courierMap[String(c.cod_mensa)]||c.nombre_mensa||`Mensajero #${c.cod_mensa}`} · {c.guiaCount} guía{c.guiaCount===1?'':'s'} · {String(c.fecha||'').slice(0,10)}</option>)}
          </select>
        </label>
        <label>O buscar por # de documento
          <input type="number" min="1" value={documentNumber} onChange={e=>setDocumentNumber(e.target.value)} placeholder="Ej. 1" />
        </label>
        <div style={{display:'flex',alignItems:'flex-end'}}>
          <button className="outline-button" disabled={loading} style={{height:34}}>{loading?<LoaderCircle className="spin" size={15}/>:<Search size={15}/>}Consultar</button>
        </div>
      </form>
      <form onSubmit={scan} style={{display:'flex',gap:8,marginTop:14,maxWidth:540,alignItems:'center'}}>
        <input aria-label="Guía escaneada" autoComplete="off" maxLength={20} required value={guide} onChange={e=>setGuide(e.target.value)} placeholder="Escanea o escribe la guía para verificarla en esta planilla…" style={{flex:1,height:36,border:'1px solid #e2e5ef',borderRadius:8,padding:'0 12px',fontSize:12}} />
        <button className="primary-button" disabled={busy||!documentNumber} style={{flexShrink:0}}>{busy?<LoaderCircle className="spin" size={15}/>:<Check size={15}/>}Verificar guía</button>
      </form>
    </section>
    <section className="panel ops-list-panel">
      <div className="ops-list-toolbar">
        <div className="ops-count"><span className="ops-icon"><FileBarChart size={17}/></span><span><strong>{verifiedCount} / {loadedGuides.length}</strong> guías verificadas</span></div>
        <span>Planilla #{documentNumber||'—'} · {activeCourierName}</span>
      </div>
      {loading?<div className="ops-state"><LoaderCircle className="spin" size={18}/>Consultando planilla…</div>:loadedGuides.length===0?<div className="ops-empty"><strong>Selecciona una planilla arriba</strong><span>Aquí aparecerán todas las guías cargadas al mensajero para verificarlas e imprimir el manifiesto.</span></div>:<div className="table-wrap"><table className="ops-table"><thead><tr>{['VERIFICACIÓN','GUÍA','DESTINATARIO','DIRECCIÓN','ZONA / MUNICIPIO','ESTADO'].map(label=><th key={label}>{label}</th>)}</tr></thead><tbody>{loadedGuides.map(row=>{const ok=scannedIds.has(row.guia);return <tr key={row.guia}><td><span className={`bulk-pill ${ok?'ok':'doc'}`}>{ok?'Verificada':'Pendiente'}</span></td><td><strong className="guide-number">{row.guia}</strong></td><td>{row.destinatario||'—'}</td><td>{row.direccion||'—'}</td><td>{row.zona_cargue||'—'} <small className="muted">{row.municipio||row.ciudad||''}</small></td><td>{row.estado||'—'}</td></tr>})}</tbody></table></div>}
      <div className="ops-list-footer"><span>Supabase · legacy.cargue + principal + tbl_cargue_planillado</span></div>
    </section>
  </>
}

function PhysicalReturns() {
  const confirm=useConfirm()
  const today=bogotaDate(), monthStart=`${today.slice(0,7)}-01`
  const [documents,setDocuments]=useState([]),[recipients,setRecipients]=useState([]),[clients,setClients]=useState([]),[products,setProducts]=useState([]),[packages,setPackages]=useState([])
  const [activeDoc,setActiveDoc]=useState(null),[from,setFrom]=useState(monthStart),[to,setTo]=useState(today),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('')
  const [recipient,setRecipient]=useState(''),[docComment,setDocComment]=useState(''),[guide,setGuide]=useState(''),[product,setProduct]=useState(''),[box,setBox]=useState('1'),[packageComment,setPackageComment]=useState('')
  const [newRecipient,setNewRecipient]=useState({nombre:'',ciudad:'',direccion:'',cargo:'',empresa:'',telefono:'0',datos_adicionales:''}),[editingRecipient,setEditingRecipient]=useState(null),[newProduct,setNewProduct]=useState({codigo:'',nombre:'',cliente:''}),[editingProduct,setEditingProduct]=useState(null)
  const [docPage,setDocPage]=useState(1),[recPage,setRecPage]=useState(1),[prodPage,setProdPage]=useState(1),[pkgPage,setPkgPage]=useState(1)
  const pageSize=5
  const paginate=(list,p)=>{const total=Math.max(1,Math.ceil(list.length/pageSize));const safe=Math.min(p,total);const start=(safe-1)*pageSize;return{items:list.slice(start,start+pageSize),safe,total}}
  const renderPager=(safe,total,onChange,count)=>count>pageSize&&<div style={{display:'flex',alignItems:'center',justifyContent:'flex-end',gap:8,marginTop:10,fontSize:11,color:'#475467'}}><button type="button" className="row-action" disabled={safe<=1} onClick={()=>onChange(Math.max(1,safe-1))}>Anterior</button><strong>Pág. {safe} / {total}</strong><button type="button" className="row-action" disabled={safe>=total} onClick={()=>onChange(Math.min(total,safe+1))}>Siguiente</button></div>

  async function reload() {
    setLoading(true);setError('');setNotice('')
    if(!supabase){setDocuments(JSON.parse(localStorage.getItem('mercurio-preview-return-docs')||'[]'));setRecipients(JSON.parse(localStorage.getItem('mercurio-preview-return-recipients')||'[]'));setProducts(JSON.parse(localStorage.getItem('mercurio-preview-return-products')||'[]'));setLoading(false);return}
    const [openResult,historyResult,recipientResult,clientResult,productResult]=await Promise.all([
      supabase.schema('legacy').from('documento_devolucion').select('documento,usuario,destinatario,estado,fecha,comentario').eq('estado','abierto').order('fecha',{ascending:false}),
      supabase.schema('legacy').from('documento_devolucion').select('documento,usuario,destinatario,estado,fecha,comentario').neq('estado','abierto').gte('fecha',from).lte('fecha',to).order('fecha',{ascending:false}),
      supabase.schema('legacy').from('destinatario_retorno').select('nombre,ciudad,direccion,cargo,empresa,telefono,datos_adicionales').order('nombre'),
      supabase.schema('legacy').from('tbl_clientes').select('codigo_cliente,razon_social,municipio').order('razon_social'),
      supabase.schema('legacy').from('productos').select('codigo,nombre,cliente').order('nombre'),
    ])
    const failed=[openResult,historyResult,recipientResult,productResult].find(result=>result.error)
    if(failed){setError(errorText(failed.error));setLoading(false);return}
    setDocuments([...(openResult.data||[]),...(historyResult.data||[])])
    setRecipients(recipientResult.data||[]);setClients(clientResult.data||[]);setProducts(productResult.data||[]);setLoading(false)
  }
  useEffect(()=>{reload()},[])

  async function createDocument(event) {
    event.preventDefault();setBusy(true);setError('');setNotice('')
    if(!recipient){setError('Selecciona un destinatario para crear el documento.');setBusy(false);return}
    if(!supabase){const stored=JSON.parse(localStorage.getItem('mercurio-preview-return-docs')||'[]');const created={documento:Date.now(),usuario:'VISTA PREVIA',destinatario:recipient,estado:'abierto',fecha:today,comentario:docComment};localStorage.setItem('mercurio-preview-return-docs',JSON.stringify([created,...stored]));setActiveDoc(created);setPackages([]);setDocComment('');await reload();setNotice(`Documento ${created.documento} creado.`);setBusy(false);return}
    const {data:{user}}=await supabase.auth.getUser()
    const {data,error:insertError}=await supabase.schema('legacy').from('documento_devolucion').insert({usuario:(user?.email||user?.id||'SIN ESPECIFICAR').slice(0,100),destinatario:recipient,estado:'abierto',fecha:today,comentario:docComment}).select('documento,usuario,destinatario,estado,fecha,comentario').single()
    if(insertError){setError(errorText(insertError));setBusy(false);return}
    setActiveDoc(data);setPackages([]);setDocComment('');await reload();setNotice(`Documento ${data.documento} creado.`);setBusy(false)
  }

  async function loadPackages(documentId) {
    setActiveDoc(documents.find(item=>Number(item.documento)===Number(documentId))||activeDoc)
    setError('');setPackages([])
    if(!supabase){const all=JSON.parse(localStorage.getItem('mercurio-preview-return-packages')||'[]');setPackages(all.filter(item=>Number(item.documento)===Number(documentId)));return}
    const {data,error:queryError}=await supabase.schema('legacy').from('retorno_fisicos').select('id,documento,guia,producto,caja,dato_adicional').eq('documento',Number(documentId)).order('id')
    if(queryError)setError(errorText(queryError));else setPackages(data||[])
  }

  async function packGuide(event) {
    event.preventDefault();setBusy(true);setError('');setNotice('')
    try {
      const guideNumber=guide.trim(), boxNumber=Number(box),catalogProduct=products.find(item=>item.codigo===product)
      if(!activeDoc||activeDoc.estado!=='abierto'){setError('Selecciona un documento abierto.');return}
      if(!guideNumber||guideNumber.length>30||!Number.isInteger(boxNumber)||boxNumber<1||boxNumber>127||!catalogProduct){setError('Indica una guía válida (máx. 30 caracteres), una caja entre 1 y 127 y un producto del catálogo.');return}
      if(!supabase){const all=JSON.parse(localStorage.getItem('mercurio-preview-return-packages')||'[]');if(all.some(item=>Number(item.documento)===Number(activeDoc.documento)&&String(item.guia)===guideNumber)){setError('La guía ya está empacada en este documento.');return}const created={id:Date.now(),documento:Number(activeDoc.documento),guia:guideNumber,producto:product,caja:boxNumber,dato_adicional:packageComment};localStorage.setItem('mercurio-preview-return-packages',JSON.stringify([...all,created]));setGuide('');setPackageComment('');setPackages([...packages,created]);setNotice(`Guía ${guideNumber} agregada a la caja ${boxNumber}.`);return}
      const {data:existing,error:lookupError}=await supabase.schema('legacy').from('retorno_fisicos').select('id,caja').eq('documento',Number(activeDoc.documento)).eq('guia',guideNumber).limit(1).maybeSingle()
      if(lookupError){setError(errorText(lookupError));return}
      if(existing){setError(`La guía ya está empacada en la caja ${existing.caja}.`);return}
      const {error:insertError}=await supabase.schema('legacy').from('retorno_fisicos').insert({documento:Number(activeDoc.documento),guia:guideNumber,producto:product,caja:boxNumber,dato_adicional:packageComment})
      if(insertError){setError(errorText(insertError));return}
      setGuide('');setPackageComment('');await loadPackages(activeDoc.documento);setNotice(`Guía ${guideNumber} agregada a la caja ${boxNumber}.`)
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  async function saveRecipient(event) {
    event.preventDefault();setBusy(true);setError('');setNotice('');
    const savedName=newRecipient.nombre.trim()
    if(!supabase){const next=[newRecipient,...recipients];setRecipients(next);localStorage.setItem('mercurio-preview-return-recipients',JSON.stringify(next));setRecipient(savedName);setNewRecipient({nombre:'',ciudad:'',direccion:'',cargo:'',empresa:'',telefono:'0',datos_adicionales:''});setEditingRecipient(null);setNotice('Destinatario guardado.');setBusy(false);return}
    const target=supabase.schema('legacy').from('destinatario_retorno')
    const {error:saveErr}=editingRecipient?await target.update(newRecipient).eq('nombre',editingRecipient):await target.insert(newRecipient)
    if(saveErr)setError(errorText(saveErr));else{setRecipient(savedName);setNewRecipient({nombre:'',ciudad:'',direccion:'',cargo:'',empresa:'',telefono:'0',datos_adicionales:''});setEditingRecipient(null);await reload();setNotice(editingRecipient?`Destinatario "${savedName}" actualizado.`:`Destinatario "${savedName}" agregado y seleccionado.`)}
    setBusy(false)
  }

  async function deleteRecipient(row) {
    if(!(await confirm({title:'Eliminar destinatario de retorno',message:`¿Eliminar a "${row.nombre}" del directorio de retornos?`,confirmText:'Eliminar',tone:'danger'})))return
    const {error:delErr}=await supabase.schema('legacy').from('destinatario_retorno').delete().eq('nombre',row.nombre)
    if(delErr)setError(errorText(delErr));else{if(recipient===row.nombre)setRecipient('');await reload();setNotice(`Destinatario "${row.nombre}" eliminado.`)}
  }

  async function saveProduct(event) {
    event.preventDefault();setBusy(true);setError('');setNotice('');
    if(!supabase){const next=[newProduct,...products];setProducts(next);localStorage.setItem('mercurio-preview-return-products',JSON.stringify(next));setNewProduct({codigo:'',nombre:'',cliente:''});setEditingProduct(null);setNotice('Producto guardado.');setBusy(false);return}
    const target=supabase.schema('legacy').from('productos')
    const {error:saveErr}=editingProduct?await target.update(newProduct).eq('codigo',editingProduct):await target.insert(newProduct)
    if(saveErr)setError(errorText(saveErr));else{setNewProduct({codigo:'',nombre:'',cliente:''});setEditingProduct(null);await reload();setNotice(editingProduct?'Producto actualizado.':'Producto agregado al catálogo.')}
    setBusy(false)
  }

  async function deleteProduct(row) {
    if(!(await confirm({title:'Eliminar producto de retorno',message:`¿Eliminar el producto "${row.codigo} · ${row.nombre}" del catálogo?`,confirmText:'Eliminar',tone:'danger'})))return
    const {error:delErr}=await supabase.schema('legacy').from('productos').delete().eq('codigo',row.codigo)
    if(delErr)setError(errorText(delErr));else{await reload();setNotice(`Producto "${row.nombre}" eliminado.`)}
  }

  async function removePackedGuide(item) {
    if(!supabase||!activeDoc||activeDoc.estado!=='abierto')return
    const {error:delErr}=await supabase.schema('legacy').from('retorno_fisicos').delete().eq('id',item.id)
    if(delErr)setError(errorText(delErr))
    else{await loadPackages(activeDoc.documento);setNotice(`Guía ${item.guia} quitada del documento.`)}
  }

  async function closeReturnDoc(doc) {
    if(!supabase||!doc)return
    if(!(await confirm({title:`Cerrar y enviar Documento #${doc.documento}`,message:'Las guías empacadas pasarán a estado RETORNO FISICO en toda la plataforma y se bloquearán en Distribución.',confirmText:'Cerrar y enviar',tone:'primary'})))return
    setBusy(true);setError('');setNotice('')
    try{
      const {data:updatedCount,error:rpcErr}=await supabase.rpc('mercurio_cerrar_retorno_fisico',{p_documento:Number(doc.documento)})
      if(rpcErr){setError(errorText(rpcErr));return}
      setNotice(`Documento #${doc.documento} cerrado y enviado. ${updatedCount??0} guía(s) marcadas como RETORNO FISICO.`)
      setActiveDoc({...doc,estado:'cerrado'})
      await reload()
    }catch(err){setError(errorText(err))}finally{setBusy(false)}
  }

  async function deleteReturnDoc(doc) {
    if(!supabase||!doc||doc.estado!=='abierto')return
    if(!(await confirm({title:`Eliminar Documento #${doc.documento}`,message:'Se eliminará este documento abierto y las guías empacadas en él. Podrás crearlo nuevamente si te equivocaste.',confirmText:'Eliminar documento',tone:'danger'})))return
    setBusy(true);setError('');setNotice('')
    try{
      await supabase.schema('legacy').from('retorno_fisicos').delete().eq('documento',Number(doc.documento))
      const {error:delErr}=await supabase.schema('legacy').from('documento_devolucion').delete().eq('documento',Number(doc.documento))
      if(delErr){setError(errorText(delErr));return}
      if(activeDoc?.documento===doc.documento){setActiveDoc(null);setPackages([])}
      await reload()
      setNotice(`Documento #${doc.documento} eliminado.`)
    }catch(err){setError(errorText(err))}finally{setBusy(false)}
  }

  const boxCounts=packages.reduce((acc,item)=>({...acc,[item.caja]:(acc[item.caja]||0)+1}),{})
  const docPaged=paginate(documents,docPage)
  const recPaged=paginate(recipients,recPage)
  const prodPaged=paginate(products,prodPage)
  const pkgPaged=paginate(packages,pkgPage)
  return <>
    <Header icon={Truck} eyebrow="OPERACIÓN · DEVOLUCIONES" title="Devolución física" help={{ title: '¿Cómo funciona Devolución física?', summary: 'Agrupa en cajas los paquetes devueltos que se retornan físicamente al cliente o remitente.', steps: ['Elige el destinatario de retorno o un cliente registrado y haz clic en "Crear documento abierto".', 'Abre el documento con el ícono de caja y empaca las guías indicando producto y número de caja.', 'Al terminar, haz clic en "Cerrar y enviar retorno": las guías pasarán a RETORNO FISICO y se bloquearán en Distribución.'] }} intro="Crea documentos de retorno, empaca guías por caja y consulta el contenido registrado." action={<button className="outline-button" onClick={reload}>Actualizar <ArrowDown size={13}/></button>} />
    {error&&<div className="ops-error ops-page-error"><CircleAlert size={15}/>{error}</div>}{notice&&<div className="ops-success ops-page-error"><Check size={15}/>{notice}</div>}
    <div className="panel ops-list-panel" style={{padding:18,marginBottom:16}}>
      <form onSubmit={createDocument} className="dialog-fields">
        <label>Destinatario de retorno (cliente o contacto) <em>*</em>
          <select required value={recipient} onChange={e=>setRecipient(e.target.value)}>
            <option value="">{recipients.length||clients.length?'Selecciona destinatario o cliente…':'Sin destinatarios · créalo abajo en "Destinatarios de retorno"'}</option>
            {recipients.length>0&&<optgroup label="Destinatarios de retorno">{recipients.map(item=><option key={`r-${item.nombre}`} value={item.nombre}>{item.nombre}{item.ciudad?` · ${item.ciudad}`:''}</option>)}</optgroup>}
            {clients.length>0&&<optgroup label="Clientes registrados">{clients.map(c=><option key={`c-${c.codigo_cliente}`} value={c.razon_social}>{c.razon_social}{c.municipio?` · ${c.municipio}`:''}</option>)}</optgroup>}
          </select>
        </label>
        <label>Comentario del documento<input maxLength="300" value={docComment} onChange={e=>setDocComment(e.target.value)} placeholder="Información adicional" /></label>
        <div className="dialog-actions"><button className="primary-button" disabled={busy||!recipient}>{busy?<LoaderCircle className="spin" size={15}/>:<Check size={15}/>}Crear documento abierto</button></div>
      </form>
      <form onSubmit={reload} className="dialog-fields" style={{marginTop:14}}><label>Desde<input type="date" value={from} onChange={e=>setFrom(e.target.value)} /></label><label>Hasta<input type="date" value={to} onChange={e=>setTo(e.target.value)} /></label><div className="dialog-actions"><button className="outline-button" disabled={loading}>Consultar documentos</button></div></form>
    </div>
    <section className="panel ops-list-panel" style={{marginBottom:16}}>
      <div className="ops-list-toolbar"><div className="ops-count"><span className="ops-icon"><FileBarChart size={17}/></span><span><strong>{documents.length}</strong> documentos</span></div><span>Abiertos y movimientos entre {from} y {to}</span></div>
      {loading?<div className="ops-state"><LoaderCircle className="spin" size={18}/>Consultando documentos…</div>:documents.length===0?<div className="ops-empty"><strong>No hay documentos para mostrar</strong><span>Selecciona un destinatario para crear el primero.</span></div>:<><div className="table-wrap"><table className="ops-table"><thead><tr>{['DOCUMENTO','DESTINATARIO','FECHA','ESTADO','USUARIO','COMENTARIO','ACCIONES'].map(label=><th key={label}>{label}</th>)}</tr></thead><tbody>{docPaged.items.map(row=><tr key={row.documento}><td><strong>{row.documento}</strong></td><td>{row.destinatario}</td><td>{row.fecha}</td><td><span className={`bulk-pill ${row.estado==='cerrado'?'ok':'doc'}`}>{row.estado}</span></td><td>{row.usuario}</td><td>{row.comentario}</td><td><div className="row-icon-actions"><button type="button" className="row-icon-btn primary" title={row.estado==='abierto'?'Empacar guías':'Ver guías empacadas'} aria-label={row.estado==='abierto'?'Empacar guías':'Ver guías'} onClick={()=>{setPkgPage(1);loadPackages(row.documento)}}>{row.estado==='abierto'?<PackageOpen size={14}/>:<Eye size={14}/>}</button>{row.estado==='abierto'&&<button type="button" className="row-icon-btn danger" title="Eliminar documento abierto" aria-label="Eliminar documento" onClick={()=>deleteReturnDoc(row)}><Trash2 size={14}/></button>}</div></td></tr>)}</tbody></table></div><div style={{padding:'0 16px 12px'}}>{renderPager(docPaged.safe,docPaged.total,setDocPage,documents.length)}</div></>}
    </section>
    {activeDoc&&<section className="panel ops-list-panel" style={{padding:18,marginBottom:16}}>
      <div className="ops-list-toolbar" style={{flexWrap:'wrap',gap:8}}><div className="ops-count"><span className="ops-icon"><Truck size={17}/></span><span><strong>Documento {activeDoc.documento}</strong> · {activeDoc.destinatario}</span><span className={`bulk-pill ${activeDoc.estado==='cerrado'?'ok':'doc'}`}>{activeDoc.estado}</span></div><div style={{display:'flex',gap:8}}>{activeDoc.estado==='abierto'&&packages.length>0&&<button type="button" className="primary-button" disabled={busy} onClick={()=>closeReturnDoc(activeDoc)}><Check size={14}/>Cerrar y enviar retorno ({packages.length})</button>}<button type="button" className="outline-button" onClick={()=>{setActiveDoc(null);setPackages([])}}>Cerrar vista</button></div></div>
      {error&&<div className="ops-error" style={{marginBottom:12}}><CircleAlert size={15}/>{error}</div>}
      {notice&&<div className="ops-success" style={{marginBottom:12}}><Check size={15}/>{notice}</div>}
      {activeDoc.estado==='abierto'&&<form onSubmit={packGuide} className="dialog-fields">
        <label>Guía escaneada <em>*</em><input autoFocus maxLength="30" required value={guide} onChange={e=>setGuide(e.target.value)} placeholder="Ej. MG12081196" /></label>
        <label>Producto <em>*</em><select required value={product} onChange={e=>setProduct(e.target.value)}><option value="">Selecciona producto</option>{products.map(item=><option key={item.codigo} value={item.codigo}>{item.codigo} · {item.nombre} ({item.cliente})</option>)}</select></label>
        <label>Caja <em>*</em><input type="number" min="1" max="127" required value={box} onChange={e=>setBox(e.target.value)} /></label>
        <label>Observación<input maxLength="200" value={packageComment} onChange={e=>setPackageComment(e.target.value)} placeholder="Opcional · dato adicional" /></label>
        <div className="dialog-actions"><button className="primary-button" disabled={busy||activeDoc.estado!=='abierto'||!products.length}>{busy?<LoaderCircle className="spin" size={15}/>:<Check size={15}/>}Empacar guía</button></div>
      </form>}
      <div className="ops-list-toolbar" style={{marginTop:18}}><div className="ops-count"><strong>{packages.length}</strong> guías empacadas</div><span>{Object.entries(boxCounts).sort(([a],[b])=>Number(a)-Number(b)).map(([number,count])=>`Caja ${number}: ${count}`).join(' · ')||'Sin cajas'}</span></div>
      {packages.length>0&&<><div className="table-wrap"><table className="ops-table"><thead><tr>{['GUÍA','PRODUCTO','CAJA','OBSERVACIÓN','ACCIONES'].map(label=><th key={label}>{label}</th>)}</tr></thead><tbody>{pkgPaged.items.map(row=><tr key={row.id}><td><strong>{row.guia}</strong></td><td>{products.find(item=>item.codigo===row.producto)?.nombre||row.producto}</td><td>{row.caja}</td><td>{row.dato_adicional||'—'}</td><td>{activeDoc.estado==='abierto'&&<button type="button" className="row-icon-btn danger" title="Quitar guía de la caja" aria-label="Quitar guía" onClick={()=>removePackedGuide(row)}><Trash2 size={14}/></button>}</td></tr>)}</tbody></table></div>{renderPager(pkgPaged.safe,pkgPaged.total,setPkgPage,packages.length)}</>}
    </section>}
    <details className="panel ops-list-panel" style={{padding:18,marginBottom:12}}><summary>Administrar destinatarios de retorno ({recipients.length})</summary>
      <form onSubmit={saveRecipient} className="dialog-fields" style={{marginTop:14}}>
        {[['nombre','Nombre',true],['ciudad','Ciudad',true],['direccion','Dirección',true],['cargo','Cargo',false],['empresa','Empresa',true],['telefono','Teléfono',true],['datos_adicionales','Datos adicionales',false]].map(([key,label,req])=><label key={key}>{label}{req&&<em> *</em>}<input required={req} placeholder={req?undefined:'Opcional'} maxLength={key==='direccion'?200:100} value={newRecipient[key]||''} onChange={e=>setNewRecipient({...newRecipient,[key]:e.target.value})}/></label>)}
        <div className="dialog-actions">{editingRecipient&&<button type="button" className="outline-button" onClick={()=>{setEditingRecipient(null);setNewRecipient({nombre:'',ciudad:'',direccion:'',cargo:'',empresa:'',telefono:'0',datos_adicionales:''})}}>Cancelar edición</button>}<button className="primary-button" disabled={busy}>{busy?'Guardando…':editingRecipient?'Actualizar destinatario':'Guardar destinatario'}</button></div>
      </form>
      {recipients.length>0&&<><div className="table-wrap" style={{marginTop:14}}><table className="ops-table"><thead><tr>{['NOMBRE','CIUDAD','EMPRESA','DIRECCIÓN','TELÉFONO','ACCIONES'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{recPaged.items.map(r=><tr key={r.nombre}><td><strong>{r.nombre}</strong></td><td>{r.ciudad||'—'}</td><td>{r.empresa||'—'}</td><td>{r.direccion||'—'}</td><td>{r.telefono||'—'}</td><td><div className="row-icon-actions"><button type="button" className="row-icon-btn" title="Editar destinatario" aria-label="Editar destinatario" onClick={()=>{setEditingRecipient(r.nombre);setNewRecipient({nombre:r.nombre||'',ciudad:r.ciudad||'',direccion:r.direccion||'',cargo:r.cargo||'',empresa:r.empresa||'',telefono:r.telefono||'0',datos_adicionales:r.datos_adicionales||''})}}><Pencil size={14}/></button><button type="button" className="row-icon-btn danger" title="Eliminar destinatario" aria-label="Eliminar destinatario" onClick={()=>deleteRecipient(r)}><Trash2 size={14}/></button></div></td></tr>)}</tbody></table></div>{renderPager(recPaged.safe,recPaged.total,setRecPage,recipients.length)}</>}
    </details>
    <details className="panel ops-list-panel" style={{padding:18}}><summary>Administrar productos de retorno ({products.length})</summary>
      <form onSubmit={saveProduct} className="dialog-fields" style={{marginTop:14}}>
        <label>Código <em>*</em>
          <div className="input-row">
            <input required maxLength={20} placeholder="Ej. PRD-001" value={newProduct.codigo||''} onChange={e=>setNewProduct({...newProduct,codigo:e.target.value})}/>
            <button type="button" className="mini-btn" onClick={()=>setNewProduct(p=>({...p,codigo:`PRD${String(Math.floor(1000+Math.random()*9000))}`}))}>Generar #</button>
          </div>
        </label>
        {[['nombre','Nombre del producto',true],['cliente','Cliente',true]].map(([key,label,req])=><label key={key}>{label}{req&&<em> *</em>}<input required={req} list={key==='cliente'?'return-clients-list':undefined} placeholder={key==='nombre'?'Ej. Sobres, Tarjetas, Contratos, Paquetes':undefined} maxLength={100} value={newProduct[key]||''} onChange={e=>setNewProduct({...newProduct,[key]:e.target.value})}/></label>)}
        <datalist id="return-clients-list">{clients.map(c=><option key={c.codigo_cliente} value={c.razon_social}/>)}</datalist>
        <div className="dialog-actions">{editingProduct&&<button type="button" className="outline-button" onClick={()=>{setEditingProduct(null);setNewProduct({codigo:'',nombre:'',cliente:''})}}>Cancelar edición</button>}<button className="primary-button" disabled={busy}>{busy?'Guardando…':editingProduct?'Actualizar producto':'Guardar producto'}</button></div>
      </form>
      {products.length>0&&<><div className="table-wrap" style={{marginTop:14}}><table className="ops-table"><thead><tr>{['CÓDIGO','PRODUCTO','CLIENTE','ACCIONES'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{prodPaged.items.map(p=><tr key={p.codigo}><td><strong>{p.codigo}</strong></td><td>{p.nombre}</td><td>{p.cliente||'—'}</td><td><div className="row-icon-actions"><button type="button" className="row-icon-btn" title="Editar producto" aria-label="Editar producto" onClick={()=>{setEditingProduct(p.codigo);setNewProduct({codigo:p.codigo||'',nombre:p.nombre||'',cliente:p.cliente||''})}}><Pencil size={14}/></button><button type="button" className="row-icon-btn danger" title="Eliminar producto" aria-label="Eliminar producto" onClick={()=>deleteProduct(p)}><Trash2 size={14}/></button></div></td></tr>)}</tbody></table></div>{renderPager(prodPaged.safe,prodPaged.total,setProdPage,products.length)}</>}
    </details>
  </>
}

function ProofOfDelivery() {
  const [rows,setRows] = useState([]), [loading,setLoading] = useState(true), [error,setError] = useState(''), [term,setTerm] = useState(''), [selected,setSelected] = useState(null), [busy,setBusy] = useState(false)
  const [uploading,setUploading] = useState(''), [img1,setImg1] = useState(''), [img2,setImg2] = useState(''), [previewUrl,setPreviewUrl] = useState('')
  const isStoragePath = (val) => Boolean(val && !/^https?:\/\//i.test(val))

  async function resolveSupportUrl(val) {
    if (!val) return ''
    if (!isStoragePath(val) || !supabase) return val
    if (!navigator.onLine) {
      const localFile = await readOfflineFile('mercurio-pod', val)
      if (localFile) return URL.createObjectURL(localFile)
    }
    const { data, error: signErr } = await supabase.storage.from('mercurio-pod').createSignedUrl(val, 300)
    if (signErr || !data?.signedUrl) {
      const localFile = await readOfflineFile('mercurio-pod', val)
      if (localFile) return URL.createObjectURL(localFile)
      setError(errorText(signErr)); return ''
    }
    return data.signedUrl
  }

  async function openSupport(val) {
    const url = await resolveSupportUrl(val)
    if (url) window.open(url, '_blank', 'noopener,noreferrer')
  }

  async function openModal(row) {
    setSelected(row)
    setImg1(row.imagen || '')
    setImg2(row.imagen2 || '')
    setPreviewUrl('')
    setError('')
    if (row.imagen) {
      const url = await resolveSupportUrl(row.imagen)
      if (url) setPreviewUrl(url)
    }
  }

  async function uploadFile(slot, file) {
    if (!file || !selected) return
    if (!supabase) { setError('La carga de archivos a Storage requiere conexión a Supabase.'); return }
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
    const safeGuide = String(selected.guia).replace(/[^a-zA-Z0-9_-]/g, '_')
    const path = `pod/${safeGuide}/soporte-${slot}.${ext}`
    setUploading(slot); setError('')
    const { error: upErr } = await supabase.storage.from('mercurio-pod').upload(path, file, { upsert: true, contentType: file.type || undefined })
    if (upErr) { setError(errorText(upErr)); setUploading(''); return }
    if (slot === '1') {
      setImg1(path)
      const url = await resolveSupportUrl(path)
      if (url) setPreviewUrl(url)
    } else {
      setImg2(path)
    }
    setUploading('')
  }

  async function reload(silent = false) {
    if (!silent) setLoading(true)
    setError('')
    if (!supabase) { setRows(JSON.parse(localStorage.getItem('mercurio-preview-pod') || '[]')); setLoading(false); return }
    const {data,error:queryError} = await supabase.schema('legacy').from('principal').select('guia,destinatario,direccion,ciudad,estado,fechaentrega,imagen,imagen2,comentario1,comentario2').order('fechaentrega',{ascending:false,nullsFirst:true}).limit(500)
    if(queryError) { if (!silent) setError(errorText(queryError)) } else setRows(data || [])
    if (!silent) setLoading(false)
  }
  useEffect(()=>{reload()},[])
  usePrincipalRealtime(()=>reload(true), Boolean(supabase))
  const visible=rows.filter(row=>`${row.guia} ${row.destinatario} ${row.direccion} ${row.ciudad} ${row.estado}`.toLowerCase().includes(term.toLowerCase()))
  async function save(event) {
    event.preventDefault(); setBusy(true); setError('')
    const form=new FormData(event.currentTarget)
    const record={imagen:img1.trim()||null,imagen2:img2.trim()||null,fechaentrega:String(form.get('fechaentrega')||'')||null,comentario1:String(form.get('comentario1')||'').trim(),estado:String(form.get('estado')||'')}
    if(!supabase){const next=rows.map(row=>row.guia===selected.guia?{...row,...record}:row);localStorage.setItem('mercurio-preview-pod',JSON.stringify(next));setRows(next);setSelected(null);setBusy(false);return}
    const {error:saveError}=await supabase.rpc('mercurio_registrar_entrega',{p_guia:selected.guia,p_estado:record.estado,p_fecha:record.fechaentrega,p_imagen:record.imagen,p_imagen2:record.imagen2,p_comentario:record.comentario1})
    if(saveError){setError(errorText(saveError));setBusy(false);return}
    setBusy(false);setSelected(null);reload()
  }
  return <>
    <Header icon={Truck} eyebrow="SERVICIO TERMINADO · ENTREGAS" title="Prueba de entrega" help={{ title: '¿Para qué sirve Prueba de entrega?', summary: 'Adjunta la foto o PDF firmado de la guía como evidencia de entrega efectiva.', steps: ['Busca la guía en la tabla y haz clic en el ícono de subir soporte.', 'Sube la imagen o PDF (máx. 5 MB) y selecciona Entrega efectiva o Bajo puerta.', 'Guarda: el soporte queda almacenado en Supabase Storage y visible con el ícono del ojo.'] }} intro="Registra fecha, sube soportes fotográficos o PDF a Supabase Storage y agrega notas de entrega." action={<button className="outline-button" onClick={()=>reload(false)}>Actualizar <ArrowDown size={13}/></button>} />
    {error&&<div className="ops-error ops-page-error"><CircleAlert size={15}/>{error}</div>}
    <section className="panel ops-list-panel"><div className="ops-list-toolbar"><div className="ops-count"><span className="ops-icon"><Truck size={17}/></span><span><strong>{visible.length}</strong> guías</span></div><label className="ops-search"><Search size={15}/><input aria-label="Buscar guía" placeholder="Buscar guía, destinatario o ciudad…" value={term} onChange={e=>setTerm(e.target.value)}/></label></div>
      {loading?<div className="ops-state"><LoaderCircle className="spin" size={18}/>Cargando pruebas de entrega…</div>:visible.length===0?<div className="ops-empty"><strong>{term?'Sin resultados':'No hay guías en la base'}</strong><span>Las guías con soporte de entrega aparecerán en esta lista.</span></div>:<div className="table-wrap"><table className="ops-table"><thead><tr>{['GUÍA','DESTINATARIO','DIRECCIÓN','CIUDAD','ESTADO','FECHA DE ENTREGA','SOPORTE','ACCIONES'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{visible.map(row=><tr key={row.guia}><td><strong>{row.guia}</strong></td><td>{row.destinatario}</td><td>{row.direccion}</td><td>{row.ciudad}</td><td>{row.estado}</td><td>{row.fechaentrega||'—'}</td><td>{row.imagen?<button type="button" className="row-icon-btn" title="Ver soporte de entrega" aria-label="Ver soporte" onClick={()=>openSupport(row.imagen)}><Eye size={14}/></button>:'—'}</td><td><button type="button" className="row-icon-btn primary" title="Registrar o actualizar soporte" aria-label="Registrar soporte" onClick={()=>openModal(row)}><Upload size={14}/></button></td></tr>)}</tbody></table></div>}
      <div className="ops-list-footer"><span>{supabase?'Supabase · legacy.principal + Storage (mercurio-pod)':'Vista previa · datos locales'}</span></div>
    </section>
    {selected&&<div className="ops-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null)}}><section className="ops-dialog" role="dialog" aria-modal="true" aria-labelledby="pod-title"><div className="dialog-heading"><div><span className="eyebrow">GUÍA {selected.guia}</span><h2 id="pod-title">Soporte de entrega</h2></div><button className="icon-button" aria-label="Cerrar" onClick={()=>setSelected(null)}><X size={18}/></button></div><form onSubmit={save}><div className="dialog-fields"><label>Resultado<select name="estado" defaultValue={['ENTREGA EFECTIVA','ENTREGA BAJO PUERTA'].includes(selected.estado)?selected.estado:'ENTREGA EFECTIVA'} required><option value="ENTREGA EFECTIVA">Entrega efectiva</option><option value="ENTREGA BAJO PUERTA">Entrega bajo puerta</option></select></label><label>Fecha de entrega<input name="fechaentrega" type="date" defaultValue={selected.fechaentrega||new Date().toLocaleDateString('en-CA')}/></label>
      <label className="field-wide">Subir imagen / PDF principal (máx. 5 MB)
        <input aria-label="Archivo soporte principal" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" disabled={Boolean(uploading)} onChange={e=>uploadFile('1', e.target.files?.[0])}/>
      </label>
      <label className="field-wide">Ruta Storage o enlace principal
        <input name="imagen" maxLength="200" placeholder="pod/... o https://..." value={img1} onChange={e=>setImg1(e.target.value)}/>
      </label>
      {previewUrl&&!/\.pdf($|\?)/i.test(img1)&&<div className="field-wide" style={{border:'1px solid #e6e8f0',borderRadius:8,padding:8,textAlign:'center',background:'#fafbfe'}}><img src={previewUrl} alt="Vista previa soporte" style={{maxHeight:150,maxWidth:'100%',borderRadius:6}}/></div>}
      <label className="field-wide">Subir imagen / PDF adicional (opcional)
        <input aria-label="Archivo soporte adicional" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" disabled={Boolean(uploading)} onChange={e=>uploadFile('2', e.target.files?.[0])}/>
      </label>
      <label className="field-wide">Ruta Storage o enlace adicional
        <input name="imagen2" maxLength="200" placeholder="pod/... o https://..." value={img2} onChange={e=>setImg2(e.target.value)}/>
      </label>
      <label className="field-wide">Nota de entrega<input name="comentario1" maxLength="200" defaultValue={selected.comentario1||''}/></label>
    </div>{uploading&&<div className="ops-state"><LoaderCircle className="spin" size={15}/>Subiendo soporte {uploading} a Supabase Storage…</div>}{error&&<div className="ops-error"><CircleAlert size={15}/>{error}</div>}<div className="dialog-actions"><button type="button" className="outline-button" onClick={()=>setSelected(null)}>Cancelar</button><button className="primary-button" disabled={busy||Boolean(uploading)}>{busy?<LoaderCircle className="spin" size={15}/>:<Check size={15}/>}Guardar</button></div></form></section></div>}
  </>
}

const operationalReports = [
  { id: 'estados_imagen', label: 'Estados e imágenes', usesDates: true, usesClient: true, cols: [['estado','ESTADO'],['cantidad','CANTIDAD'],['con_imagen','CON IMAGEN'],['sin_imagen','SIN IMAGEN'],['valor_cliente','VALOR CLIENTE','money'],['valor_mensa','VALOR MENSAJERO','money']] },
  { id: 'pendientes_mensajero', label: 'Pendientes mensajero', usesCourier: true, cols: [['cod_mensa','CÓD.'],['mensajero','MENSAJERO'],['zona','ZONA'],['fecha_cargue','F. CARGUE'],['dias','DÍAS'],['cantidad','PENDIENTES']] },
  { id: 'pendientes_casilleros', label: 'Pendientes casillero', usesClient: true, cols: [['municipio','MUNICIPIO'],['zona','ZONA'],['estado','ESTADO'],['fecha_ingreso','F. INGRESO'],['cliente','CLIENTE'],['dias','DÍAS'],['cantidad','CANTIDAD']] },
  { id: 'vencimientos', label: 'Vencimientos (SLA)', usesClient: true, cols: [['categoria','ESTADO SLA'],['guia','GUÍA'],['remision','REMISIÓN'],['cliente','CLIENTE'],['destinatario','DESTINATARIO'],['municipio','MUNICIPIO'],['zona','ZONA'],['estado','ESTADO'],['fecha_maxima','F. MÁXIMA'],['dias_restantes','DÍAS'],['mensajero','MENSAJERO']] },
  { id: 'ventas_diarias', label: 'Ventas diarias', usesDates: true, usesClient: true, cols: [['fecha','FECHA'],['remision','REMISIÓN'],['cliente','CLIENTE'],['total','TOTAL'],['ee','EE'],['bp','BP'],['dev','DEV'],['ez','EZ'],['lb','LB'],['ver','VER'],['bd','BD'],['rt','RT'],['fl','FL'],['valor_cliente','VALOR CLIENTE','money']] },
  { id: 'cargues_descargues', label: 'Cargues vs. Descargues', usesDates: true, usesCourier: true, cols: [['doc_cargue','DOC. CARGUE'],['mensajero','MENSAJERO'],['fecha_cargue','F. CARGUE'],['fecha_descargue','F. DESCARGUE'],['cantidad','CARGADAS'],['entregadas','ENTREGADAS'],['devoluciones','DEVOLUCIONES'],['pendientes','EN ZONA']] },
  { id: 'sin_imagen', label: 'Entregas sin imagen', usesDates: true, usesClient: true, cols: [['guia','GUÍA'],['remision','REMISIÓN'],['cliente','CLIENTE'],['destinatario','DESTINATARIO'],['municipio','MUNICIPIO'],['estado','ESTADO'],['fecha_entrega','F. ENTREGA'],['mensajero','MENSAJERO']] },
  { id: 'devoluciones_sin_motivo', label: 'Devoluciones sin motivo', usesDates: true, usesClient: true, cols: [['guia','GUÍA'],['remision','REMISIÓN'],['cliente','CLIENTE'],['destinatario','DESTINATARIO'],['municipio','MUNICIPIO'],['motivo','MOTIVO'],['fecha_devolucion','F. DEVOLUCIÓN'],['mensajero','MENSAJERO']] },
  { id: 'telemercadeo', label: 'Telemercadeo', usesDates: true, cols: [['llamada','LLAMADA'],['guia','GUÍA'],['fecha','FECHA'],['usuario','USUARIO'],['atendio','ATENDIÓ'],['parentesco','PARENTESCO'],['llego','LLEGÓ'],['atiempo','A TIEMPO'],['telefonos','TELÉFONOS'],['municipio','MUNICIPIO'],['observaciones','OBSERVACIONES']] },
  { id: 'detalle_guias', label: 'Listado detallado', usesDates: true, usesClient: true, usesState: true, cols: [['guia','GUÍA'],['orden','ORDEN'],['remision','REMISIÓN'],['cliente','CLIENTE'],['destinatario','DESTINATARIO'],['municipio','MUNICIPIO'],['estado','ESTADO'],['fechaingreso','INGRESO'],['fechaentrega','ENTREGA'],['valor_cliente','VALOR CLIENTE','money']] },
]

function LegacyReports() {
  const todayIso = new Date().toLocaleDateString('en-CA')
  const thirtyAgo = new Date(Date.now() - 30 * 86400000).toLocaleDateString('en-CA')
  const [reportId,setReportId]=useState('estados_imagen')
  const [rows,setRows]=useState([]),[clients,setClients]=useState([]),[couriers,setCouriers]=useState([])
  const [loading,setLoading]=useState(true),[error,setError]=useState('')
  const [desde,setDesde]=useState(thirtyAgo),[hasta,setHasta]=useState(todayIso),[cliente,setCliente]=useState(''),[mensajero,setMensajero]=useState('')
  const [status,setStatus]=useState(reportNames[0]),[term,setTerm]=useState('')
  const activeReport = operationalReports.find(item => item.id === reportId) || operationalReports[0]

  useEffect(()=>{
    if(!supabase)return
    Promise.all([
      supabase.schema('legacy').from('tbl_clientes').select('codigo_cliente,razon_social').order('razon_social').limit(500),
      supabase.schema('legacy').from('mensajero').select('cod_mensa,nombre,nombre1,apellido1').order('nombre1').limit(500),
    ]).then(([cRes,mRes])=>{if(cRes.data)setClients(cRes.data);if(mRes.data)setCouriers(mRes.data)})
  },[])

  async function reload(){
    setLoading(true);setError('')
    if(!supabase){
      setRows(JSON.parse(localStorage.getItem('mercurio-preview-report')||'[]'))
      setLoading(false);return
    }
    if(reportId==='detalle_guias'){
      let q = supabase.schema('legacy').from('principal')
        .select('guia,orden,remision,cliente:cod_cliente,destinatario,municipio,departamento,estado,fechaingreso,fechaentrega,cod_mensa,valor_cliente,valor_mensa')
        .order('fechaingreso',{ascending:false}).limit(2000)
      if(desde)q=q.gte('fechaingreso',desde)
      if(hasta)q=q.lte('fechaingreso',hasta)
      if(cliente)q=q.eq('cod_cliente',Number(cliente))
      if(status!==reportNames[0])q=q.eq('estado',status)
      const {data,error:queryError}=await q
      if(queryError)setError(errorText(queryError));else setRows(data||[])
      setLoading(false);return
    }
    const {data,error:rpcError}=await supabase.rpc('mercurio_informe_operativo',{
      p_tipo:reportId,
      p_desde:activeReport.usesDates?(desde||null):null,
      p_hasta:activeReport.usesDates?(hasta||null):null,
      p_cliente:activeReport.usesClient&&cliente?Number(cliente):null,
      p_mensajero:activeReport.usesCourier&&mensajero?Number(mensajero):null,
    })
    if(rpcError)setError(errorText(rpcError));else setRows(Array.isArray(data)?data:[])
    setLoading(false)
  }
  useEffect(()=>{reload()},[reportId,desde,hasta,cliente,mensajero,status])

  const visible=useMemo(()=>!term.trim()?rows:rows.filter(row=>Object.values(row).some(v=>String(v??'').toLowerCase().includes(term.toLowerCase()))),[rows,term])
  const kpis=useMemo(()=>{
    const sum=(key)=>visible.reduce((acc,r)=>acc+Number(r[key]||0),0)
    if(reportId==='estados_imagen')return[['Total guías',sum('cantidad')],['Con imagen',sum('con_imagen')],['Sin imagen',sum('sin_imagen')],['Valor cliente','$ '+sum('valor_cliente').toLocaleString('es-CO')]]
    if(reportId==='pendientes_mensajero')return[['Total en zona',sum('cantidad')],['Grupos / rutas',visible.length],['Máx. días',visible.reduce((m,r)=>Math.max(m,Number(r.dias||0)),0)]]
    if(reportId==='pendientes_casilleros')return[['Total casillero',sum('cantidad')],['Grupos',visible.length],['Máx. días',visible.reduce((m,r)=>Math.max(m,Number(r.dias||0)),0)]]
    if(reportId==='vencimientos')return[['Vencidas',visible.filter(r=>r.categoria==='VENCIDA').length],['Vence hoy',visible.filter(r=>r.categoria==='VENCE HOY').length],['Vence mañana',visible.filter(r=>r.categoria==='VENCE MANANA').length],['Abiertas totales',visible.length]]
    if(reportId==='ventas_diarias')return[['Total guías',sum('total')],['Entregas (EE+BP)',sum('ee')+sum('bp')],['Devoluciones',sum('dev')],['Valor cliente','$ '+sum('valor_cliente').toLocaleString('es-CO')]]
    if(reportId==='cargues_descargues')return[['Guías cargadas',sum('cantidad')],['Entregadas',sum('entregadas')],['Devoluciones',sum('devoluciones')],['Pendientes en zona',sum('pendientes')]]
    if(reportId==='sin_imagen')return[['Entregas sin soporte',visible.length],['Pendientes de digitalizar',visible.length]]
    if(reportId==='devoluciones_sin_motivo')return[['Devoluciones sin motivo',visible.length],['Por corregir',visible.length]]
    if(reportId==='telemercadeo')return[['Llamadas registradas',visible.length],['Con entrega confirmada',visible.filter(r=>/^s/i.test(String(r.llego||''))).length]]
    return[['Guías listadas',visible.length],['Valor cliente','$ '+sum('valor_cliente').toLocaleString('es-CO')],['Valor mensajero','$ '+sum('valor_mensa').toLocaleString('es-CO')]]
  },[visible,reportId])

  const exportCsv=()=>{
    const cols=activeReport.cols
    const quote=value=>`"${String(value??'').replaceAll('"','""')}"`
    const text=[cols.map(c=>c[1]).join(';'),...visible.map(row=>cols.map(c=>quote(row[c[0]])).join(';'))].join('\n')
    const url=URL.createObjectURL(new Blob(['\ufeff',text],{type:'text/csv;charset=utf-8'}))
    const link=document.createElement('a');link.href=url;link.download=`mercurio-${reportId}-${todayIso}.csv`;link.click();URL.revokeObjectURL(url)
  }

  return <>
    <Header icon={FileBarChart} eyebrow="ANÁLISIS · INFORMES" title="Informes operativos" intro="Informes reales del legado Mercurio agregados en PostgreSQL con exportación a CSV/Excel." action={<button className="outline-button" onClick={exportCsv} disabled={!visible.length}>Exportar CSV <ArrowDown size={13}/></button>}/>
    <div className="dist-tabs" role="tablist" aria-label="Tipos de informes" style={{flexWrap:'wrap'}}>
      {operationalReports.map(rep=><button key={rep.id} type="button" role="tab" aria-selected={reportId===rep.id} className={`dist-tab ${reportId===rep.id?'active':''}`} onClick={()=>{setReportId(rep.id);setTerm('')}}>{rep.label}</button>)}
    </div>
    {error&&<div className="ops-error ops-page-error"><CircleAlert size={15}/>{error}</div>}
    <div className="stats-grid">{kpis.map(([label,val])=><article className="stat-card" key={label}><div className="stat-top"><span>{label}</span></div><div className="stat-value">{typeof val==='number'?val.toLocaleString('es-CO'):val}</div><div className="stat-foot"><span>{activeReport.label}</span></div></article>)}</div>
    <section className="panel ops-list-panel">
      <div className="ops-list-toolbar" style={{flexWrap:'wrap',gap:'8px'}}>
        <div className="ops-count"><span className="ops-icon"><FileBarChart size={17}/></span><span><strong>{visible.length}</strong> filas</span></div>
        {activeReport.usesDates&&<>
          <input aria-label="Fecha desde" type="date" value={desde} onChange={e=>setDesde(e.target.value)}/>
          <input aria-label="Fecha hasta" type="date" value={hasta} onChange={e=>setHasta(e.target.value)}/>
        </>}
        {activeReport.usesClient&&<select aria-label="Filtrar por cliente" value={cliente} onChange={e=>setCliente(e.target.value)}>
          <option value="">Todos los clientes</option>
          {clients.map(c=><option key={c.codigo_cliente} value={c.codigo_cliente}>{c.razon_social} ({c.codigo_cliente})</option>)}
        </select>}
        {activeReport.usesCourier&&<select aria-label="Filtrar por mensajero" value={mensajero} onChange={e=>setMensajero(e.target.value)}>
          <option value="">Todos los mensajeros</option>
          {couriers.map(m=><option key={m.cod_mensa} value={m.cod_mensa}>{m.nombre||[m.nombre1,m.apellido1].filter(Boolean).join(' ')} ({m.cod_mensa})</option>)}
        </select>}
        {activeReport.usesState&&<select aria-label="Filtrar por estado" value={status} onChange={e=>setStatus(e.target.value)}>{reportNames.map(item=><option key={item} value={item}>{item}</option>)}</select>}
        <label className="ops-search"><Search size={15}/><input aria-label="Buscar en informe" placeholder="Filtrar resultados…" value={term} onChange={e=>setTerm(e.target.value)}/></label>
      </div>
      {loading?<div className="ops-state"><LoaderCircle size={18} className="spin"/>Consultando informe…</div>:visible.length===0?<div className="ops-empty"><div className="ops-empty-icon"><FileBarChart size={22}/></div><strong>Sin resultados para estos filtros</strong><span>Ajusta el rango de fechas o los filtros para ver datos.</span></div>:<div className="table-wrap"><table className="ops-table"><thead><tr>{activeReport.cols.map(c=><th key={c[0]}>{c[1]}</th>)}</tr></thead><tbody>{visible.map((row,idx)=><tr key={row.guia||`${reportId}-${idx}`}>{activeReport.cols.map(([key,,fmt])=><td key={key}>{fmt==='money'?Number(row[key]||0).toLocaleString('es-CO'):(row[key]??'—')}</td>)}</tr>)}</tbody></table></div>}
      <div className="ops-list-footer"><span>{supabase?(reportId==='detalle_guias'?'Fuente · legacy.principal':'Fuente · RPC mercurio_informe_operativo'):'Vista previa · datos locales'}</span><button className="row-action" onClick={reload}>Actualizar <ArrowDown size={13}/></button></div>
    </section>
  </>
}

function ConfiguredTables({ type }) {
  const confirm=useConfirm()
  const configs=tableSets[type]||[];const [index,setIndex]=useState(0);const [rows,setRows]=useState([]);const [loading,setLoading]=useState(true);const [error,setError]=useState('');const [term,setTerm]=useState('');const [editing,setEditing]=useState(null);const [creating,setCreating]=useState(false);const [busy,setBusy]=useState(false);const [zoneMsg,setZoneMsg]=useState('');const [showMoreFields,setShowMoreFields]=useState(false);const [page,setPage]=useState(1);const [pageSize,setPageSize]=useState(type==='contabilidad'?5:25)
  const [courierAccounts,setCourierAccounts]=useState({}),[accessTarget,setAccessTarget]=useState(null),[accessForm,setAccessForm]=useState({email:'',password:''}),[accessBusy,setAccessBusy]=useState(false),[accessErr,setAccessErr]=useState('')
  const [clientsRef,setClientsRef]=useState([]),[couriersRef,setCouriersRef]=useState([])
  async function runAutoZone(){
    if(!supabase)return
    setBusy(true);setError('');setZoneMsg('')
    const {data,error:rpcErr}=await supabase.rpc('mercurio_zonificar_guias',{p_municipio:null,p_sobrescribir:false})
    if(rpcErr)setError(errorText(rpcErr))
    else setZoneMsg(`Zonificador completado: ${data?.zonificadas??0} zonificada(s) de ${data?.evaluadas??0} evaluada(s) (${data?.sin_coincidencia??0} sin coincidencia).`)
    setBusy(false)
  }
  const config=configs[index]||configs[0]
  async function reload(){
    if(!config)return;
    if(config.table==='__email_service__'){setRows([]);setError('');setLoading(false);return}
    setLoading(true);setError('')
    if(!supabase){setRows(JSON.parse(localStorage.getItem(`mercurio-preview-${config.table}`)||'[]'));setLoading(false);return}
    const orderCol=config.table==='tbl_municipios'?'departamento':config.key
    const asc=config.table==='tbl_municipios'
    const first=await supabase.schema('legacy').from(config.table).select('*').order(orderCol,{ascending:asc}).range(0,999)
    if(first.error){setError(errorText(first.error));setRows([]);setLoading(false);return}
    let all=first.data||[]
    if(all.length===1000){
      const second=await supabase.schema('legacy').from(config.table).select('*').order(orderCol,{ascending:asc}).range(1000,1999)
      if(!second.error&&second.data?.length)all=[...all,...second.data]
    }
    if(config.table==='mensajero'){
      const accRes=await supabase.rpc('mercurio_listar_usuarios_web')
      if(!accRes.error&&accRes.data){
        const map={}
        accRes.data.forEach(u=>{if(u.cod_mensa)map[u.cod_mensa]=u})
        setCourierAccounts(map)
      }
    }
    if(config.fields.some(([,,k])=>k==='client')){
      const cliRes=await supabase.schema('legacy').from('tbl_clientes').select('codigo_cliente,razon_social,nit').order('razon_social')
      if(!cliRes.error)setClientsRef(cliRes.data||[])
    }
    if(config.fields.some(([,,k])=>k==='courier')){
      const menRes=await supabase.schema('legacy').from('mensajero').select('cod_mensa,nombre,nombre1,apellido1').order('cod_mensa')
      if(!menRes.error)setCouriersRef(menRes.data||[])
    }
    setRows(all);setLoading(false)
  }
  async function createCourierAccess(event){
    event.preventDefault()
    if(!accessTarget||!supabase)return
    setAccessBusy(true);setAccessErr('');setZoneMsg('')
    const fullName=accessTarget.nombre||[accessTarget.nombre1,accessTarget.nombre2,accessTarget.apellido1,accessTarget.apellido2].filter(Boolean).join(' ')
    const {error:rpcErr}=await supabase.rpc('mercurio_crear_usuario_web',{
      p_email:accessForm.email.trim(),
      p_password:accessForm.password,
      p_nombre:fullName||null,
      p_role:'mensajero',
      p_cod_mensa:Number(accessTarget.cod_mensa),
    })
    if(rpcErr){setAccessErr(errorText(rpcErr));setAccessBusy(false);return}
    setZoneMsg(`Acceso web creado para el mensajero ${fullName} (${accessForm.email.trim()}). Ya puede iniciar sesión en Mis entregas.`)
    setAccessTarget(null);setAccessForm({email:'',password:''});setAccessBusy(false);reload()
  }
  useEffect(()=>{setIndex(0);setPage(1)},[type])
  useEffect(()=>{setPage(1);reload()},[config?.table])
  useEffect(()=>{setPage(1)},[term,pageSize])
  const visible=rows.filter(row=>config?.columns.some(key=>String(row[key]??'').toLowerCase().includes(term.toLowerCase())))
  const totalPages=Math.max(1,Math.ceil(visible.length/pageSize))
  const safePage=Math.min(page,totalPages)
  const pageStart=(safePage-1)*pageSize
  const paged=visible.slice(pageStart,pageStart+pageSize)
  async function save(event){
    event.preventDefault();setBusy(true);setError('')
    const form=new FormData(event.currentTarget)
    const missing=config.fields.filter(([name,,,req])=>req&&String(form.get(name)||'').trim()==='')
    if(missing.length){
      setShowMoreFields(true)
      setError(`Completa los campos obligatorios: ${missing.map(([,label])=>label).join(', ')}.`)
      setBusy(false)
      return
    }
    const entries=config.fields.map(([name,,kind])=>{
      const value=String(form.get(name)||'').trim()
      if(value===''){
        if(config.table==='tbl_clientes_tarifas'&&kind==='number')return[name,0]
        return[name,null]
      }
      if(kind==='number'||kind==='courier'||(kind==='client'&&config.table!=='tbl_automaticos'))return[name,Number(value)]
      return[name,value]
    })
    const record=editing
      ?Object.fromEntries(entries)
      :Object.fromEntries(entries.filter(([,v])=>v!==null))
    if(!supabase){const next=editing?rows.map(row=>String(row[config.key])===String(editing[config.key])?{...row,...record}:row):[{...record,[config.key]:record[config.key]??Date.now()},...rows];localStorage.setItem(`mercurio-preview-${config.table}`,JSON.stringify(next));setRows(next);setCreating(false);setEditing(null);setShowMoreFields(false);setBusy(false);return}
    const target=supabase.schema('legacy').from(config.table)
    const result=editing?await target.update(record).eq(config.key,editing[config.key]):await target.insert(record)
    if(result.error){setError(errorText(result.error));setBusy(false);return}
    setBusy(false);setCreating(false);setEditing(null);setShowMoreFields(false);reload()
  }
  async function remove(row){if(!(await confirm({title:`Eliminar ${config.label.toLowerCase()}`,message:`¿Eliminar este registro de ${config.title.toLowerCase()}? Esta acción no se puede deshacer.`,confirmText:'Eliminar',tone:'danger'})))return;if(!supabase){const next=rows.filter(item=>String(item[config.key])!==String(row[config.key]));localStorage.setItem(`mercurio-preview-${config.table}`,JSON.stringify(next));setRows(next);return}const {error:deleteError}=await supabase.schema('legacy').from(config.table).delete().eq(config.key,row[config.key]);if(deleteError)setError(errorText(deleteError));else reload()}
  if(!config)return null
  const titles={agencias:['GESTIÓN · RED DE SERVICIO','Agencias','Administra agencias y sus asignaciones de usuario.'],clientes:['GESTIÓN · CLIENTES Y TARIFAS','Clientes','Mantén los datos comerciales, precios y tarifas del cliente.'],mensajeros:['GESTIÓN · PERSONAL DE CAMPO','Mensajeros','Administra los datos de mensajeros, sus zonas y contacto.'],zonificacion:['GESTIÓN · COBERTURA','Zonificación','Mantén municipios, homologaciones, zonas y direcciones asignadas.'],contabilidad:['ADMINISTRACIÓN · CONTABILIDAD','Contabilidad','Administra cortes de nómina, liquidaciones y costos fijos.'],configuracion:['SISTEMA · CONFIGURACIÓN','Configuración','Mantén los parámetros operativos y datos empresariales de Mercurio.'],ordenes:['OPERACIÓN · ÓRDENES','Órdenes y remisiones','Registra órdenes/remisiones de clientes con sus productos asociados para agrupar envíos y facturarlos desde Facturación automática.'],despachos:['OPERACIÓN · DESPACHOS','Despachos y planillado','Administra despachos, destinatarios, guías escaneadas y planillado desde las tablas originales.'],telemercadeo:['ANÁLISIS · TELEMERCADEO','Telemercadeo','Consulta el seguimiento de llamadas y registra acciones asociadas a las guías.']}
  const moduleHelp = {
    clientes: { title: 'Clientes, precios y tarifas', summary: 'Directorio oficial de clientes empresariales y sus tarifas pactadas.', steps: ['Crea el cliente con sus 5 datos principales en "Directorio de clientes".', 'Opcionalmente crea tarifas por tramo en "Tarifas por cliente" para aplicarlas en Facturación automática.'] },
    mensajeros: { title: 'Mensajeros y acceso web', summary: 'Registra aquí todo tu personal de reparto con sus zonas y precio base.', steps: ['Crea el mensajero en "+ Nuevo registro" (su Precio base se usa automáticamente en Nómina).', 'Haz clic en el ícono de llave en "ACCESO WEB" para crearle correo y contraseña y habilitar su portal Mis entregas.'] },
    zonificacion: { title: '¿Para qué sirve Zonificación?', summary: 'Organiza el territorio en rutas y asigna zonas automáticamente a las guías.', steps: ['Consulta los 1.122 municipios DANE de Colombia en la primera pestaña.', 'Define rangos de calles/carreras en "Zonas y límites" y pulsa "Zonificar guías" para clasificar envíos en bloque.'] },
    configuracion: { title: 'Configuración del sistema', summary: 'Parámetros globales de tu empresa, correo transaccional y operación.', steps: ['Completa "Datos de la empresa" para que aparezcan en el encabezado de tus facturas PDF.', 'Configura "Servicio de correo" (Brevo o Resend) para enviar recuperaciones de contraseña y pruebas de envío.'] },
  }
  const [eyebrow,title,intro]=titles[type]
  return <><Header icon={type==='contabilidad'?FileBarChart:Settings2} eyebrow={eyebrow} title={title} help={moduleHelp[type]} intro={intro} action={<div style={{display:'flex',gap:8}}>{type==='zonificacion'&&<button type="button" className="outline-button" disabled={busy} onClick={runAutoZone}>{busy?<LoaderCircle size={15} className="spin"/>:<Check size={15}/>}Zonificar guías</button>}{config.table!=='tbl_datos_empresa'&&config.table!=='__email_service__'&&<button className="primary-button" onClick={()=>{setEditing(null);setCreating(true)}}><Plus size={15}/>Nuevo registro</button>}</div>}/>{zoneMsg&&<div className="ops-success ops-page-error"><Check size={15}/>{zoneMsg}</div>}<div className="zoning-tabs" role="tablist" aria-label={`Secciones de ${title}`}>{configs.map((item,i)=><button role="tab" aria-selected={index===i} className={index===i?'selected':''} key={item.table} onClick={()=>{setIndex(i);setTerm('')}}>{item.title}</button>)}</div>{error&&<div className="ops-error ops-page-error"><CircleAlert size={15}/>{error}</div>}{config.table==='tbl_datos_empresa'?<CompanySettingsPanel rows={rows} onSaved={reload}/>:config.table==='__email_service__'?<EmailConfigPanel/>:<section className="panel ops-list-panel"><div className="ops-list-toolbar"><div className="ops-count"><span className="ops-icon"><Settings2 size={17}/></span><span><strong>{visible.length}</strong> registros</span></div><label className="ops-search"><Search size={15}/><input placeholder={`Buscar ${config.label.toLowerCase()}…`} value={term} onChange={e=>setTerm(e.target.value)}/></label></div>{loading?<div className="ops-state"><LoaderCircle size={18} className="spin"/>Cargando {config.title.toLowerCase()}…</div>:visible.length===0?<div className="ops-empty"><strong>{term?'Sin coincidencias':`Aún no hay ${config.title.toLowerCase()}`}</strong><span>Los registros creados aparecerán en esta lista.</span></div>:<div className="table-wrap"><table className="ops-table"><thead><tr>{config.columns.map(key=><th key={key}>{headings[key]||key.toUpperCase()}</th>)}{config.table==='mensajero'&&<th>ACCESO WEB</th>}<th>ACCIONES</th></tr></thead><tbody>{paged.map((row,i)=>{const acc=config.table==='mensajero'?courierAccounts[row.cod_mensa]:null;return <tr key={`${row[config.key]}-${i}`}>{config.columns.map(key=><td key={key}>{row[key]??'—'}</td>)}{config.table==='mensajero'&&<td>{acc?<span className={`bulk-pill ${acc.mercurio_access?'ok':'fail'}`} title={acc.email}>{acc.mercurio_access?'Activo':'Bloqueado'} · {acc.email}</span>:<button type="button" className="row-icon-btn primary" title="Crear acceso web para este mensajero" aria-label="Crear acceso web" onClick={()=>{setAccessTarget(row);setAccessForm({email:'',password:''});setAccessErr('')}}><KeyRound size={14}/></button>}</td>}<td><div className="row-icon-actions"><button type="button" className="row-icon-btn" title="Editar registro" aria-label="Editar" onClick={()=>setEditing(row)}><Pencil size={14}/></button><button type="button" className="row-icon-btn danger" title="Eliminar registro" aria-label="Eliminar" onClick={()=>remove(row)}><Trash2 size={14}/></button></div></td></tr>})}</tbody></table></div>}<div className="ops-list-footer"><span>{supabase?`Supabase · legacy.${config.table}`:'Vista previa · datos locales'}{visible.length>0?` · Mostrando ${pageStart+1}–${Math.min(pageStart+pageSize,visible.length)} de ${visible.length.toLocaleString('es-CO')}`:''}</span><div style={{display:'flex',alignItems:'center',gap:8}}>{visible.length>0&&<><select aria-label="Registros por página" value={pageSize} onChange={e=>setPageSize(Number(e.target.value))} style={{height:26,borderRadius:5,border:'1px solid #e2e5ef',fontSize:10,padding:'0 6px'}}>{[5,10,25,50,100].map(n=><option key={n} value={n}>{n} / pág.</option>)}</select><button type="button" className="row-action" disabled={safePage<=1} onClick={()=>setPage(p=>Math.max(1,p-1))}>Anterior</button><span style={{fontSize:10,color:'#475467',fontWeight:600}}>Pág. {safePage} / {totalPages}</span><button type="button" className="row-action" disabled={safePage>=totalPages} onClick={()=>setPage(p=>Math.min(totalPages,p+1))}>Siguiente</button></>}<button className="row-action" onClick={reload}>Actualizar <ArrowDown size={13}/></button></div></div></section>}
    {(creating||editing)&&(()=>{
      const requiredFields=config.fields.filter(([,,,req])=>req)
      const optionalFields=config.fields.filter(([,,,req])=>!req)
      const primaryFields=optionalFields.length>0&&config.fields.length>6?requiredFields:config.fields.slice(0,6)
      const extraFields=optionalFields.length>0&&config.fields.length>6?optionalFields:config.fields.slice(6)
      const renderField=([name,label,kind,required,hint])=>{
        if(kind==='client')return <label key={name}>{label}{required&&<em> *</em>}<select name={name} required={required} defaultValue={editing?.[name]??''}><option value="">{clientsRef.length?'Seleccionar cliente…':'Crea primero un cliente en Directorio'}</option>{clientsRef.map(c=><option key={c.codigo_cliente} value={c.codigo_cliente}>{c.razon_social} · NIT {c.nit||'—'} (#{c.codigo_cliente})</option>)}</select>{hint&&<small className="muted" style={{fontWeight:400,marginTop:2}}>{hint}</small>}</label>
        if(kind==='courier')return <label key={name}>{label}{required&&<em> *</em>}<select name={name} required={required} defaultValue={editing?.[name]??''}><option value="">{couriersRef.length?'Seleccionar mensajero…':'Sin mensajeros registrados'}</option>{couriersRef.map(m=><option key={m.cod_mensa} value={m.cod_mensa}>{m.nombre||[m.nombre1,m.apellido1].filter(Boolean).join(' ')} (#{m.cod_mensa})</option>)}</select>{hint&&<small className="muted" style={{fontWeight:400,marginTop:2}}>{hint}</small>}</label>
        return <label key={name}>{label}{required&&<em> *</em>}<input name={name} type={kind} required={required} min={kind==='number'?0:undefined} placeholder={hint||undefined} defaultValue={editing?.[name]??(config.table==='tbl_clientes_tarifas'&&kind==='number'&&!required?'0':'')}/>{hint&&<small className="muted" style={{fontWeight:400,marginTop:2}}>{hint}</small>}</label>
      }
      return <div className="ops-overlay" onMouseDown={e=>{if(e.target===e.currentTarget){setCreating(false);setEditing(null);setShowMoreFields(false)}}}>
        <section className="ops-dialog smart-dialog" role="dialog" aria-modal="true" aria-labelledby="legacy-form-title">
          <div className="dialog-heading">
            <div><span className="eyebrow">{editing?'ACTUALIZACIÓN':'NUEVO REGISTRO'} · {config.title.toUpperCase()}</span><h2 id="legacy-form-title">{editing?'Editar':'Crear'} · {config.label}</h2></div>
            <button className="icon-button" aria-label="Cerrar" onClick={()=>{setCreating(false);setEditing(null);setShowMoreFields(false)}}><X size={18}/></button>
          </div>
          <form onSubmit={save} noValidate>
            <div className="dialog-body">
              <div className="form-section">
                <div className="form-section-head"><span className="form-section-title"><i>1</i>Datos principales</span></div>
                <div className="dialog-fields">{primaryFields.map(renderField)}</div>
              </div>
              {extraFields.length>0&&<>
                <button type="button" className="collapsible-toggle" onClick={()=>setShowMoreFields(v=>!v)}>
                  {showMoreFields?`− Ocultar detalles adicionales (${extraFields.length})`:`+ Mostrar detalles adicionales (${extraFields.length})`}
                </button>
                <div className="form-section" style={{display:showMoreFields?'flex':'none'}}>
                  <div className="form-section-head"><span className="form-section-title"><i>2</i>Detalles adicionales</span></div>
                  <div className="dialog-fields">{extraFields.map(renderField)}</div>
                </div>
              </>}
              {error&&<div className="ops-error"><CircleAlert size={15}/>{error}</div>}
            </div>
            <div className="dialog-actions">
              <span className="muted">{config.fields.length} campos · {config.table}</span>
              <div className="dialog-actions-right">
                <button type="button" className="outline-button" onClick={()=>{setCreating(false);setEditing(null);setShowMoreFields(false)}}>Cancelar</button>
                <button className="primary-button" disabled={busy}>{busy?<LoaderCircle size={15} className="spin"/>:<Check size={15}/>}Guardar</button>
              </div>
            </div>
          </form>
        </section>
      </div>
    })()}
    {accessTarget&&<div className="ops-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setAccessTarget(null)}}>
      <section className="ops-dialog smart-dialog" role="dialog" aria-modal="true" aria-labelledby="courier-access-title">
        <div className="dialog-heading">
          <div><span className="eyebrow">MENSAJEROS · ACCESO WEB</span><h2 id="courier-access-title">Crear acceso para {accessTarget.nombre||accessTarget.nombre1}</h2></div>
          <button className="icon-button" aria-label="Cerrar" onClick={()=>setAccessTarget(null)}><X size={18}/></button>
        </div>
        <form onSubmit={createCourierAccess}>
          <div className="dialog-body">
            <div className="form-section">
              <div className="form-section-head">
                <span className="form-section-title"><i>1</i>Credenciales del mensajero</span>
                <div className="smart-pill-bar"><span className="smart-pill">Cód. mensajero #{accessTarget.cod_mensa}</span><span className="smart-pill">Rol: Mensajero</span></div>
              </div>
              <div className="dialog-fields">
                <label className="field-wide">Correo electrónico <em>*</em><input type="email" required autoFocus placeholder="mensajero@empresa.com" value={accessForm.email} onChange={e=>setAccessForm(f=>({...f,email:e.target.value}))}/></label>
                <label className="field-wide">Contraseña temporal (mín. 8 caracteres) <em>*</em><input type="password" required minLength={8} placeholder="Mínimo 8 caracteres" value={accessForm.password} onChange={e=>setAccessForm(f=>({...f,password:e.target.value}))}/></label>
              </div>
            </div>
            {accessErr&&<div className="ops-error"><CircleAlert size={15}/>{accessErr}</div>}
          </div>
          <div className="dialog-actions">
            <span className="muted">Solo verá sus propias guías en Mis entregas</span>
            <div className="dialog-actions-right">
              <button type="button" className="outline-button" onClick={()=>setAccessTarget(null)}>Cancelar</button>
              <button className="primary-button" disabled={accessBusy}>{accessBusy?<LoaderCircle size={15} className="spin"/>:<Check size={15}/>}Habilitar acceso</button>
            </div>
          </div>
        </form>
      </section>
    </div>}
  </>
}

const webRoles = [
  { value: 'admin', label: 'Administrador (total)' },
  { value: 'operador', label: 'Operador (guías y distribución)' },
  { value: 'facturacion', label: 'Facturación' },
  { value: 'contabilidad', label: 'Contabilidad y nómina' },
  { value: 'consulta', label: 'Consulta (solo lectura)' },
]

function UserPermissions(){
  const confirm=useConfirm()
  const [tab,setTab]=useState('web')
  const [webUsers,setWebUsers]=useState([]),[drafts,setDrafts]=useState({}),[savingId,setSavingId]=useState(''),[deletingId,setDeletingId]=useState(''),[notice,setNotice]=useState('')
  const [creating,setCreating]=useState(false),[newUser,setNewUser]=useState({email:'',nombre:'',password:'',role:'operador'}),[createBusy,setCreateBusy]=useState(false)
  const [editing,setEditing]=useState(null),[editBusy,setEditBusy]=useState(false)
  const [users,setUsers]=useState([]),[permissions,setPermissions]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[term,setTerm]=useState('')
  async function reload(){
    setLoading(true);setError('')
    if(!supabase){setWebUsers([]);setUsers([]);setPermissions([]);setLoading(false);return}
    const [authRes,userResult,permissionResult]=await Promise.all([
      supabase.rpc('mercurio_listar_usuarios_web'),
      supabase.schema('legacy').from('web_users').select('codigo,usuario,tipo,estado').order('usuario'),
      supabase.schema('legacy').from('tbl_usuarios_permisos').select('usuario,menu,tipo').order('usuario').limit(1000),
    ])
    if(authRes.error && !String(authRes.error.message||'').includes('administrador')) setError(errorText(authRes.error))
    else setWebUsers(authRes.data||[])
    if(userResult.error||permissionResult.error) setError(errorText(userResult.error||permissionResult.error))
    else { setUsers(userResult.data||[]); setPermissions(permissionResult.data||[]) }
    setLoading(false)
  }
  useEffect(()=>{reload()},[])
  async function createWebUser(event){
    event.preventDefault()
    setCreateBusy(true);setError('');setNotice('')
    const {error:rpcErr}=await supabase.rpc('mercurio_crear_usuario_web',{
      p_email: newUser.email.trim(),
      p_password: newUser.password,
      p_nombre: newUser.nombre.trim()||null,
      p_role: newUser.role,
    })
    if(rpcErr){setError(errorText(rpcErr));setCreateBusy(false);return}
    setNotice(`Usuario ${newUser.email.trim()} creado y confirmado con rol ${newUser.role}. Ya puede iniciar sesión.`)
    setNewUser({email:'',nombre:'',password:'',role:'operador'})
    setCreating(false);setCreateBusy(false);await reload()
  }
  async function saveAccess(user){
    if(user.mercurio_role==='admin') return
    const d=drafts[user.id]||{ role: user.mercurio_role||'operador', access: Boolean(user.mercurio_access) }
    setSavingId(user.id);setError('');setNotice('')
    const {error:rpcErr}=await supabase.rpc('mercurio_actualizar_acceso_usuario',{ p_user_id: user.id, p_access: d.access, p_role: d.role })
    if(rpcErr) setError(errorText(rpcErr))
    else { setNotice(`Permisos actualizados para ${user.email}. El usuario debe recargar o volver a iniciar sesión para aplicar el nuevo rol.`); await reload() }
    setSavingId('')
  }
  function openEdit(user){
    if(user.mercurio_role==='admin') return
    setError('');setNotice('')
    setEditing({
      id: user.id,
      email: user.email||'',
      nombre: user.full_name||'',
      role: user.mercurio_role||'operador',
      access: Boolean(user.mercurio_access),
      password: '',
      isCourier: user.mercurio_role==='mensajero',
      cod_mensa: user.cod_mensa||null,
    })
  }
  async function saveEdit(event){
    event.preventDefault()
    if(!editing) return
    setEditBusy(true);setError('');setNotice('')
    const {error:rpcErr}=await supabase.rpc('mercurio_editar_usuario_web',{
      p_user_id: editing.id,
      p_email: editing.email.trim(),
      p_nombre: editing.nombre.trim()||null,
      p_role: editing.isCourier ? 'mensajero' : editing.role,
      p_access: editing.access,
      p_password: editing.password.trim()||null,
    })
    if(rpcErr){setError(errorText(rpcErr));setEditBusy(false);return}
    setNotice(`Usuario ${editing.email.trim()} actualizado correctamente.`)
    setEditing(null);setEditBusy(false);await reload()
  }
  async function deleteWebUser(user){
    if(user.mercurio_role==='admin') return
    const isCourier=user.mercurio_role==='mensajero'
    const ok=await confirm({
      title: isCourier ? `¿Eliminar acceso del mensajero #${user.cod_mensa||''}?` : '¿Eliminar usuario web?',
      message: isCourier
        ? `Se eliminará la cuenta web de ${user.email}. Su ficha en el módulo Mensajeros y el historial de entregas/nómina se conservan intactos; podrás crearle acceso nuevamente cuando lo necesites.`
        : `Se eliminará permanentemente la cuenta web de ${user.email}. Esta acción no se puede deshacer.`,
      confirmText: isCourier ? 'Eliminar acceso' : 'Eliminar usuario',
      danger: true,
    })
    if(!ok) return
    setDeletingId(user.id);setError('');setNotice('')
    const {error:rpcErr}=await supabase.rpc('mercurio_eliminar_usuario_web',{ p_user_id: user.id })
    if(rpcErr) setError(errorText(rpcErr))
    else { setNotice(isCourier ? `Acceso web eliminado para ${user.email}.` : `Usuario ${user.email} eliminado correctamente.`); await reload() }
    setDeletingId('')
  }
  const adminWebUsers=webUsers.filter(u=>u.mercurio_role!=='mensajero')
  const courierWebUsers=webUsers.filter(u=>u.mercurio_role==='mensajero')
  const visibleWeb=adminWebUsers.filter(u=>`${u.email} ${u.full_name||''} ${u.mercurio_role}`.toLowerCase().includes(term.toLowerCase()))
  const visibleCourierWeb=courierWebUsers.filter(u=>`${u.email} ${u.full_name||''} ${u.cod_mensa||''}`.toLowerCase().includes(term.toLowerCase()))
  const visibleLegacy=users.filter(row=>`${row.usuario} ${row.tipo} ${row.estado}`.toLowerCase().includes(term.toLowerCase()))
  const permissionsByUser=useMemo(()=>permissions.reduce((acc,row)=>{acc[row.usuario]=(acc[row.usuario]||0)+1;return acc},{}),[permissions])
  return <>
    <Header icon={ShieldCheck} eyebrow="SISTEMA · ACCESO Y ROLES" title="Usuarios y permisos" intro="Crea cuentas administrativas, asigna roles (RBAC) y controla el acceso de los mensajeros vinculados." action={<div style={{display:'flex',gap:8}}><button type="button" className="outline-button" onClick={reload}>Actualizar <ArrowDown size={13}/></button><button type="button" className="primary-button" onClick={()=>{setError('');setCreating(true)}}><Plus size={15}/>Nuevo usuario administrativo</button></div>}/>
    <div className="dist-tabs" role="tablist" aria-label="Tipo de usuarios">
      <button type="button" role="tab" aria-selected={tab==='web'} className={`dist-tab ${tab==='web'?'active':''}`} onClick={()=>{setTab('web');setTerm('')}}>Usuarios administrativos ({adminWebUsers.length})</button>
      <button type="button" role="tab" aria-selected={tab==='couriers'} className={`dist-tab ${tab==='couriers'?'active':''}`} onClick={()=>{setTab('couriers');setTerm('')}}>Mensajeros con acceso ({courierWebUsers.length})</button>
      <button type="button" role="tab" aria-selected={tab==='legacy'} className={`dist-tab ${tab==='legacy'?'active':''}`} onClick={()=>{setTab('legacy');setTerm('')}}>Directorio legado ({users.length})</button>
    </div>
    {notice&&<div className="ops-success ops-page-error"><Check size={15}/>{notice}</div>}
    {error&&<div className="ops-error ops-page-error"><CircleAlert size={15}/>{error}</div>}
    {tab==='web'?<><section className="panel ops-list-panel">
      <div className="ops-list-toolbar"><div className="ops-count"><span className="ops-icon"><ShieldCheck size={17}/></span><span><strong>{visibleWeb.length}</strong> cuentas administrativas</span></div><label className="ops-search"><Search size={15}/><input placeholder="Buscar nombre, correo o rol…" value={term} onChange={e=>setTerm(e.target.value)}/></label></div>
      {loading?<div className="ops-state"><LoaderCircle size={18} className="spin"/>Cargando cuentas web…</div>:visibleWeb.length===0?<div className="ops-empty"><strong>Sin cuentas visibles</strong><span>Solo el rol administrador puede listar y crear cuentas web.</span></div>:<div className="table-wrap"><table className="ops-table"><thead><tr>{['USUARIO / CORREO','ROL MERCURIO','ACCESO','ÚLTIMO INGRESO','ACCIONES'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{visibleWeb.map(u=>{
        const isAdmin=u.mercurio_role==='admin'
        const d=drafts[u.id]||{ role: u.mercurio_role||'operador', access: Boolean(u.mercurio_access) }
        return <tr key={u.id}>
          <td><strong>{u.full_name||u.email}</strong><small className="muted" style={{display:'block',marginTop:2}}>{u.full_name?`${u.email} · `:''}{u.email_confirmed?'Correo confirmado':'Pendiente confirmar'}</small></td>
          <td>{isAdmin?<span className="bulk-pill doc">Administrador</span>:<select className="status-select" style={{maxWidth:220,minWidth:185}} aria-label={`Rol de ${u.email}`} value={d.role} onChange={e=>setDrafts(cur=>({...cur,[u.id]:{...d,role:e.target.value}}))}>{webRoles.map(r=><option key={r.value} value={r.value}>{r.label}</option>)}</select>}</td>
          <td>{isAdmin?<span className="muted" style={{fontSize:12}}>Activo</span>:<label style={{display:'inline-flex',alignItems:'center',gap:6,fontSize:12,cursor:'pointer'}}><input type="checkbox" checked={d.access} onChange={e=>setDrafts(cur=>({...cur,[u.id]:{...d,access:e.target.checked}}))}/>{d.access?'Activo':'Bloqueado'}</label>}</td>
          <td>{u.last_sign_in_at?new Date(u.last_sign_in_at).toLocaleString('es-CO'):'Nunca'}</td>
          <td>{isAdmin?<span className="muted" style={{fontSize:11}} title="La cuenta de administrador está protegida">Protegido</span>:<div className="row-icon-actions"><button type="button" className="row-icon-btn primary" title="Guardar rol y acceso" aria-label="Guardar rol y acceso" disabled={savingId===u.id||deletingId===u.id} onClick={()=>saveAccess(u)}>{savingId===u.id?<LoaderCircle size={14} className="spin"/>:<Save size={14}/>}</button><button type="button" className="row-icon-btn" title="Editar usuario" aria-label="Editar usuario" disabled={deletingId===u.id} onClick={()=>openEdit(u)}><Pencil size={14}/></button><button type="button" className="row-icon-btn danger" title="Eliminar usuario" aria-label="Eliminar usuario" disabled={deletingId===u.id} onClick={()=>deleteWebUser(u)}>{deletingId===u.id?<LoaderCircle size={14} className="spin"/>:<Trash2 size={14}/>}</button></div>}</td>
        </tr>
      })}</tbody></table></div>}
      <div className="ops-list-footer"><span>Supabase Auth · Edición y eliminación seguras (administrador protegido)</span><span>Solo administradores pueden crear o modificar accesos</span></div>
    </section>
    <section className="panel ops-list-panel" style={{marginTop:16}}>
      <div className="ops-list-toolbar"><div className="ops-count"><span className="ops-icon"><ShieldCheck size={17}/></span><span><strong>Alcance de cada rol (menú + base de datos)</strong></span></div><span style={{fontSize:11,color:'#667085'}}>Al cambiar un rol, el usuario debe cerrar sesión y volver a entrar</span></div>
      <div className="table-wrap"><table className="ops-table"><thead><tr>{['ROL','MÓDULOS VISIBLES EN MENÚ','ESCRITURA EN SUPABASE (RLS)'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>
        <tr><td><strong>Administrador</strong></td><td>Todos (22 módulos, incluidos Usuarios, Agencias y Configuración)</td><td>Total en todas las tablas y funciones</td></tr>
        <tr><td><strong>Operador</strong></td><td>Resumen, Ingreso, Carga bases, Guías, Órdenes, Distribución, Despachos, Devoluciones, Planillado, Seguimiento, Entregas, Clientes, Mensajeros, Zonificación, Informes, Telemercadeo</td><td>Operación completa; sin escritura en Facturación, Nómina, Tarifas, Agencias ni Usuarios</td></tr>
        <tr><td><strong>Facturación</strong></td><td>Resumen, Guías, Órdenes, Seguimiento, Clientes, Facturación, Informes, Auditoría</td><td>Facturas manuales/automáticas, tarifas y precios; sin acceso a Usuarios ni Configuración</td></tr>
        <tr><td><strong>Contabilidad</strong></td><td>Resumen, Guías, Seguimiento, Clientes, Mensajeros, Facturación, Contabilidad, Informes, Auditoría</td><td>Facturación, nómina automática y costos fijos; sin acceso a Usuarios ni Configuración</td></tr>
        <tr><td><strong>Consulta</strong></td><td>Resumen, Guías, Seguimiento, Informes, Auditoría</td><td>Solo lectura en toda la plataforma (bloqueado cualquier cambio o creación)</td></tr>
        <tr><td><strong>Mensajero</strong></td><td>Solo <strong>Mis entregas</strong> (guías asignadas a su código)</td><td>Solo puede registrar entrega (con foto/PDF) o devolución sobre sus propias guías; se crea desde el módulo <strong>Mensajeros</strong></td></tr>
      </tbody></table></div>
    </section></>:tab==='couriers'?<section className="panel ops-list-panel">
      <div className="ops-list-toolbar"><div className="ops-count"><span className="ops-icon"><Truck size={17}/></span><span><strong>{visibleCourierWeb.length}</strong> mensajeros con acceso web</span></div><label className="ops-search"><Search size={15}/><input placeholder="Buscar nombre, correo o código…" value={term} onChange={e=>setTerm(e.target.value)}/></label></div>
      {loading?<div className="ops-state"><LoaderCircle size={18} className="spin"/>Cargando accesos de mensajeros…</div>:visibleCourierWeb.length===0?<div className="ops-empty"><strong>Aún no hay mensajeros con acceso web</strong><span>Ve al módulo <strong>Mensajeros</strong> y haz clic en <strong>Crear acceso</strong> sobre el mensajero que desees habilitar.</span></div>:<div className="table-wrap"><table className="ops-table"><thead><tr>{['MENSAJERO / CORREO','CÓD. MENSAJERO','ACCESO','ÚLTIMO INGRESO','ACCIONES'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{visibleCourierWeb.map(u=>{
        const d=drafts[u.id]||{ role: 'mensajero', access: Boolean(u.mercurio_access) }
        return <tr key={u.id}>
          <td><strong>{u.full_name||u.email}</strong><small className="muted" style={{display:'block',marginTop:2}}>{u.full_name?`${u.email} · `:''}Portal Mis entregas</small></td>
          <td><span className="bulk-pill doc">Mensajero #{u.cod_mensa||'—'}</span></td>
          <td><label style={{display:'inline-flex',alignItems:'center',gap:6,fontSize:12,cursor:'pointer'}}><input type="checkbox" checked={d.access} onChange={e=>setDrafts(cur=>({...cur,[u.id]:{role:'mensajero',access:e.target.checked}}))}/>{d.access?'Activo':'Bloqueado'}</label></td>
          <td>{u.last_sign_in_at?new Date(u.last_sign_in_at).toLocaleString('es-CO'):'Nunca'}</td>
          <td><div className="row-icon-actions"><button type="button" className="row-icon-btn primary" title="Guardar acceso" aria-label="Guardar acceso" disabled={savingId===u.id||deletingId===u.id} onClick={()=>saveAccess(u)}>{savingId===u.id?<LoaderCircle size={14} className="spin"/>:<Save size={14}/>}</button><button type="button" className="row-icon-btn" title="Editar acceso del mensajero" aria-label="Editar acceso del mensajero" disabled={deletingId===u.id} onClick={()=>openEdit(u)}><Pencil size={14}/></button><button type="button" className="row-icon-btn danger" title="Eliminar acceso web" aria-label="Eliminar acceso web" disabled={deletingId===u.id} onClick={()=>deleteWebUser(u)}>{deletingId===u.id?<LoaderCircle size={14} className="spin"/>:<Trash2 size={14}/>}</button></div></td>
        </tr>
      })}</tbody></table></div>}
      <div className="ops-list-footer"><span>Para habilitar un nuevo mensajero, hazlo desde el módulo <strong>Mensajeros → Crear acceso</strong></span><span>Eliminar el acceso web no borra la ficha ni el historial del mensajero</span></div>
    </section>:<section className="panel ops-list-panel">
      <div className="ops-list-toolbar"><div className="ops-count"><span className="ops-icon"><ShieldCheck size={17}/></span><span><strong>{visibleLegacy.length}</strong> usuarios legados (solo referencia histórica)</span></div><label className="ops-search"><Search size={15}/><input placeholder="Buscar usuario o perfil…" value={term} onChange={e=>setTerm(e.target.value)}/></label></div>
      {loading?<div className="ops-state"><LoaderCircle size={18} className="spin"/>Cargando usuarios…</div>:visibleLegacy.length===0?<div className="ops-empty"><strong>{term?'Sin coincidencias':'No hay usuarios heredados'}</strong><span>Esta tabla conserva solo referencia histórica del antiguo sistema Java (no otorga acceso web).</span></div>:<div className="table-wrap"><table className="ops-table"><thead><tr>{['USUARIO','TIPO','ESTADO','PERMISOS'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{visibleLegacy.map(row=><tr key={row.codigo}><td><strong>{row.usuario}</strong></td><td>{row.tipo}</td><td>{row.estado}</td><td>{permissionsByUser[row.codigo]||0}</td></tr>)}</tbody></table></div>}
      <div className="ops-list-footer"><span>{supabase?'Supabase · legacy.web_users / tbl_usuarios_permisos (solo consulta histórica)':'Vista previa'}</span></div>
    </section>}
    {creating&&<div className="ops-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setCreating(false)}}>
      <section className="ops-dialog smart-dialog" role="dialog" aria-modal="true" aria-labelledby="new-user-title">
        <div className="dialog-heading">
          <div><span className="eyebrow">SISTEMA · NUEVA CUENTA</span><h2 id="new-user-title">Crear usuario web</h2></div>
          <button className="icon-button" aria-label="Cerrar" onClick={()=>setCreating(false)}><X size={18}/></button>
        </div>
        <form onSubmit={createWebUser}>
          <div className="dialog-body">
            <div className="form-section">
              <div className="form-section-head"><span className="form-section-title"><i>1</i>Credenciales y rol</span></div>
              <div className="dialog-fields">
                <label className="field-wide">Correo electrónico <em>*</em><input type="email" required autoFocus placeholder="operador@empresa.com" value={newUser.email} onChange={e=>setNewUser(u=>({...u,email:e.target.value}))}/></label>
                <label>Nombre completo<input placeholder="Ej. Carlos Gómez" value={newUser.nombre} onChange={e=>setNewUser(u=>({...u,nombre:e.target.value}))}/></label>
                <label>Contraseña temporal (mín. 8) <em>*</em><input type="password" required minLength={8} placeholder="Mínimo 8 caracteres" value={newUser.password} onChange={e=>setNewUser(u=>({...u,password:e.target.value}))}/></label>
                <div className="field-wide" style={{display:'flex',flexDirection:'column',gap:5}}>
                  <span style={{fontSize:10,fontWeight:600,color:'#62697a'}}>Rol inicial</span>
                  <div className="chip-group">{webRoles.map(r=><button key={r.value} type="button" className={`chip ${newUser.role===r.value?'active':''}`} onClick={()=>setNewUser(u=>({...u,role:r.value}))}>{r.label}</button>)}</div>
                </div>
              </div>
            </div>
            {error&&<div className="ops-error"><CircleAlert size={15}/>{error}</div>}
          </div>
          <div className="dialog-actions">
            <span className="muted">El correo queda confirmado y activo de inmediato</span>
            <div className="dialog-actions-right">
              <button type="button" className="outline-button" onClick={()=>setCreating(false)}>Cancelar</button>
              <button className="primary-button" disabled={createBusy}>{createBusy?<LoaderCircle size={15} className="spin"/>:<Check size={15}/>}Crear usuario</button>
            </div>
          </div>
        </form>
      </section>
    </div>}
    {editing&&<div className="ops-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setEditing(null)}}>
      <section className="ops-dialog smart-dialog" role="dialog" aria-modal="true" aria-labelledby="edit-user-title">
        <div className="dialog-heading">
          <div><span className="eyebrow">{editing.isCourier?`MENSAJERO #${editing.cod_mensa||''} · ACCESO WEB`:'SISTEMA · EDITAR CUENTA'}</span><h2 id="edit-user-title">Editar usuario</h2></div>
          <button className="icon-button" aria-label="Cerrar" onClick={()=>setEditing(null)}><X size={18}/></button>
        </div>
        <form onSubmit={saveEdit}>
          <div className="dialog-body">
            <div className="form-section">
              <div className="form-section-head"><span className="form-section-title"><i>1</i>Datos y acceso</span></div>
              <div className="dialog-fields">
                <label className="field-wide">Correo electrónico <em>*</em><input type="email" required autoFocus value={editing.email} onChange={e=>setEditing(u=>({...u,email:e.target.value}))}/></label>
                <label>Nombre completo<input placeholder="Ej. Carlos Gómez" value={editing.nombre} onChange={e=>setEditing(u=>({...u,nombre:e.target.value}))}/></label>
                <label>Nueva contraseña (opcional)<input type="password" minLength={8} placeholder="Dejar vacía para no cambiar" value={editing.password} onChange={e=>setEditing(u=>({...u,password:e.target.value}))}/></label>
                {!editing.isCourier&&<div className="field-wide" style={{display:'flex',flexDirection:'column',gap:5}}>
                  <span style={{fontSize:10,fontWeight:600,color:'#62697a'}}>Rol en Mercurio</span>
                  <div className="chip-group">{webRoles.map(r=><button key={r.value} type="button" className={`chip ${editing.role===r.value?'active':''}`} onClick={()=>setEditing(u=>({...u,role:r.value}))}>{r.label}</button>)}</div>
                </div>}
                <label className="field-wide" style={{flexDirection:'row',alignItems:'center',gap:8,cursor:'pointer'}}>
                  <input type="checkbox" style={{width:'auto'}} checked={editing.access} onChange={e=>setEditing(u=>({...u,access:e.target.checked}))}/>
                  <span>Acceso web activo (desmarca para bloquear temporalmente)</span>
                </label>
              </div>
            </div>
            {error&&<div className="ops-error"><CircleAlert size={15}/>{error}</div>}
          </div>
          <div className="dialog-actions">
            <span className="muted">Los cambios de rol aplican al recargar o volver a iniciar sesión</span>
            <div className="dialog-actions-right">
              <button type="button" className="outline-button" onClick={()=>setEditing(null)}>Cancelar</button>
              <button className="primary-button" disabled={editBusy}>{editBusy?<LoaderCircle size={15} className="spin"/>:<Check size={15}/>}Guardar cambios</button>
            </div>
          </div>
        </form>
      </section>
    </div>}
  </>
}
