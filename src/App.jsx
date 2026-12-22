import { useEffect, useMemo, useState } from 'react'
import {
  ArrowDownLeft, ArrowRight, ArrowUpRight, Bell, CircleAlert, ChevronDown, ChevronLeft,
  ChevronRight, CircleHelp, Clock3, Command, Download, Ellipsis, Filter,
  LogOut, Menu, Plus, Search, SlidersHorizontal, Sparkles,
} from 'lucide-react'
import { bars, canAccessModule, modules, shipments } from './data/modules.js'
import { supabase } from './lib/supabase.js'
import { lockOfflineVault, offlineVaultExists, unlockOfflineVault } from './lib/offlineVault.js'
import OfflineAccess from './components/OfflineAccess.jsx'
import { usePrincipalRealtime } from './lib/usePrincipalRealtime.js'
import AuthScreen from './components/AuthScreen.jsx'
import { AuditDirectory, InvoiceDirectory } from './components/OperationalModules.jsx'
import { LegacyDistributionBoard, LegacyGuideOperations } from './components/LegacyWorkflow.jsx'
import { LegacyWorkspace } from './components/LegacyWorkspace.jsx'
import { BulkBaseImport } from './components/BulkBaseImport.jsx'
import { HelpCenter } from './components/HelpCenter.jsx'
import { CourierPortal } from './components/CourierPortal.jsx'
import { AppFooter } from './components/AppFooter.jsx'
import './components/chart.css'

function Sidebar({ active, onChange, compact, setCompact, profileName, profileRole, initials, onHelp, onProfile, visibleModules }) {
  const groups = [...new Set(visibleModules.map((item) => item.group))]
  return <aside className={`sidebar ${compact ? 'sidebar-compact' : ''}`}>
    <div className="brand"><div className="brand-mark" onClick={() => compact && setCompact(false)} style={compact ? { cursor: 'pointer' } : undefined} title={compact ? 'Expandir menú' : undefined}><span></span><span></span><span></span></div><span className="brand-name">mercurio<span>.</span></span><button className="collapse" onClick={() => setCompact(!compact)} aria-label={compact ? 'Expandir menú' : 'Contraer menú'} title={compact ? 'Expandir menú' : 'Contraer menú'}>{compact ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}</button></div>
    <button className="workspace" onClick={() => onChange('inicio')} title="Ir al resumen"><div className="workspace-icon">M</div><div className="workspace-copy"><strong>Mercurio Logística</strong><small>Operación principal</small></div><ChevronDown size={15} /></button>
    <div className="nav-scroll">
      {groups.map((group) => <section className="nav-group" key={group}><div className="nav-heading">{group}</div>{visibleModules.filter((item) => item.group === group).map(({ id, label, icon: Icon, badge }) => <button key={id} className={`nav-item ${active === id ? 'active' : ''}`} onClick={() => onChange(id)} title={label}><Icon size={17} strokeWidth={1.8} /><span>{label}</span>{badge && <i>{badge}</i>}</button>)}</section>)}
    </div>
    <div className="sidebar-bottom"><button type="button" className={`nav-item ${active === 'ayuda' ? 'active' : ''}`} onClick={onHelp} title="Centro de ayuda (?)"><CircleHelp size={17} /><span>Centro de ayuda</span><span className="shortcut">?</span></button><button type="button" className="profile" onClick={onProfile} title="Mi cuenta y seguridad" style={{ width: '100%', background: 'transparent', border: 0, textAlign: 'left', cursor: 'pointer' }}><div className="avatar avatar-user">{initials}</div><div className="profile-copy"><strong>{profileName}</strong><small>{profileRole}</small></div><Ellipsis size={18} /></button></div>
  </aside>
}

function StatCard({ label, value, change, positive = true, icon: Icon, caption }) {
  return <article className="stat-card"><div className="stat-top"><span>{label}</span><span className="stat-icon"><Icon size={17} /></span></div><div className="stat-value">{value}</div><div className="stat-foot"><span className={`change ${positive ? 'up' : 'down'}`}>{positive ? <ArrowUpRight size={14} /> : <ArrowDownLeft size={14} />}{change}</span><span>{caption}</span></div></article>
}

