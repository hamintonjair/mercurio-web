import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowRight, Check, CircleAlert, FilePlus2, Layers, LoaderCircle, MapPinned, Plus, Printer, Save, Search, Truck, X } from 'lucide-react'
import { supabase } from '../lib/supabase.js'
import { usePrincipalRealtime } from '../lib/usePrincipalRealtime.js'
import { printGuideBatch, printGuideLabel } from '../lib/printDocuments.js'
import { HelpTip } from './HelpTip.jsx'
import './operations.css'
import './distribution.css'

const knownStatuses = ['BASE DE DATOS','VERIFICADO','LIBERADO','EN ZONA','ENTREGA','ENTREGA EFECTIVA','ENTREGA BAJO PUERTA','DEVOLUCION','RETENIDO','FALTANTE']
const bulkActions = [
  { value: 'VERIFICADO', label: 'Verificar en bloque', allowedFrom: ['BASE DE DATOS'] },
  { value: 'EN ZONA', label: 'Cargar a mensajero en bloque', allowedFrom: ['BASE DE DATOS','VERIFICADO','LIBERADO'] },
  { value: 'ENTREGA', label: 'Descargar entregas en bloque', allowedFrom: ['EN ZONA','DEVOLUCION'] },
  { value: 'ENTREGA EFECTIVA', label: 'Cambio a entrega efectiva en bloque', allowedFrom: ['EN ZONA','DEVOLUCION'] },
  { value: 'DEVOLUCION', label: 'Devolución en bloque', allowedFrom: ['EN ZONA','DEVOLUCION','ENTREGA','ENTREGA EFECTIVA','ENTREGA BAJO PUERTA','Ent. Bajo Puerta'] },
  { value: 'LIBERADO', label: 'Liberar en bloque', allowedFrom: ['EN ZONA','DEVOLUCION','ENTREGA','ENTREGA EFECTIVA','ENTREGA BAJO PUERTA','FALTANTE','RETENIDO'] },
  { value: 'RETENIDO', label: 'Retener en bloque', allowedFrom: ['BASE DE DATOS','VERIFICADO','LIBERADO'] },
  { value: 'FALTANTE', label: 'Registrar faltantes en bloque', allowedFrom: ['BASE DE DATOS'] },
]
const parseGuides = (text) => Array.from(new Set(String(text || '').split(/[\s,;]+/).map(item => item.trim()).filter(Boolean)))
const statusTransitions = {
  'BASE DE DATOS':['VERIFICADO','RETENIDO','EN ZONA','FALTANTE'],
  VERIFICADO:['EN ZONA','RETENIDO'],
  LIBERADO:['EN ZONA','RETENIDO'],
  'EN ZONA':['ENTREGA','DEVOLUCION','LIBERADO'],
  DEVOLUCION:['ENTREGA','LIBERADO'],
  RETENIDO:['LIBERADO'],
  FALTANTE:['LIBERADO'],
  ENTREGA:['DEVOLUCION','LIBERADO'],
  'ENTREGA EFECTIVA':['DEVOLUCION','LIBERADO'],
  'ENTREGA BAJO PUERTA':['DEVOLUCION','LIBERADO'],
  DESPACHADO:['VERIFICADO','EN ZONA','LIBERADO'],
  'RETORNO FISICO':[],
}
const errorText=(error)=>error?.message||'No se pudo completar la operación.'