function PerformanceChart({ data }) {
  const x = (index) => 48 + index * 89
  const y = (value) => 184 - value * 1.8
  const line = (key) => data.map((item, index) => `${index ? 'L' : 'M'}${x(index)},${y(item[key])}`).join(' ')
  const area = `${line('ingreso')} L${x(data.length - 1)},184 L${x(0)},184 Z`
  return <svg className="performance-chart" viewBox="0 0 650 220" preserveAspectRatio="none" role="img" aria-label="Ingresos y entregas por día">
    <defs><linearGradient id="ingresos" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#7967eb" stopOpacity=".18" /><stop offset="95%" stopColor="#7967eb" stopOpacity="0" /></linearGradient></defs>
    {[0,20,40,60,80].map((tick) => <g key={tick}><line x1="38" y1={184 - tick * 1.8} x2="640" y2={184 - tick * 1.8} stroke="#edf0f5" strokeDasharray="4 5" /><text x="0" y={188 - tick * 1.8} fill="#9aa2b1" fontSize="10">{tick}</text></g>)}
    <path d={area} fill="url(#ingresos)" /><path d={line('ingreso')} fill="none" stroke="#7967eb" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
    <path d={line('entrega')} fill="none" stroke="#b5b0ed" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    {data.map((item, index) => <g key={item.day}><circle cx={x(index)} cy={y(item.ingreso)} r="3" fill="#7967eb"><title>{item.day}: {item.ingreso} envíos ingresados</title></circle><circle cx={x(index)} cy={y(item.entrega)} r="3" fill="#b5b0ed"><title>{item.day}: {item.entrega} entregas</title></circle><text x={x(index)} y="211" textAnchor="middle" fill="#9aa2b1" fontSize="10">{item.day}</text></g>)}
  </svg>
}

function ShipmentTable({ rows, searchTerm, onSelect }) {
  const filtered = rows.filter((row) => `${row.id} ${row.recipient} ${row.destination} ${row.courier || ''} ${row.status}`.toLowerCase().includes(searchTerm.toLowerCase()))
  return <div className="table-wrap"><table><thead><tr><th><input type="checkbox" aria-label="Seleccionar todos" /></th><th>NÚMERO DE GUÍA</th><th>DESTINATARIO</th><th>DESTINO</th><th>MENSAJERO</th><th>ESTADO</th><th>FECHA</th><th></th></tr></thead><tbody>{filtered.map((row) => <tr key={row.id} onClick={() => onSelect(row)}><td><input type="checkbox" aria-label={`Seleccionar ${row.id}`} onClick={(event) => event.stopPropagation()} /></td><td><span className="guide-number">{row.id}</span></td><td><div className="recipient"><span className={`avatar avatar-${row.tone}`}>{row.initials}</span><span>{row.recipient}<small>{row.service}</small></span></div></td><td className="destination">{row.destination}</td><td>{row.courier ? <div><strong>{row.courier}</strong>{row.zone && <small className="muted" style={{ display: 'block' }}>{row.zone}</small>}</div> : <span className="muted">Sin asignar</span>}</td><td><span className={`status status-${row.status.replace(' ', '-').toLowerCase()}`}><i></i>{row.status}</span></td><td className="muted">{row.time}</td><td><button className="row-menu" aria-label="Más opciones"><Ellipsis size={18} /></button></td></tr>)}</tbody></table>{filtered.length === 0 && <div className="empty-search">No encontramos envíos con ese criterio.</div>}</div>
}

function ModulePage({ module }) {
  const Icon = module.icon
  return <section className="module-page"><div className="module-icon"><Icon size={23} /></div><span className="eyebrow">MÓDULO DE MERCURIO</span><h2>{module.label}</h2><p>Este módulo está preparado para su migración. Estamos organizando las funciones del sistema Java para trasladarlas aquí con sus reglas y flujos originales.</p><div className="module-progress"><div><span>Estado de migración</span><strong>En preparación</strong></div><div className="progress-track"><span /></div><small>El esquema existente permite identificar este módulo; falta validar sus pantallas y reglas operativas.</small></div></section>
}

export default function App() {
  const [session, setSession] = useState(null)
  const [authReady, setAuthReady] = useState(!supabase)
  const [recoveryMode, setRecoveryMode] = useState(
    () => typeof window !== 'undefined' && window.location.hash.includes('type=recovery')
  )
  const [hasOfflineVault, setHasOfflineVault] = useState(false)
  const [active, setActive] = useState('inicio')
  const [term, setTerm] = useState('')
  const [compact, setCompact] = useState(false)
  const [showSearch, setShowSearch] = useState(false)
  const [showProfile, setShowProfile] = useState(false)
  const [selected, setSelected] = useState(null)
  const [range, setRange] = useState('Esta semana')
  const [notice, setNotice] = useState(false)
  const [dashboard, setDashboard] = useState(null)
  const [dashboardError, setDashboardError] = useState('')
  const current = useMemo(() => modules.find((item) => item.id === active), [active])
  const profileName = session?.user?.user_metadata?.full_name || session?.user?.email?.split('@')[0] || 'Vista previa'
  const rawRole = session?.user?.app_metadata?.mercurio_role || ''
  const visibleModules = useMemo(() => modules.filter((m) => !session || canAccessModule(rawRole, m.id)), [session, rawRole])
  const defaultModule = rawRole === 'mensajero' ? 'mis_entregas' : 'inicio'
  useEffect(() => {
    if (session && active !== 'ayuda' && !canAccessModule(rawRole, active)) setActive(defaultModule)
  }, [session, rawRole, active, defaultModule])
  const profileRole = ({ admin: 'Administrador', supervisor: 'Supervisión', operador: 'Operador', operator: 'Operador', facturacion: 'Facturación', contabilidad: 'Contabilidad', accounting: 'Contabilidad', mensajero: 'Mensajero', courier: 'Mensajería', consulta: 'Consulta (solo lectura)', viewer: 'Consulta (solo lectura)' })[rawRole] || (session ? 'Usuario Mercurio' : 'Vista previa')
  const initials = profileName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') { setShowSearch(false); setShowProfile(false); setNotice(false) }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setShowSearch((v) => !v); setNotice(false) }
      if (e.key === '?' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) { setActive((cur) => cur === 'ayuda' ? 'inicio' : 'ayuda'); setSelected(null) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  async function handleSignOut() {
    setShowProfile(false)
    setShowSearch(false)
    setNotice(false)
    setSelected(null)
    setDashboard(null)
    setDashboardError('')
    setTerm('')
    setActive('inicio')
    lockOfflineVault()
    try {
      Object.keys(localStorage).filter((k) => k.startsWith('mercurio-preview-') || k.startsWith('sb-')).forEach((k) => localStorage.removeItem(k))
    } catch {}
    if (supabase) await supabase.auth.signOut({ scope: 'local' })
    setSession(null)
  }
  useEffect(() => {
    if (!supabase) return undefined
    offlineVaultExists().then(setHasOfflineVault).catch(() => setHasOfflineVault(false))
    supabase.auth.getSession().then(({ data }) => setSession(data.session)).catch(() => setSession(null)).finally(() => setAuthReady(true))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, currentSession) => {
      setSession(currentSession)
      if (event === 'PASSWORD_RECOVERY') {
        setRecoveryMode(true)
      }
      if (event === 'SIGNED_OUT') {
        setRecoveryMode(false)
        setShowProfile(false); setShowSearch(false); setNotice(false); setSelected(null); setDashboard(null); setActive('inicio')
      }
    })
    return () => subscription.unsubscribe()
  }, [])
  async function enterOffline(pin) {
    const offlineSession = await unlockOfflineVault(pin)
    setSession(offlineSession)
  }
  function reconnectOnline() {
    setSession(null)
    setActive('inicio')
  }
  async function loadDashboardData() {
    if (!supabase || !session || rawRole === 'mensajero') return
    setDashboardError('')
    const { data, error: rpcError } = await supabase.rpc('mercurio_dashboard_legado')
    if (rpcError || !data) {
      setDashboardError('No fue posible cargar el resumen desde Supabase. Revisa los permisos de tu cuenta.')
      return
    }
    const weekday = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
    const barsByDay = (data.bars || []).map((item) => {
      const dt = new Date(`${item.day}T12:00:00`)
      return { day: weekday[dt.getDay()] || String(item.day).slice(5), ingreso: Number(item.ingreso || 0), entrega: Number(item.entrega || 0) }
    })
    const recent = (data.shipments || []).map((row, index) => ({
      id: row.guia, recipient: row.destinatario || 'Sin destinatario', destination: [row.municipio, row.departamento].filter(Boolean).join(' · '),
      service: row.producto || 'Envío', status: row.estado || 'Sin estado',
      courier: row.mensajero && row.mensajero !== 'SIN MENSAJERO' ? row.mensajero : '',
      zone: row.zona_cargue || '',
      initials: (row.destinatario || 'MG').split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase(),
      tone: ['violet', 'blue', 'green', 'orange', 'pink'][index % 5], time: row.fechaingreso || '—',
    }))
    setDashboard({
      shipments: recent,
      counts: data.counts || { today: 0, delivered: 0, pending: 0, exceptions: 0 },
      bars: barsByDay,
      statusCounts: data.statusCounts || {},
    })
  }
  useEffect(() => {
    if (!supabase || !session || rawRole === 'mensajero') return undefined
    loadDashboardData().catch(() => setDashboardError('No fue posible cargar el resumen desde Supabase.'))
    return undefined
  }, [session, rawRole])
  usePrincipalRealtime(() => {
    loadDashboardData().catch(() => {})
  }, Boolean(supabase && session && !session.offline && rawRole !== 'mensajero' && active === 'inicio'))
  async function handleRecoveryComplete(cancelled = false) {
    if (typeof window !== 'undefined' && window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    }
    setRecoveryMode(false)
    if (cancelled) {
      await handleSignOut()
    }
  }
  if (!authReady) return <main className="auth-page"><div className="auth-loading">Cargando tu espacio…</div></main>
  if (supabase && (!session || recoveryMode)) {
    return (
      <AuthScreen
        hasOfflineVault={hasOfflineVault}
        onUnlockOffline={enterOffline}
        recoveryMode={recoveryMode}
        onRecoveryComplete={handleRecoveryComplete}
      />
    )
  }
  const dashboardShipments = dashboard?.shipments || (supabase ? [] : shipments)
  const visible = dashboardShipments.filter((row) => `${row.id} ${row.recipient} ${row.destination} ${row.status}`.toLowerCase().includes(term.toLowerCase()))
  const statusCounts = dashboard?.statusCounts
  const deliveryCount = statusCounts ? (statusCounts['ENTREGA EFECTIVA'] || 0) + (statusCounts['ENTREGA BAJO PUERTA'] || 0) : supabase ? 0 : 936
  const deliveryRouteCount = statusCounts ? (statusCounts['EN ZONA'] || 0) : supabase ? 0 : 248
  const distributionTotal = statusCounts ? Object.values(statusCounts).reduce((sum, value) => sum + value, 0) : supabase ? 0 : 1284
  const waitingCount = statusCounts ? Math.max(0, distributionTotal - deliveryCount - deliveryRouteCount) : 100
  const deliveryAngle = distributionTotal ? deliveryCount / distributionTotal * 360 : 0
  const routeAngle = distributionTotal ? deliveryRouteCount / distributionTotal * 360 : 0
  const distributionBackground = `conic-gradient(#7868e4 0deg ${deliveryAngle}deg,#70afe9 ${deliveryAngle}deg ${deliveryAngle + routeAngle}deg,#f2b16f ${deliveryAngle + routeAngle}deg 360deg)`
  const displayCounts = dashboard?.counts || (supabase ? { today: 0, delivered: 0, pending: 0, exceptions: 0 } : { today: 1284, delivered: 936, pending: 248, exceptions: 18 })
  const displayBars = dashboard?.bars || (supabase ? bars.map(({ day }) => ({ day, ingreso: 0, entrega: 0 })) : bars)
  const matchingModules = term.trim() ? visibleModules.filter((m) => `${m.label} ${m.group}`.toLowerCase().includes(term.trim().toLowerCase())).slice(0, 6) : visibleModules.slice(0, 6)
  const hasAlerts = displayCounts.exceptions > 0 || displayCounts.pending > 0
  return <div className="app-shell">
    <Sidebar active={active} onChange={(id) => { setActive(id); setSelected(null) }} compact={compact} setCompact={setCompact} profileName={profileName} profileRole={profileRole} initials={initials || 'MV'} onHelp={() => { setActive('ayuda'); setSelected(null) }} onProfile={() => { setShowProfile(true); setNotice(false) }} visibleModules={visibleModules} />
    <main className="main"><header className="topbar"><div className="breadcrumb"><button className="mobile-menu" aria-label="Alternar menú" onClick={() => setCompact(!compact)}><Menu size={19} /></button><span>Mercurio</span><ChevronRight size={14} /><strong>{active === 'ayuda' ? 'Centro de ayuda · Manual' : current?.label}</strong></div><div className="top-actions">{supabase && session && <OfflineAccess session={session} onOfflineUnlock={(offlineSession) => setSession(offlineSession)} onReconnect={reconnectOnline} onVaultAvailable={() => setHasOfflineVault(true)} />}{session && <button className="icon-button" aria-label="Cerrar sesión" title="Cerrar sesión" onClick={handleSignOut}><LogOut size={17} /></button>}<button className="icon-button" aria-label="Buscar" title="Buscador global (Ctrl+K)" onClick={() => { setShowSearch(!showSearch); setNotice(false) }}><Search size={18} /></button><button className="icon-button notification-button" aria-label="Notificaciones" title="Alertas operativas" onClick={() => { setNotice(!notice); setShowSearch(false) }}><Bell size={18} />{hasAlerts && <i></i>}</button><button type="button" className="top-avatar" aria-label="Mi cuenta" title="Mi cuenta y contraseña" onClick={() => { setShowProfile(true); setNotice(false) }} style={{ border: 0, cursor: 'pointer' }}>{initials || 'MV'}</button></div></header>
      {showSearch && <div className="global-search" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Search size={17} />
          <input autoFocus placeholder="Ir a un módulo (ej. Facturación, Informes) o buscar guía…" value={term} onChange={(event) => setTerm(event.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && matchingModules[0]) { setActive(matchingModules[0].id); setShowSearch(false); setTerm('') } }} />
          <kbd>ESC</kbd>
        </div>
        <div className="chip-group">
          {matchingModules.map((m) => <button key={m.id} type="button" className="chip" onClick={() => { setActive(m.id); setSelected(null); setShowSearch(false); setTerm('') }}>{m.label}</button>)}
          <button type="button" className="chip" onClick={() => { setActive('ayuda'); setShowSearch(false) }}>Manual / Ayuda</button>
          {term.trim() && <button type="button" className="chip active" onClick={() => { setActive('seguimiento'); setShowSearch(false) }}>Buscar "{term.trim()}" en Seguimiento</button>}
        </div>
      </div>}
      {notice && <div className="notice-popover" style={{ width: 290, gap: 8 }}>
        <strong>Alertas operativas</strong>
        {hasAlerts ? <>
          {displayCounts.exceptions > 0 && <button type="button" className="row-action" style={{ justifyContent: 'space-between', width: '100%', padding: '6px 8px', background: '#fff5f2', borderRadius: 6 }} onClick={() => { setActive('distribucion'); setNotice(false) }}><span><strong>{displayCounts.exceptions}</strong> novedad(es) activa(s)</span><ArrowRight size={13} /></button>}
          {displayCounts.pending > 0 && <button type="button" className="row-action" style={{ justifyContent: 'space-between', width: '100%', padding: '6px 8px', background: '#f5f4ff', borderRadius: 6 }} onClick={() => { setActive('informes'); setNotice(false) }}><span><strong>{displayCounts.pending}</strong> guía(s) pendiente(s)</span><ArrowRight size={13} /></button>}
        </> : <span>Todo está al día · Sin novedades ni pendientes abiertos.</span>}
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#667085', borderTop: '1px solid #f0f1f5', paddingTop: 6 }}>
          <span>Entregas hoy: <strong>{displayCounts.delivered}</strong></span>
          <button type="button" className="row-action" style={{ padding: 0 }} onClick={() => { setActive('entregas'); setNotice(false) }}>Ver entregas</button>
        </div>
      </div>}
      <div className="page-content">
        {supabase && <div className="preview-ribbon"><span>●</span> Entorno conectado · Rol: <strong>{profileRole}</strong> · Los permisos de escritura se aplican en Supabase</div>}
        {!supabase && <div className="preview-ribbon"><span>●</span> Vista previa · Los registros nuevos se guardan solo en este navegador</div>}
        {active === 'inicio' && !selected ? <>
          <div className="welcome-row"><div><div className="eyebrow">RESUMEN DE OPERACIÓN <span className="live-dot"></span> {supabase ? 'ACTUALIZADO' : 'DATOS DE EJEMPLO'}</div><h1>Buenos días, {profileName.split(/\s+/)[0]} <span>✳</span></h1><p className="subtitle">Aquí tienes el resumen de tu operación logística.</p></div><button className="primary-button" onClick={() => setActive('ingreso')}><Plus size={17} />Crear envío</button></div>
          {dashboardError && <div className="ops-error ops-page-error"><CircleAlert size={15} />{dashboardError}</div>}
          <section className="stats-grid"><StatCard label="Envíos del día" value={displayCounts.today.toLocaleString('es-CO')} change={supabase ? 'Hoy' : '12,8%'} icon={ArrowDownLeft} caption={supabase ? 'registros' : 'vs. día anterior'} /><StatCard label="Entregas completadas" value={displayCounts.delivered.toLocaleString('es-CO')} change={supabase ? 'Hoy' : '8,2%'} icon={PackageCheckIcon} caption={supabase ? 'actualizadas hoy' : 'vs. día anterior'} /><StatCard label="Pendientes por entregar" value={displayCounts.pending.toLocaleString('es-CO')} change={supabase ? 'Activos' : '4,6%'} positive={!supabase} icon={Clock3} caption={supabase ? 'guías abiertas' : 'vs. día anterior'} /><StatCard label="Novedades reportadas" value={displayCounts.exceptions.toLocaleString('es-CO')} change={supabase ? 'Activas' : '2,1%'} icon={ActivityIcon} caption={supabase ? 'guías con novedad' : 'vs. día anterior'} /></section>
          <section className="content-grid"><article className="panel performance-panel"><div className="panel-heading"><div><h2>Rendimiento de la operación</h2><p>Movimientos registrados en los últimos 7 días</p></div><button className="select-button" onClick={() => setRange(range === 'Esta semana' ? 'Este mes' : 'Esta semana')}>{range}<ChevronDown size={14} /></button></div><div className="chart-legend"><span><i className="legend-dot violet"></i>Ingresos</span><span><i className="legend-dot pale"></i>Entregas</span><strong>{displayCounts.today.toLocaleString('es-CO')} <small>{supabase ? 'guías de hoy' : 'envíos de ejemplo'}</small></strong></div><div className="chart"><PerformanceChart data={displayBars} /></div></article>
            <article className="panel distribution-panel"><div className="panel-heading"><div><h2>Estado de distribución</h2><p>{supabase ? 'Estado actual de las guías' : 'Envíos de ejemplo'}</p></div><button className="more-button" aria-label="Más opciones"><Ellipsis size={19} /></button></div><div className="donut-wrap"><div className="donut" style={{ background: distributionBackground }}><div><strong>{distributionTotal.toLocaleString('es-CO')}</strong><small>guías clasificadas</small></div></div></div><div className="distribution-list"><div><span><i className="legend-dot violet"></i>Entregados</span><strong>{deliveryCount.toLocaleString('es-CO')} <small>{distributionTotal ? Math.round(deliveryCount / distributionTotal * 100) : 0}%</small></strong></div><div><span><i className="legend-dot blue"></i>En reparto</span><strong>{deliveryRouteCount.toLocaleString('es-CO')} <small>{distributionTotal ? Math.round(deliveryRouteCount / distributionTotal * 100) : 0}%</small></strong></div><div><span><i className="legend-dot orange"></i>Otros estados</span><strong>{waitingCount.toLocaleString('es-CO')} <small>{distributionTotal ? Math.round(waitingCount / distributionTotal * 100) : 0}%</small></strong></div></div><button className="text-link" onClick={() => setActive('distribucion')}>Ver distribución completa <ArrowRight size={15} /></button></article></section>
          <section className="panel shipments-panel"><div className="panel-heading table-heading"><div><h2>Últimos envíos</h2><p>Actividad reciente en todas las agencias</p></div><div className="table-actions"><label className="table-search"><Search size={15} /><input placeholder="Buscar envío..." value={term} onChange={(event) => setTerm(event.target.value)} /><kbd>⌘ K</kbd></label><button className="outline-button" onClick={() => setActive('informes')}><Download size={15} />Exportar</button><button className="filter-button" onClick={() => setTerm(term ? '' : 'Novedad')} aria-label="Filtrar"><SlidersHorizontal size={16} /></button></div></div><ShipmentTable rows={dashboardShipments} searchTerm={term} onSelect={setSelected} /><div className="table-footer"><span>Mostrando <strong>{visible.length}</strong> {supabase ? 'guías recientes' : 'de 1.284 envíos de ejemplo'}</span><div className="pagination"><button aria-label="Anterior"><ChevronLeft size={15} /></button><button className="page-active">1</button><button>2</button><button>3</button><span>…</span><button>26</button><button aria-label="Siguiente"><ChevronRight size={15} /></button></div></div></section>
        </> : selected ? <div className="detail-panel"><button className="back-link" onClick={() => setSelected(null)}><ChevronLeft size={16} />Volver a los envíos</button><div className="detail-card"><span className="eyebrow">DETALLE DEL ENVÍO</span><h1>{selected.id}</h1><span className={`status status-${selected.status.replace(' ', '-').toLowerCase()}`}><i></i>{selected.status}</span><dl><div><dt>Destinatario</dt><dd>{selected.recipient}</dd></div><div><dt>Destino</dt><dd>{selected.destination}</dd></div><div><dt>Mensajero asignado</dt><dd>{selected.courier ? `${selected.courier}${selected.zone ? ` · Zona ${selected.zone}` : ''}` : 'Sin asignar'}</dd></div><div><dt>Servicio</dt><dd>{selected.service}</dd></div><div><dt>Fecha de ingreso</dt><dd>{selected.time}</dd></div></dl></div></div> : active === 'mis_entregas' ? <CourierPortal /> : ['clientes','agencias','mensajeros','zonificacion','entregas','contabilidad','informes','usuarios','configuracion','ordenes','despachos','planillado','devoluciones','telemercadeo'].includes(active) ? <LegacyWorkspace key={active} type={active} /> : ['ingreso','guias','seguimiento'].includes(active) ? <LegacyGuideOperations key={active} type={active} /> : active === 'distribucion' ? <LegacyDistributionBoard /> : active === 'bases' ? <BulkBaseImport /> : active === 'ayuda' ? <HelpCenter onNavigate={(id) => { setActive(id); setSelected(null) }} /> : active === 'facturacion' ? <InvoiceDirectory /> : active === 'auditoria' ? <AuditDirectory /> : <><div className="welcome-row"><div><div className="eyebrow">OPERACIONES <span className="live-dot"></span> EN MIGRACIÓN</div><h1>{current?.label}</h1><p className="subtitle">Consulta el estado y la cobertura de este módulo.</p></div><button className="outline-button" onClick={() => setActive(defaultModule)}><ArrowRight size={15} />Ir al inicio</button></div><ModulePage module={current} /></>}
        <AppFooter />
      </div>
    </main>
    {showProfile && <AccountModal key={session?.user?.id || 'guest'} session={session} profileName={profileName} profileRole={profileRole} onClose={() => setShowProfile(false)} onHelp={() => { setShowProfile(false); setActive('ayuda') }} onSignOut={handleSignOut} />}
  </div>
}