function Header({title,intro,eyebrow,action,help}){return <div className="ops-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}{help&&<HelpTip {...help}/>}</h1><p>{intro}</p></div>{action}</div>}

export function LegacyGuideOperations({type}){
  const [rows,setRows]=useState([]),[clients,setClients]=useState([]),[municipalities,setMunicipalities]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[term,setTerm]=useState(''),[creating,setCreating]=useState(false),[tracking,setTracking]=useState(null)
  const [trackMode,setTrackMode]=useState('individual'),[batchField,setBatchField]=useState('guia'),[batchText,setBatchText]=useState(''),[batchRows,setBatchRows]=useState(null),[batchBusy,setBatchBusy]=useState(false)
  const isTracking=type==='seguimiento',isEntry=type==='ingreso'
  async function reload(silent = false){if(!silent)setLoading(true);setError('');if(!supabase){setRows(JSON.parse(localStorage.getItem('mercurio-preview-principal')||'[]'));setClients(JSON.parse(localStorage.getItem('mercurio-preview-tbl_clientes')||'[]'));setMunicipalities(JSON.parse(localStorage.getItem('mercurio-preview-tbl_municipios')||'[]'));setLoading(false);return}const [guideResult,clientResult,mun1,mun2]=await Promise.all([supabase.schema('legacy').from('principal').select('guia,orden,remision,cod_cliente,remitente,producto,tipo,id_destinatario,destinatario,telefono,direccion,ciudad,municipio,departamento,codigo_dane,zona,zona_cargue,doc_cargue,mensajero,fechaingreso,fechaentrega,estado,devolucion,cod_mensa,valor_cliente,valor_mensa,peso,prioridad').order('fechaingreso',{ascending:false,nullsFirst:true}).limit(500),supabase.schema('legacy').from('tbl_clientes').select('codigo_cliente,razon_social').order('razon_social'),supabase.schema('legacy').from('tbl_municipios').select('codigo_dane,departamento,municipio').order('municipio').range(0,999),supabase.schema('legacy').from('tbl_municipios').select('codigo_dane,departamento,municipio').order('municipio').range(1000,1999)]);const failure=[guideResult,clientResult,mun1].find(result=>result.error);if(failure&&!silent)setError(errorText(failure.error));if(!guideResult.error)setRows(guideResult.data||[]);if(!clientResult.error)setClients(clientResult.data||[]);if(!mun1.error)setMunicipalities([...(mun1.data||[]),...(mun2.data||[])]);if(!silent)setLoading(false)}
  useEffect(()=>{reload()},[type])
  usePrincipalRealtime(()=>reload(true),Boolean(supabase))
  const visible=useMemo(()=>rows.filter(row=>`${row.guia} ${row.destinatario} ${row.remitente} ${row.municipio} ${row.mensajero||''} ${row.estado}`.toLowerCase().includes(term.toLowerCase())),[rows,term])
  const clientMap=useMemo(()=>Object.fromEntries(clients.map(row=>[row.codigo_cliente,row.razon_social])),[clients])
  const title=isTracking?'Seguimiento de guías':isEntry?'Ingreso de envíos':'Guías y manifiestos'
  async function createGuide(values){if(!supabase){const next=[{...values,estado:'BASE DE DATOS',devolucion:'N/A'},...rows];localStorage.setItem('mercurio-preview-principal',JSON.stringify(next));setRows(next);return{data:true}}const {data,error:saveError}=await supabase.rpc('mercurio_ingresar_guia',{p_data:values});if(saveError)return{error:saveError};await reload();return{data}}
  async function searchTracking(event){event.preventDefault();setTracking(null);setError('');const guide=rows.find(row=>row.guia.toLowerCase()===term.trim().toLowerCase());if(!guide){setError('No encontramos una guía con ese número.');return}if(!supabase){setTracking({guide,events:[]});return}const {data,error:queryError}=await supabase.schema('legacy').from('gestion').select('id,estado,motivo,accion,usuario,f_ingreso,f_estado,cod_mensa').eq('guia',guide.guia).order('f_ingreso',{ascending:false}).limit(200);if(queryError)setError(errorText(queryError));else setTracking({guide,events:data||[]})}
  async function searchBatch(event){
    event.preventDefault();setError('');setBatchRows(null)
    const keys=parseGuides(batchText)
    if(!keys.length){setError('Ingresa al menos un valor para consultar en lote.');return}
    if(!supabase){
      setBatchRows(rows.filter(r=>keys.includes(String(r[batchField]||''))))
      return
    }
    setBatchBusy(true)
    const {data,error:qErr}=await supabase.schema('legacy').from('principal').select('guia,id_destinatario,destinatario,direccion,municipio,estado,devolucion,fechaingreso,fechaentrega,mensajero,remision').in(batchField,keys.slice(0,500)).limit(1000)
    if(qErr)setError(errorText(qErr));else setBatchRows(data||[])
    setBatchBusy(false)
  }
  const exportBatchCsv=()=>{
    if(!batchRows?.length)return
    const cols=['guia','id_destinatario','destinatario','direccion','municipio','estado','devolucion','fechaingreso','fechaentrega','mensajero','remision']
    const q=v=>`"${String(v??'').replaceAll('"','""')}"`
    const csv=[cols.join(';'),...batchRows.map(r=>cols.map(c=>q(r[c])).join(';'))].join('\n')
    const url=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}))
    const a=document.createElement('a');a.href=url;a.download=`mercurio-consulta-lote-${new Date().toLocaleDateString('en-CA')}.csv`;a.click();URL.revokeObjectURL(url)
  }
  return <>
    <Header eyebrow={isTracking?'OPERACIÓN · TRAZABILIDAD':'OPERACIÓN · ENVÍOS'} title={title} help={isTracking?{title:'¿Cómo consultar Seguimiento?',summary:'Revisa la línea de tiempo completa de una guía o consulta hasta 500 guías / cédulas en bloque.',steps:['En "Consulta individual" ingresa el número de guía para ver quién la tiene y cada cambio de estado.','En "Consulta por lotes" pega varias guías o cédulas de destinatario y exporta el resultado a CSV.']}:{title:'¿Cómo registrar envíos?',summary:'Puerta de entrada para todos los envíos (urbanos locales y regionales a otras ciudades).',steps:['Haz clic en "+ Crear guía" y usa "Generar #" o escanea el código.', 'Elige un Cliente si es empresa facturable (o déjalo ocasional) e indica Valor cliente ($).', 'Luego despáchala en Distribución (local) o en Despachos (otra ciudad).']}} intro={isTracking?'Consulta individual o por lotes (guía / ID destinatario) con historial de Mercurio.':isEntry?'Registra guías con los campos del sistema original.':'Busca guías y consulta su estado original.'} action={!isTracking&&<div style={{display:'flex',gap:8}}>{visible.length>0&&<button type="button" className="outline-button" onClick={()=>printGuideBatch(visible,clientMap)}>Imprimir lote ({Math.min(visible.length,100)})</button>}<button className="primary-button" onClick={()=>setCreating(true)}><Plus size={16}/>{isEntry?'Crear guía':'Nueva guía'}</button></div>}/>
    {isTracking&&<div className="dist-tabs" role="tablist" aria-label="Modo de seguimiento"><button type="button" role="tab" aria-selected={trackMode==='individual'} className={`dist-tab ${trackMode==='individual'?'active':''}`} onClick={()=>{setTrackMode('individual');setError('')}}>Consulta individual</button><button type="button" role="tab" aria-selected={trackMode==='lote'} className={`dist-tab ${trackMode==='lote'?'active':''}`} onClick={()=>{setTrackMode('lote');setError('')}}>Consulta por lotes</button></div>}
    {isTracking&&trackMode==='individual'&&<form className="tracking-search" onSubmit={searchTracking}><Search size={17}/><input aria-label="Número de guía" value={term} onChange={e=>setTerm(e.target.value)} placeholder="Escribe el número de guía" required/><button className="primary-button">Consultar <ArrowRight size={15}/></button></form>}
    {isTracking&&trackMode==='lote'&&<section className="panel ops-list-panel" style={{marginBottom:16}}><form className="bulk-panel" onSubmit={searchBatch}><div className="bulk-grid"><label>Buscar por<select aria-label="Campo de consulta por lote" value={batchField} onChange={e=>setBatchField(e.target.value)}><option value="guia">Número de guía</option><option value="id_destinatario">ID / Cédula del destinatario</option></select></label></div><div className="bulk-textarea-wrap"><span>Lista de valores (uno por línea o separados por coma, máx. 500)</span><textarea aria-label="Valores para consulta por lote" placeholder={"Ej:\n100001\n100002"} value={batchText} onChange={e=>setBatchText(e.target.value)}/></div><div className="bulk-actions"><span className="bulk-actions-left"><strong>{parseGuides(batchText).length}</strong> valor(es) único(s)</span><div style={{display:'flex',gap:8}}>{batchRows?.length>0&&<button type="button" className="outline-button" onClick={exportBatchCsv}>Exportar CSV <ArrowDown size={13}/></button>}<button className="primary-button" disabled={batchBusy||!parseGuides(batchText).length}>{batchBusy?<LoaderCircle size={15} className="spin"/>:<Search size={15}/>}Consultar lote</button></div></div></form>{batchRows&&<div className="table-wrap"><table className="ops-table"><thead><tr>{['GUÍA','ID DEST.','DESTINATARIO','MUNICIPIO','ESTADO','MOTIVO','INGRESO','ENTREGA','MENSAJERO'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{batchRows.length?batchRows.map(r=><tr key={r.guia}><td><strong>{r.guia}</strong></td><td>{r.id_destinatario||'—'}</td><td>{r.destinatario}</td><td>{r.municipio}</td><td>{r.estado}</td><td>{r.devolucion||'—'}</td><td>{r.fechaingreso||'—'}</td><td>{r.fechaentrega||'—'}</td><td>{r.mensajero||'—'}</td></tr>):<tr><td colSpan={9} style={{textAlign:'center',padding:18}}>Sin coincidencias para la lista consultada.</td></tr>}</tbody></table></div>}</section>}
    {error&&<div className="ops-error ops-page-error"><CircleAlert size={15}/><span>{error}{supabase&&<small>Verifica que `legacy` esté expuesto en Data API y que la sesión tenga acceso Mercurio.</small>}</span></div>}
    {isTracking&&tracking?<section className="tracking-card"><div className="tracking-summary"><div><span className="eyebrow">GUÍA</span><h2>{tracking.guide.guia}</h2><span className="status"><i/>{tracking.guide.estado}</span></div><div className="tracking-recipient"><strong>{tracking.guide.destinatario}</strong><span>{tracking.guide.direccion}</span><small>{tracking.guide.municipio}, {tracking.guide.departamento}</small><small style={{marginTop:4,color:'#5a48d6',fontWeight:600}}>{tracking.guide.mensajero&&tracking.guide.mensajero!=='SIN MENSAJERO'?`Mensajero: ${tracking.guide.mensajero}${tracking.guide.zona_cargue?` · Zona ${tracking.guide.zona_cargue}`:''}`:'Mensajero: Sin asignar'}</small></div></div><div className="timeline">{tracking.events.length?tracking.events.map(event=><div className="timeline-entry" key={event.id}><span className="timeline-dot"/><div><strong>{event.estado}</strong><p>{event.motivo||event.accion} · {event.usuario||'Usuario'}</p><small>{event.f_estado||event.f_ingreso?new Date(event.f_estado||event.f_ingreso).toLocaleString('es-CO'):''}</small></div></div>):<div className="ops-empty compact-empty">No hay movimientos registrados para esta guía.</div>}</div></section>:!isTracking&&<section className="panel ops-list-panel"><div className="ops-list-toolbar"><div className="ops-count"><span className="ops-icon"><Truck size={17}/></span><span><strong>{visible.length}</strong> guías</span></div><label className="ops-search"><Search size={15}/><input aria-label="Buscar guías" placeholder="Guía, destinatario, mensajero o municipio…" value={term} onChange={e=>setTerm(e.target.value)}/></label></div>{loading?<div className="ops-state"><LoaderCircle size={18} className="spin"/>Cargando guías…</div>:visible.length===0?<div className="ops-empty"><div className="ops-empty-icon"><Truck size={22}/></div><strong>{term?'No encontramos coincidencias':'No hay guías registradas'}</strong><span>{term?'Prueba con otra guía o destinatario.':'Los registros aparecerán al ingresar la primera guía del legado.'}</span>{!term&&<button className="outline-button" onClick={()=>setCreating(true)}><Plus size={15}/>Crear guía</button>}</div>:<div className="table-wrap"><table className="ops-table"><thead><tr>{['GUÍA','REMITENTE','DESTINATARIO','MUNICIPIO','MENSAJERO','CLIENTE','ESTADO','INGRESO','ACCIONES'].map(label=><th key={label}>{label}</th>)}</tr></thead><tbody>{visible.map(row=><tr key={row.guia}><td><strong className="guide-number">{row.guia}</strong></td><td>{row.remitente}</td><td>{row.destinatario}</td><td>{row.municipio}</td><td>{row.mensajero&&row.mensajero!=='SIN MENSAJERO'?<div><strong>{row.mensajero}</strong>{row.zona_cargue&&<small className="muted" style={{display:'block'}}>{row.zona_cargue}</small>}</div>:<span className="muted">Sin asignar</span>}</td><td>{clientMap[row.cod_cliente]||row.cod_cliente||'—'}</td><td>{row.estado}</td><td>{row.fechaingreso||'—'}</td><td><button type="button" className="row-icon-btn" title="Imprimir guía" aria-label="Imprimir guía" onClick={()=>printGuideLabel(row,clientMap[row.cod_cliente])}><Printer size={14}/></button></td></tr>)}</tbody></table></div>}<div className="ops-list-footer"><span>{supabase?'Supabase · legacy.principal':'Vista previa · datos locales'}</span><button className="row-action" onClick={()=>reload(false)}>Actualizar <ArrowDown size={13}/></button></div></section>}
    {creating&&<LegacyGuideForm clients={clients} municipalities={municipalities} onClose={()=>setCreating(false)} onSave={createGuide}/>}
  </>
}

function LegacyGuideForm({clients,municipalities,onClose,onSave}){
  const todayIso = new Date().toLocaleDateString('en-CA')
  const makeInitial = () => ({guia:'',orden:'SIN ORDEN',remision:0,cod_cliente:'',remitente:'',producto:'DOCUMENTOS',prioridad:'NORMAL',tipo:'URBANO',id_destinatario:'',destinatario:'',telefono:'',direccion:'',ciudad:'',municipio:'',departamento:'',codigo_dane:'00000',zona:'0',fechaingreso:todayIso,valor_cliente:0,valor_mensa:0,peso:0,comentario1:'',comentario2:''})
  const [values,setValues]=useState(makeInitial),[showExtra,setShowExtra]=useState(false),[keepOpen,setKeepOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[savedMsg,setSavedMsg]=useState('')
  const set=(name,value)=>setValues(current=>({...current,[name]:value}))
  const generateGuide=()=>set('guia',`MG${todayIso.slice(5).replace('-','')}${String(Math.floor(1000+Math.random()*9000))}`)
  const chooseClient=(code)=>{
    const item=clients.find(row=>String(row.codigo_cliente)===String(code))
    setValues(current=>({...current,cod_cliente:code,remitente:item?item.razon_social:current.remitente}))
  }
  const chooseMunicipality=(code)=>{
    const item=municipalities.find(row=>row.codigo_dane===code)
    if(item)setValues(current=>({...current,codigo_dane:item.codigo_dane,municipio:item.municipio,departamento:item.departamento,ciudad:`${item.municipio} / ${item.departamento}`}))
    else setValues(current=>({...current,codigo_dane:'00000',municipio:'',departamento:'',ciudad:''}))
  }
  async function submit(event){
    event.preventDefault();setBusy(true);setError('');setSavedMsg('')
    const record={...values,cod_cliente:values.cod_cliente?Number(values.cod_cliente):0,remision:Number(values.remision||0),valor_cliente:Number(values.valor_cliente||0),valor_mensa:Number(values.valor_mensa||0),peso:Number(values.peso||0)}
    const result=await onSave(record)
    if(result.error){setError(errorText(result.error));setBusy(false);return}
    if(keepOpen){
      setSavedMsg(`Guía ${record.guia} creada. Lista para la siguiente.`)
      setValues(cur=>({...makeInitial(),cod_cliente:cur.cod_cliente,remitente:cur.remitente,remision:cur.remision,orden:cur.orden,producto:cur.producto,prioridad:cur.prioridad,codigo_dane:cur.codigo_dane,municipio:cur.municipio,departamento:cur.departamento,ciudad:cur.ciudad}))
      setBusy(false)
      return
    }
    onClose()
  }
  return <div className="ops-overlay" onMouseDown={event=>{if(event.target===event.currentTarget)onClose()}}>
    <section className="ops-dialog guide-dialog smart-dialog" role="dialog" aria-modal="true" aria-labelledby="legacy-guide-title">
      <div className="dialog-heading">
        <div><span className="eyebrow">INGRESO RÁPIDO · MERCURIO</span><h2 id="legacy-guide-title">Nueva guía</h2></div>
        <button className="icon-button" aria-label="Cerrar" onClick={onClose}><X size={18}/></button>
      </div>
      <form onSubmit={submit}>
        <div className="dialog-body">
          {savedMsg&&<div className="ops-success"><Check size={14}/>{savedMsg}</div>}
          <div className="form-section">
            <div className="form-section-head"><span className="form-section-title"><i>1</i>Envío y remitente</span></div>
            <div className="dialog-fields">
              <label>Guía <em>*</em>
                <div className="input-row">
                  <input required autoFocus maxLength="20" placeholder="Escanea o escribe el número" value={values.guia} onChange={e=>set('guia',e.target.value.trim())}/>
                  <button type="button" className="mini-btn" onClick={generateGuide}>Generar #</button>
                </div>
              </label>
              <label>Cliente
                <select value={values.cod_cliente} onChange={e=>chooseClient(e.target.value)}>
                  <option value="">Cliente ocasional / sin asignar</option>
                  {clients.map(row=><option key={row.codigo_cliente} value={row.codigo_cliente}>{row.razon_social} · {row.codigo_cliente}</option>)}
                </select>
              </label>
              <label className="field-wide">Remitente <em>*</em><input required placeholder="Nombre o empresa que envía" value={values.remitente} onChange={e=>set('remitente',e.target.value)}/></label>
              <div className="field-wide" style={{display:'flex',flexWrap:'wrap',gap:'12px 20px'}}>
                <div style={{display:'flex',flexDirection:'column',gap:5}}>
                  <span style={{fontSize:10,fontWeight:600,color:'#62697a'}}>Producto</span>
                  <div className="chip-group">{['DOCUMENTOS','PAQUETERIA','SOBRES','MASIVO'].map(p=><button key={p} type="button" className={`chip ${values.producto===p?'active':''}`} onClick={()=>set('producto',p)}>{p}</button>)}</div>
                </div>
                <div style={{display:'flex',flexDirection:'column',gap:5}}>
                  <span style={{fontSize:10,fontWeight:600,color:'#62697a'}}>Prioridad</span>
                  <div className="chip-group">{['NORMAL','PRIORITARIA','URGENTE'].map(p=><button key={p} type="button" className={`chip ${values.prioridad===p?'active':''}`} onClick={()=>set('prioridad',p)}>{p}</button>)}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="form-section">
            <div className="form-section-head">
              <span className="form-section-title"><i>2</i>Destinatario y destino</span>
              {values.municipio&&<div className="smart-pill-bar"><span className="smart-pill">{values.municipio} · {values.departamento}</span><span className="smart-pill">DANE {values.codigo_dane}</span></div>}
            </div>
            <div className="dialog-fields">
              <label>Destinatario <em>*</em><input required placeholder="Nombre completo" value={values.destinatario} onChange={e=>set('destinatario',e.target.value)}/></label>
              <label>Teléfono<input placeholder="Celular o fijo" value={values.telefono} onChange={e=>set('telefono',e.target.value)}/></label>
              <label className="field-wide">Dirección de entrega <em>*</em><input required placeholder="Ej. Calle 10 # 20-30 Apto 401" value={values.direccion} onChange={e=>set('direccion',e.target.value)}/></label>
              <label>Municipio destino
                <select value={values.codigo_dane} onChange={e=>chooseMunicipality(e.target.value)}>
                  <option value="00000">Elegir municipio…</option>
                  {municipalities.map((row,index)=><option key={`${row.codigo_dane}-${index}`} value={row.codigo_dane}>{row.municipio} · {row.departamento}</option>)}
                </select>
              </label>
              <label>Valor cliente ($)<input type="number" min="0" placeholder="0" value={values.valor_cliente} onChange={e=>set('valor_cliente',e.target.value)}/></label>
            </div>
          </div>

          <button type="button" className="collapsible-toggle" onClick={()=>setShowExtra(v=>!v)}>
            {showExtra?'− Ocultar remisión, peso y campos avanzados':'+ Mostrar remisión, orden, peso, zona y observaciones'}
          </button>

          {showExtra&&<div className="form-section">
            <div className="form-section-head"><span className="form-section-title"><i>3</i>Remisión, tarifas y detalles</span></div>
            <div className="dialog-fields">
              <label>Remisión (opcional)
                <input type="number" min="0" placeholder="0 si es envío suelto" value={values.remision} onChange={e=>set('remision',e.target.value)}/>
                <small className="muted" style={{fontWeight:400,marginTop:2}}># de remisión creada en Órdenes (0 si no aplica)</small>
              </label>
              <label>Orden (referencia)
                <div className="input-row">
                  <input value={values.orden} onChange={e=>set('orden',e.target.value)}/>
                  <button type="button" className="mini-btn" onClick={()=>set('orden',`ORD${todayIso.slice(5).replace('-','')}-${String(Math.floor(1000+Math.random()*9000))}`)}>Generar #</button>
                </div>
              </label>
              <label>ID destinatario (cédula / NIT)
                <input placeholder="Opcional · documento de quien recibe" value={values.id_destinatario} onChange={e=>set('id_destinatario',e.target.value)}/>
              </label>
              <label>Tipo de servicio
                <select value={values.tipo} onChange={e=>set('tipo',e.target.value)}>
                  {['URBANO','REGIONAL','NACIONAL','PRIORITARIO','EXPRESS'].map(t=><option key={t} value={t}>{t}</option>)}
                </select>
              </label>
              <label>Zona<input value={values.zona} onChange={e=>set('zona',e.target.value)}/></label>
              <label>Fecha de ingreso<input type="date" value={values.fechaingreso} onChange={e=>set('fechaingreso',e.target.value)}/></label>
              <label>Peso (kg)<input type="number" min="0" value={values.peso} onChange={e=>set('peso',e.target.value)}/></label>
              <label>Valor mensajero ($)
                <input type="number" min="0" value={values.valor_mensa} onChange={e=>set('valor_mensa',e.target.value)}/>
                <small className="muted" style={{fontWeight:400,marginTop:2}}>Opcional · dejar en 0 si usa tarifa base del mensajero</small>
              </label>
              <label>Ciudad (texto)<input value={values.ciudad} onChange={e=>set('ciudad',e.target.value)}/></label>
              <label>Código DANE<input value={values.codigo_dane} onChange={e=>set('codigo_dane',e.target.value)}/></label>
              <label className="field-wide">Observación<input placeholder="Indicaciones para el mensajero…" value={values.comentario1} onChange={e=>set('comentario1',e.target.value)}/></label>
            </div>
          </div>}
          {error&&<div className="ops-error"><CircleAlert size={15}/>{error}</div>}
        </div>
        <div className="dialog-actions">
          <label className="keep-open-toggle"><input type="checkbox" checked={keepOpen} onChange={e=>setKeepOpen(e.target.checked)}/>Crear otra al guardar</label>
          <div className="dialog-actions-right">
            <button className="outline-button" type="button" onClick={onClose}>Cancelar</button>
            <button className="primary-button" disabled={busy}>{busy?<LoaderCircle size={15} className="spin"/>:<FilePlus2 size={15}/>}Crear guía</button>
          </div>
        </div>
      </form>
    </section>
  </div>
}

const normalizeText = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()

export function LegacyDistributionBoard(){
  const [mode,setMode]=useState('individual'),[distTerm,setDistTerm]=useState(''),[distPage,setDistPage]=useState(1),[distPageSize,setDistPageSize]=useState(10)
  const [rows,setRows]=useState([]),[drafts,setDrafts]=useState({}),[reasons,setReasons]=useState([]),[couriers,setCouriers]=useState([]),[catalogZones,setCatalogZones]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[busy,setBusy]=useState('')
  const [bulkAction,setBulkAction]=useState('VERIFICADO'),[bulkInput,setBulkInput]=useState(''),[bulkCourier,setBulkCourier]=useState(''),[bulkDoc,setBulkDoc]=useState(''),[bulkZones,setBulkZones]=useState([]),[customZone,setCustomZone]=useState(''),[showAllCityZones,setShowAllCityZones]=useState(false),[bulkDate,setBulkDate]=useState(new Date().toLocaleDateString('en-CA')),[bulkReason,setBulkReason]=useState(''),[bulkBusy,setBulkBusy]=useState(false),[bulkResults,setBulkResults]=useState(null)
  async function reload(silent = false){if(!silent)setLoading(true);setError('');if(!supabase){setRows(JSON.parse(localStorage.getItem('mercurio-preview-principal')||'[]'));setLoading(false);return}const [guides,reasonResult,courierResult,zoneResult]=await Promise.all([supabase.schema('legacy').from('principal').select('guia,destinatario,direccion,municipio,estado,devolucion,cod_mensa,zona,zona_cargue,doc_cargue,doc_descargue,mensajero').order('fechaingreso',{ascending:false,nullsFirst:true}).limit(1000),supabase.schema('legacy').from('tbl_motivos').select('estado,motivo').order('estado'),supabase.schema('legacy').from('mensajero').select('cod_mensa,nombre,nombre1,nombre2,apellido1,apellido2,ciudad,zona1,zona2,zona3,activo').eq('activo','s').order('nombre1'),supabase.schema('legacy').from('tbl_zonas').select('id,zona,nomzona,municipio').order('zona')]);if(guides.error&&!silent)setError(errorText(guides.error));else if(courierResult.error&&!silent)setError(errorText(courierResult.error));if(!guides.error)setRows(guides.data||[]);if(!reasonResult.error)setReasons(reasonResult.data||[]);if(!courierResult.error)setCouriers(courierResult.data||[]);if(!zoneResult.error)setCatalogZones(zoneResult.data||[]);if(!silent)setLoading(false)}
  useEffect(()=>{reload()},[])
  usePrincipalRealtime(()=>reload(true),Boolean(supabase))
  const setDraft=(guide,key,value)=>setDrafts(current=>({...current,[guide]:{...current[guide],[key]:value}}))
  const selectedBulkCourier=useMemo(()=>couriers.find(item=>String(item.cod_mensa)===String(bulkCourier))||null,[couriers,bulkCourier])
  const zonesForCourier=useMemo(()=>{
    const map=new Map()
    const addOpt=(code,label,source)=>{
      const clean=String(code||'').trim()
      if(!clean)return
      const key=normalizeText(clean)
      if(!map.has(key))map.set(key,{code:clean,label:label||clean,source})
    }
    const cityNorm=normalizeText(selectedBulkCourier?.ciudad)
    if(selectedBulkCourier){
      ;[selectedBulkCourier.zona1,selectedBulkCourier.zona2,selectedBulkCourier.zona3].forEach((z,idx)=>{
        if(z)addOpt(z,idx===0?`${z} (principal)`:z,'mensajero')
      })
    }
    catalogZones.forEach(item=>{
      const munNorm=normalizeText(item.municipio)
      const matchesCity=!cityNorm||showAllCityZones||(munNorm&&(munNorm.includes(cityNorm)||cityNorm.includes(munNorm)))
      if(matchesCity&&item.zona){
        addOpt(item.zona,item.nomzona&&normalizeText(item.nomzona)!==normalizeText(item.zona)?`${item.zona} · ${item.nomzona}`:item.zona,item.municipio||'catálogo')
      }
    })
    rows.forEach(row=>{
      const munNorm=normalizeText(row.municipio)
      const matchesCity=!cityNorm||showAllCityZones||(munNorm&&(munNorm.includes(cityNorm)||cityNorm.includes(munNorm)))
      if(matchesCity&&row.zona&&normalizeText(row.zona)!=='sin zona')addOpt(row.zona,row.zona,row.municipio||'guías')
    })
    return Array.from(map.values())
  },[selectedBulkCourier,catalogZones,rows,showAllCityZones])
  const handleSelectBulkCourier=(cod)=>{
    setBulkCourier(cod)
    setShowAllCityZones(false)
    const found=couriers.find(item=>String(item.cod_mensa)===String(cod))
    const defaults=[found?.zona1].map(z=>String(z||'').trim()).filter(Boolean)
    setBulkZones(defaults)
  }
  const toggleBulkZone=(code)=>{
    const clean=String(code||'').trim()
    if(!clean)return
    setBulkZones(current=>{
      const exists=current.some(z=>normalizeText(z)===normalizeText(clean))
      return exists?current.filter(z=>normalizeText(z)!==normalizeText(clean)):[...current,clean]
    })
  }
  const addCustomBulkZone=()=>{
    const parts=customZone.split(/[,;]+/).map(s=>s.trim()).filter(Boolean)
    if(!parts.length)return
    setBulkZones(current=>{
      const next=[...current]
      parts.forEach(p=>{if(!next.some(z=>normalizeText(z)===normalizeText(p)))next.push(p)})
      return next
    })
    setCustomZone('')
  }
  const bulkZoneValue=bulkZones.join(', ')
  async function update(row){
    const draft=drafts[row.guia]||{},state=draft.estado;if(!state)return
    if(state==='EN ZONA'&&(!draft.cod_mensa||!draft.documento||!draft.zona)){setError('Para cargar una guía indica mensajero, documento y zona.');return}
    const needsDocument=['RETENIDO','FALTANTE'].includes(state)||(['ENTREGA','DEVOLUCION'].includes(state)&&row.estado==='EN ZONA')
    const needsDate=['RETENIDO','FALTANTE','ENTREGA','DEVOLUCION'].includes(state)
    if(needsDocument&&(!draft.documento||Number(draft.documento)<=0)){setError('Indica un documento de descargue válido.');return}
    if(needsDate&&!draft.fecha){setError('Indica la fecha de la operación.');return}
    const reason=reasons.find(item=>item.estado===state)?.motivo||'SIN MOTIVO';setBusy(row.guia);setError('')
    if(!supabase){const courier=couriers.find(item=>String(item.cod_mensa)===String(draft.cod_mensa));const courierName=courier?.nombre||[courier?.nombre1,courier?.nombre2,courier?.apellido1,courier?.apellido2].filter(Boolean).join(' ');const next=rows.map(item=>item.guia===row.guia?{...item,estado:state,devolucion:state==='VERIFICADO'?'N/A':reason,...(state==='EN ZONA'?{cod_mensa:Number(draft.cod_mensa),mensajero:courierName,doc_cargue:Number(draft.documento),zona_cargue:draft.zona}:{}),...(draft.documento?{doc_descargue:Number(draft.documento)}:{}),...(draft.fecha?{fechaentrega:draft.fecha}:{})}:item);setRows(next);localStorage.setItem('mercurio-preview-principal',JSON.stringify(next));setDrafts(current=>({...current,[row.guia]:{}}));setBusy('');return}
    const result=state==='EN ZONA'?await supabase.rpc('mercurio_cargar_guia',{p_guia:row.guia,p_cod_mensa:Number(draft.cod_mensa),p_documento:Number(draft.documento),p_zona:draft.zona}):await supabase.rpc('mercurio_cambiar_estado_guia',{p_guia:row.guia,p_estado:state,p_motivo:reason,p_documento:draft.documento?Number(draft.documento):null,p_fecha:draft.fecha||null})
    if(result.error)setError(errorText(result.error));else{await reload();setDrafts(current=>({...current,[row.guia]:{}}))}setBusy('')
  }
  const bulkGuides=useMemo(()=>parseGuides(bulkInput),[bulkInput])
  const bulkConfig=useMemo(()=>bulkActions.find(item=>item.value===bulkAction)||bulkActions[0],[bulkAction])
  const actionReasons=useMemo(()=>reasons.filter(item=>item.estado===bulkAction),[reasons,bulkAction])
  const fillEligibleGuides=()=>{
    const eligible=rows.filter(row=>bulkConfig.allowedFrom.includes(row.estado)).map(row=>row.guia)
    setBulkInput(eligible.join('\n'))
    setBulkResults(null)
    setError('')
  }
  async function runBulk(event){
    event.preventDefault()
    if(bulkGuides.length===0){setError('Ingresa o escanea al menos un número de guía.');return}
    if(bulkAction==='EN ZONA'&&(!bulkCourier||!bulkZoneValue.trim())){setError('Para cargar en bloque selecciona un mensajero activo y al menos una zona.');return}
    setBulkBusy(true);setError('');setBulkResults(null)
    if(!supabase){
      const updatedMap=new Map(rows.map(row=>[row.guia,{...row}]))
      const results=bulkGuides.map(guia=>{
        const current=updatedMap.get(guia)
        if(!current)return{guia,ok:false,estado_anterior:null,estado_nuevo:null,detalle:'No existe la guía',documento:bulkDoc?Number(bulkDoc):null}
        if(!bulkConfig.allowedFrom.includes(current.estado))return{guia,ok:false,estado_anterior:current.estado,estado_nuevo:current.estado,detalle:`Transición no permitida: ${current.estado} → ${bulkAction}`,documento:bulkDoc?Number(bulkDoc):null}
        const prev=current.estado
        current.estado=bulkAction
        current.devolucion=['VERIFICADO','ENTREGA EFECTIVA'].includes(bulkAction)?'N/A':(bulkReason.trim()||'SIN MOTIVO')
        return{guia,ok:true,estado_anterior:prev,estado_nuevo:bulkAction,detalle:'Actualizada',documento:bulkDoc?Number(bulkDoc):null}
      })
      const nextRows=Array.from(updatedMap.values())
      localStorage.setItem('mercurio-preview-principal',JSON.stringify(nextRows))
      setRows(nextRows);setBulkResults(results);setBulkBusy(false);return
    }
    const {data,error:rpcError}=await supabase.rpc('mercurio_distribucion_bloque',{
      p_guias:bulkGuides,
      p_accion:bulkAction,
      p_motivo:bulkReason.trim()||null,
      p_cod_mensa:bulkAction==='EN ZONA'?Number(bulkCourier):null,
      p_documento:bulkDoc?Number(bulkDoc):null,
      p_zona:bulkAction==='EN ZONA'?bulkZoneValue.trim():null,
      p_fecha:['ENTREGA','ENTREGA EFECTIVA','DEVOLUCION','RETENIDO','FALTANTE'].includes(bulkAction)?(bulkDate||null):null,
    })
    if(rpcError){setError(errorText(rpcError));setBulkBusy(false);return}
    setBulkResults(data||[])
    await reload()
    setBulkBusy(false)
  }
  const bulkStats=useMemo(()=>{
    if(!bulkResults)return null
    const okCount=bulkResults.filter(item=>item.ok).length
    const failCount=bulkResults.length-okCount
    const doc=bulkResults.find(item=>item.ok&&item.documento)?.documento||null
    return{okCount,failCount,doc}
  },[bulkResults])
  const options=row=>statusTransitions[row.estado]||[]
  const courierName=item=>item.nombre||[item.nombre1,item.nombre2,item.apellido1,item.apellido2].filter(Boolean).join(' ')
  const distVisible=useMemo(()=>rows.filter(r=>`${r.guia} ${r.destinatario||''} ${r.municipio||''} ${r.mensajero||''} ${r.estado||''}`.toLowerCase().includes(distTerm.toLowerCase())),[rows,distTerm])
  const distTotalPages=Math.max(1,Math.ceil(distVisible.length/distPageSize))
  const distSafePage=Math.min(distPage,distTotalPages)
  const distStart=(distSafePage-1)*distPageSize
  const distPaged=distVisible.slice(distStart,distStart+distPageSize)
  return <>
    <Header eyebrow="OPERACIÓN · DISTRIBUCIÓN" title="Distribución" help={{title:'Flujo de estados en Distribución',summary:'Controla la salida a reparto con mensajeros y el cierre de cada encomienda.',steps:['1. VERIFICADO: confirma el paquete físico en bodega.', '2. EN ZONA (Cargar a mensajero): asigna el mensajero y una o varias zonas; se crea la planilla automáticamente.', '3. ENTREGA / DEVOLUCION: cierre del recorrido (también lo reporta el mensajero en Mis entregas).', '4. LIBERADO: recibe de vuelta un paquete en bodega para reasignarlo a otro mensajero.']}} intro="Verifica estados y registra cargues, descargues, retenciones y devoluciones individuales o en bloque." action={<button className="outline-button" onClick={()=>reload(false)}>Actualizar <ArrowDown size={13}/></button>}/>
    <div className="dist-tabs" role="tablist" aria-label="Modos de distribución">
      <button type="button" role="tab" aria-selected={mode==='individual'} className={`dist-tab ${mode==='individual'?'active':''}`} onClick={()=>{setMode('individual');setError('')}}><MapPinned size={14}/>Cola individual</button>
      <button type="button" role="tab" aria-selected={mode==='bloque'} className={`dist-tab ${mode==='bloque'?'active':''}`} onClick={()=>{setMode('bloque');setError('')}}><Layers size={14}/>Operación en bloque</button>
    </div>
    {error&&<div className="ops-error ops-page-error"><CircleAlert size={15}/>{error}</div>}
    {mode==='bloque'?<section className="panel ops-list-panel">
      <form className="bulk-panel" onSubmit={runBulk}>
        <div className="bulk-grid">
          <label>Acción en bloque
            <select aria-label="Acción en bloque" value={bulkAction} onChange={e=>{setBulkAction(e.target.value);setBulkResults(null);setError('')}}>
              {bulkActions.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          {bulkAction==='EN ZONA'&&<>
            <label>Mensajero activo *
              <select aria-label="Mensajero para bloque" value={bulkCourier} onChange={e=>handleSelectBulkCourier(e.target.value)} required>
                <option value="">Seleccionar mensajero</option>
                {couriers.map(item=><option key={item.cod_mensa} value={item.cod_mensa}>{courierName(item)} ({item.cod_mensa}){item.ciudad?` · ${item.ciudad}`:''}</option>)}
              </select>
            </label>
            <label>Documento de cargue (opcional)
              <input aria-label="Documento de cargue en bloque" type="number" min="1" placeholder="Automático si se deja vacío" value={bulkDoc} onChange={e=>setBulkDoc(e.target.value)}/>
            </label>
          </>}
          {['ENTREGA','ENTREGA EFECTIVA','DEVOLUCION','RETENIDO','FALTANTE'].includes(bulkAction)&&<>
            <label>Fecha de operación
              <input aria-label="Fecha de operación en bloque" type="date" value={bulkDate} onChange={e=>setBulkDate(e.target.value)}/>
            </label>
            <label>Documento de descargue (opcional)
              <input aria-label="Documento de descargue en bloque" type="number" min="1" placeholder="Automático si aplica" value={bulkDoc} onChange={e=>setBulkDoc(e.target.value)}/>
            </label>
          </>}
          {['DEVOLUCION','LIBERADO','RETENIDO','FALTANTE'].includes(bulkAction)&&<label>Motivo
            <input aria-label="Motivo en bloque" list="bulk-reasons-list" maxLength="70" placeholder="SIN MOTIVO" value={bulkReason} onChange={e=>setBulkReason(e.target.value)}/>
            <datalist id="bulk-reasons-list">{actionReasons.map((item,idx)=><option key={`${item.motivo}-${idx}`} value={item.motivo}/>)}</datalist>
          </label>}
        </div>
        {bulkAction==='EN ZONA'&&<div className="zone-picker-box">
          <div className="zone-picker-head">
            <span>Zona(s) de cargue * {bulkZones.length>0&&`(${bulkZones.length} seleccionada${bulkZones.length===1?'':'s'})`}</span>
            <span className="zone-picker-city">
              {selectedBulkCourier?.ciudad?`Zonas de ${selectedBulkCourier.ciudad}`:'Selecciona un mensajero para cargar sus zonas'}
              {catalogZones.length>0&&selectedBulkCourier?.ciudad&&<> · <button type="button" className="row-action" style={{padding:'0 4px',fontSize:11}} onClick={()=>setShowAllCityZones(v=>!v)}>{showAllCityZones?'Solo su ciudad':'Ver todas las ciudades'}</button></>}
            </span>
          </div>
          {bulkZones.length>0&&<div className="zone-picker-selected">
            {bulkZones.map(z=><span key={z} className="zone-tag">{z}<button type="button" aria-label={`Quitar zona ${z}`} onClick={()=>toggleBulkZone(z)}><X size={12}/></button></span>)}
          </div>}
          {zonesForCourier.length>0&&<div className="zone-picker-options">
            {zonesForCourier.map(opt=>{
              const active=bulkZones.some(z=>normalizeText(z)===normalizeText(opt.code))
              return <button key={opt.code} type="button" className={`zone-chip ${active?'active':''}`} onClick={()=>toggleBulkZone(opt.code)}>
                {active&&<Check size={11}/>}{opt.label}
              </button>
            })}
          </div>}
          <div className="zone-picker-add">
            <input aria-label="Agregar zona de cargue" maxLength="40" placeholder="Agregar otra zona (ej. NORTE, SUR)…" value={customZone} onChange={e=>setCustomZone(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();addCustomBulkZone()}}}/>
            <button type="button" onClick={addCustomBulkZone}><Plus size={12}/>Agregar</button>
          </div>
          <span className="zone-picker-hint">Puedes marcar varias zonas a la vez. Para que aparezcan aquí automáticamente, registra las zonas de cada ciudad en <strong>Zonificación → Zonas y límites</strong>.</span>
        </div>}
        <div className="bulk-textarea-wrap">
          <span>Guías a procesar (una por línea, separadas por coma o escaneadas con pistoleo)</span>
          <textarea aria-label="Lista de guías en bloque" placeholder={"Ej:\n10002451\n10002452\n10002453"} value={bulkInput} onChange={e=>setBulkInput(e.target.value)}/>
        </div>
        <div className="bulk-actions">
          <div className="bulk-actions-left">
            <span><strong>{bulkGuides.length}</strong> guía(s) única(s) · Desde: {bulkConfig.allowedFrom.join(', ')}</span>
            <button type="button" className="outline-button" onClick={fillEligibleGuides}>Cargar elegibles de la cola</button>
            {bulkInput&&<button type="button" className="outline-button" onClick={()=>{setBulkInput('');setBulkResults(null)}}>Limpiar</button>}
          </div>
          <button className="primary-button" disabled={bulkBusy||bulkGuides.length===0}>
            {bulkBusy?<LoaderCircle size={15} className="spin"/>:<Check size={15}/>}
            {bulkBusy?'Procesando bloque…':`Ejecutar (${bulkGuides.length})`}
          </button>
        </div>
        {bulkStats&&<div className="bulk-summary">
          <span className="bulk-pill ok">{bulkStats.okCount} actualizada(s)</span>
          {bulkStats.failCount>0&&<span className="bulk-pill fail">{bulkStats.failCount} rechazada(s)</span>}
          {bulkStats.doc&&<span className="bulk-pill doc">Documento #{bulkStats.doc}</span>}
          {bulkStats.failCount>0&&<button type="button" className="outline-button" onClick={()=>setBulkInput(bulkResults.filter(item=>!item.ok).map(item=>item.guia).join('\n'))}>Dejar solo rechazadas</button>}
        </div>}
      </form>
      {bulkResults&&<div className="table-wrap"><table className="ops-table"><thead><tr>{['GUÍA','RESULTADO','ESTADO ANTERIOR','ESTADO NUEVO','DETALLE'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{bulkResults.map(item=><tr key={item.guia}><td><strong className="guide-number">{item.guia}</strong></td><td><span className={`bulk-pill ${item.ok?'ok':'fail'}`}>{item.ok?'OK':'Rechazada'}</span></td><td>{item.estado_anterior||'—'}</td><td>{item.estado_nuevo||'—'}</td><td>{item.detalle}</td></tr>)}</tbody></table></div>}
      <div className="ops-list-footer"><span>{supabase?'Supabase · RPC mercurio_distribucion_bloque (principal / gestion / acciones)':'Vista previa · datos locales'}</span><span>Máx. 500 guías por lote</span></div>
    </section>:<section className="panel ops-list-panel"><div className="ops-list-toolbar"><div className="ops-count"><span className="ops-icon"><MapPinned size={17}/></span><span><strong>{distVisible.length}</strong> guías</span></div><label className="ops-search"><Search size={15}/><input placeholder="Buscar guía, destinatario, mensajero o estado…" value={distTerm} onChange={e=>{setDistTerm(e.target.value);setDistPage(1)}}/></label></div>{loading?<div className="ops-state"><LoaderCircle size={18} className="spin"/>Cargando cola de distribución…</div>:distVisible.length===0?<div className="ops-empty"><div className="ops-empty-icon"><Truck size={22}/></div><strong>{distTerm?'Sin coincidencias':'La cola está vacía'}</strong><span>{distTerm?'Prueba con otro término.':'Ingresa una guía para comenzar.'}</span></div>:<div className="table-wrap"><table className="ops-table"><thead><tr>{['GUÍA','DESTINATARIO','MUNICIPIO','ESTADO','PRÓXIMO ESTADO','DATOS DE OPERACIÓN',''].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{distPaged.map(row=>{const draft=drafts[row.guia]||{};const rowCourier=couriers.find(item=>String(item.cod_mensa)===String(draft.cod_mensa));const rowCityNorm=normalizeText(rowCourier?.ciudad||row.municipio);const rowZoneSuggestions=Array.from(new Set([rowCourier?.zona1,rowCourier?.zona2,rowCourier?.zona3,...catalogZones.filter(z=>!rowCityNorm||normalizeText(z.municipio).includes(rowCityNorm)||rowCityNorm.includes(normalizeText(z.municipio))).map(z=>z.zona)].map(s=>String(s||'').trim()).filter(Boolean)));return <tr key={row.guia}><td><strong className="guide-number">{row.guia}</strong></td><td><div>{row.destinatario}<small className="muted">{row.direccion}</small></div></td><td>{row.municipio}</td><td>{row.estado}<small className="muted">{row.mensajero||''}</small></td><td>{options(row).length?<select className="status-select" aria-label={`Estado siguiente de ${row.guia}`} value={draft.estado||''} onChange={e=>setDraft(row.guia,'estado',e.target.value)}><option value="">Seleccionar</option>{options(row).map(value=><option key={value}>{value}</option>)}</select>:<span className="muted">{row.estado==='RETORNO FISICO'?'Cerrada (Retorno físico)':'Sin transición'}</span>}</td><td>{draft.estado==='EN ZONA'&&<div className="cargo-fields"><select aria-label={`Mensajero de ${row.guia}`} value={draft.cod_mensa||''} onChange={e=>{const val=e.target.value;const found=couriers.find(c=>String(c.cod_mensa)===String(val));setDrafts(current=>({...current,[row.guia]:{...current[row.guia],cod_mensa:val,zona:current[row.guia]?.zona||found?.zona1||''}}))}}><option value="">Mensajero</option>{couriers.map(item=><option key={item.cod_mensa} value={item.cod_mensa}>{courierName(item)}</option>)}</select><input aria-label={`Documento de cargue de ${row.guia}`} type="number" min="1" placeholder="Documento cargue" value={draft.documento||''} onChange={e=>setDraft(row.guia,'documento',e.target.value)}/><input aria-label={`Zona de cargue de ${row.guia}`} list={`zones-${row.guia}`} placeholder="Zona(s) ej. centro, norte" maxLength="120" value={draft.zona||''} onChange={e=>setDraft(row.guia,'zona',e.target.value)}/><datalist id={`zones-${row.guia}`}>{rowZoneSuggestions.map(z=><option key={z} value={z}/>)}</datalist></div>}{['RETENIDO','FALTANTE'].includes(draft.estado)&&<div className="cargo-fields"><input aria-label={`Documento descargue de ${row.guia}`} type="number" min="1" placeholder="Documento descargue" value={draft.documento||''} onChange={e=>setDraft(row.guia,'documento',e.target.value)}/><input aria-label={`Fecha para ${row.guia}`} type="date" value={draft.fecha||''} onChange={e=>setDraft(row.guia,'fecha',e.target.value)}/></div>}{['ENTREGA','DEVOLUCION'].includes(draft.estado)&&<div className="cargo-fields">{row.estado==='EN ZONA'&&<input aria-label={`Documento descargue de ${row.guia}`} type="number" min="1" placeholder="Documento descargue" value={draft.documento||''} onChange={e=>setDraft(row.guia,'documento',e.target.value)}/>}<input aria-label={`Fecha de operación de ${row.guia}`} type="date" value={draft.fecha||''} onChange={e=>setDraft(row.guia,'fecha',e.target.value)}/></div>}</td><td>{options(row).length>0&&<button type="button" className="row-icon-btn primary" title="Guardar cambio de estado" aria-label="Guardar estado" disabled={busy===row.guia||!draft.estado||(draft.estado==='EN ZONA'&&(!draft.cod_mensa||!draft.documento||!draft.zona))} onClick={()=>update(row)}>{busy===row.guia?<LoaderCircle size={14} className="spin"/>:<Save size={14}/>}</button>}</td></tr>})}</tbody></table></div>}<div className="ops-list-footer"><span>{supabase?'Supabase · legacy.principal / gestion':'Vista previa · datos locales'}{distVisible.length>0?` · Mostrando ${distStart+1}–${Math.min(distStart+distPageSize,distVisible.length)} de ${distVisible.length}`:''}</span><div style={{display:'flex',alignItems:'center',gap:8}}>{distVisible.length>distPageSize&&<><select aria-label="Guías por página" value={distPageSize} onChange={e=>{setDistPageSize(Number(e.target.value));setDistPage(1)}} style={{height:26,borderRadius:5,border:'1px solid #e2e5ef',fontSize:10,padding:'0 6px'}}>{[10,25,50].map(n=><option key={n} value={n}>{n} / pág.</option>)}</select><button type="button" className="row-action" disabled={distSafePage<=1} onClick={()=>setDistPage(p=>Math.max(1,p-1))}>Anterior</button><span style={{fontSize:10,color:'#475467',fontWeight:600}}>Pág. {distSafePage} / {distTotalPages}</span><button type="button" className="row-action" disabled={distSafePage>=distTotalPages} onClick={()=>setDistPage(p=>Math.min(distTotalPages,p+1))}>Siguiente</button></>}<button className="row-action" onClick={()=>reload(false)}>Actualizar <ArrowDown size={13}/></button></div></div></section>}
  </>
}