function AccountModal({ session, profileName, profileRole, onClose, onHelp, onSignOut }) {
  const [fullName, setFullName] = useState(session?.user?.user_metadata?.full_name || profileName || '')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function saveProfile(e) {
    e.preventDefault()
    if (!supabase || !session) return
    setBusy(true); setError(''); setNotice('')
    if (password && password.length < 8) { setError('La nueva contraseña debe tener al menos 8 caracteres.'); setBusy(false); return }
    if (password && password !== confirm) { setError('Las contraseñas no coinciden.'); setBusy(false); return }
    const payload = { data: { full_name: fullName.trim() } }
    if (password) payload.password = password
    const { error: upErr } = await supabase.auth.updateUser(payload)
    if (upErr) { setError(upErr.message || 'No se pudo actualizar tu cuenta.'); setBusy(false); return }
    setPassword(''); setConfirm('')
    setNotice(password ? 'Perfil y contraseña actualizados correctamente.' : 'Nombre de perfil actualizado.')
    setBusy(false)
  }

  return <div className="ops-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
    <section className="ops-dialog smart-dialog" role="dialog" aria-modal="true" aria-labelledby="account-modal-title">
      <div className="dialog-heading">
        <div><span className="eyebrow">MI CUENTA · SEGURIDAD</span><h2 id="account-modal-title">{profileName}</h2></div>
        <button type="button" className="icon-button" aria-label="Cerrar" onClick={onClose}>✕</button>
      </div>
      <form onSubmit={saveProfile}>
        <div className="dialog-body">
          <div className="form-section">
            <div className="form-section-head">
              <span className="form-section-title"><i>1</i>Sesión activa</span>
              <span className="smart-pill">{profileRole}</span>
            </div>
            <div className="dialog-fields">
              <label className="field-wide">Correo electrónico<input value={session?.user?.email || 'Modo vista previa'} disabled readOnly /></label>
              <label className="field-wide">Nombre visible<input placeholder="Tu nombre completo" value={fullName} onChange={(e) => setFullName(e.target.value)} /></label>
            </div>
          </div>
          {session && <div className="form-section">
            <div className="form-section-head"><span className="form-section-title"><i>2</i>Cambiar contraseña (opcional)</span></div>
            <div className="dialog-fields">
              <label>Nueva contraseña<input type="password" minLength={8} placeholder="Mínimo 8 caracteres" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
              <label>Confirmar contraseña<input type="password" minLength={8} placeholder="Repite la contraseña" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></label>
            </div>
          </div>}
          {notice && <div className="ops-success">{notice}</div>}
          {error && <div className="ops-error"><CircleAlert size={15} />{error}</div>}
        </div>
        <div className="dialog-actions">
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="outline-button" onClick={onHelp}>Manual</button>
            {session && <button type="button" className="outline-button" onClick={onSignOut}><LogOut size={14} />Cerrar sesión</button>}
          </div>
          <div className="dialog-actions-right">
            <button type="button" className="outline-button" onClick={onClose}>Cerrar</button>
            {session && <button className="primary-button" disabled={busy}>{busy ? 'Guardando…' : 'Guardar cambios'}</button>}
          </div>
        </div>
      </form>
    </section>
  </div>
}

function PackageCheckIcon(props) { return <span {...props} className="emoji-icon">✓</span> }
function ActivityIcon(props) { return <span {...props} className="emoji-icon">↗</span> }
