import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, CloudDownload, CloudUpload, Database, LoaderCircle, Wifi, WifiOff } from 'lucide-react'
import {
  isOfflineVaultUnlocked,
  lockOfflineVault,
  offlineVaultExists,
  offlineVaultNeedsLegacyPin,
  setupOfflineVault,
  unlockOfflineVault,
} from '../lib/offlineVault.js'
import { getOfflineOverview, resolveQueuedOperation, synchronizeMercurio } from '../lib/offlineSync.js'
import './offline.css'

export function useNetworkStatus() {
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const onOnline = () => setOnline(true)
    const onOffline = () => setOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])
  return online
}

export default function OfflineAccess({ session, onOfflineUnlock, onReconnect, onVaultAvailable }) {
  const online = useNetworkStatus()
  const [open, setOpen] = useState(false)
  const [available, setAvailable] = useState(false)
  const [unlocked, setUnlocked] = useState(isOfflineVaultUnlocked())
  const [legacyPin, setLegacyPin] = useState('')
  const [legacyPinRequired, setLegacyPinRequired] = useState(false)
  const [overview, setOverview] = useState({ pending: 0, blocked: 0, blockedOperations: [], snapshot: null })
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const syncRunning = useRef(false)
  const offlineSession = Boolean(session?.offline)

  const refresh = useCallback(async () => {
    const [hasVault, needsLegacyPin, state] = await Promise.all([offlineVaultExists(), offlineVaultNeedsLegacyPin(), getOfflineOverview()])
    setAvailable(hasVault)
    setLegacyPinRequired(needsLegacyPin)
    setUnlocked(isOfflineVaultUnlocked())
    setOverview(state)
  }, [])

  const sync = useCallback(async (currentSession = session, announce = true) => {
    if (syncRunning.current || !isOfflineVaultUnlocked() || !currentSession?.access_token || currentSession.offline || !navigator.onLine) return
    syncRunning.current = true
    setBusy(true)
    setError('')
    try {
      const result = await synchronizeMercurio(currentSession, setProgress)
      setMessage(result.blocked
        ? `Copia actualizada (${result.snapshot.rows.toLocaleString('es-CO')} filas), pero ${result.blocked} cambio(s) requieren revisión.`
        : result.queued
          ? `Copia actualizada (${result.snapshot.rows.toLocaleString('es-CO')} filas); quedan ${result.queued} cambio(s) en cola.`
          : `Sincronización al día: ${result.snapshot.rows.toLocaleString('es-CO')} filas disponibles offline.`)
      await refresh()
    } catch (syncError) {
      setError(syncError?.message || 'No fue posible sincronizar los datos de este dispositivo.')
    } finally {
      syncRunning.current = false
      setBusy(false)
      setProgress(null)
      if (!announce) setMessage('')
    }
  }, [refresh, session])

  useEffect(() => {
    let active = true
    async function restoreDeviceVault() {
      await refresh()
      if (!active || !session?.user?.id || session.offline || isOfflineVaultUnlocked()) return
      try {
        const localSession = await unlockOfflineVault()
        if (!active) return
        if (localSession.user.id !== session.user.id) {
          lockOfflineVault()
          setError('La copia offline pertenece a otra cuenta. Inicia sesión con la cuenta que la descargó.')
          return
        }
        setUnlocked(true)
      } catch (unlockError) {
        if (unlockError?.code !== 'LEGACY_OFFLINE_PIN_REQUIRED') setError(unlockError?.message || 'No fue posible abrir la copia local.')
      }
    }
    restoreDeviceVault().catch(() => {})
    return () => { active = false }
  }, [refresh, session?.user?.id, session?.offline])
  useEffect(() => {
    const onQueueChange = () => refresh().catch(() => {})
    window.addEventListener('mercurio-offline-queue', onQueueChange)
    return () => window.removeEventListener('mercurio-offline-queue', onQueueChange)
  }, [refresh])
  useEffect(() => {
    if (online && unlocked && !offlineSession) sync(session, false)
  }, [online, unlocked, offlineSession, session, sync])

  async function activate(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    setBusy(true)
    try {
      await setupOfflineVault(session.user)
      setAvailable(true)
      onVaultAvailable?.()
      setUnlocked(true)
      setMessage('Protección offline activada. Descargando los datos permitidos por tu cuenta…')
      await sync(session)
    } catch (setupError) {
      setError(setupError?.message || 'No fue posible activar el modo offline.')
      setBusy(false)
    }
  }

  async function migrateLegacy(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    setBusy(true)
    try {
      const localSession = await unlockOfflineVault(legacyPin)
      setLegacyPin('')
      if (!offlineSession && localSession.user.id !== session?.user?.id) {
        throw new Error('Este caché pertenece a otra cuenta. Inicia sesión con la cuenta que lo configuró.')
      }
      setUnlocked(true)
      if (offlineSession) onOfflineUnlock(localSession)
      else await sync(session)
      await refresh()
      setBusy(false)
    } catch (unlockError) {
      setError(unlockError?.message || 'No fue posible desbloquear los datos offline.')
      setBusy(false)
    }
  }

  async function resolveOperation(operation, resolution) {
    const prompt = resolution === 'retry'
      ? `Verifica en Mercurio/Supabase que “${operation.name}” no se haya aplicado. Reintentar puede duplicar el cambio. ¿Deseas ponerlo de nuevo en cola?`
      : `Confirma que verificaste que “${operation.name}” ya se aplicó en Mercurio/Supabase. Se eliminará el registro local de la cola.`
    if (!window.confirm(prompt)) return
    await resolveQueuedOperation(operation.id, resolution)
    await refresh()
    if (resolution === 'retry' && online && !offlineSession) await sync(session)
  }

  const progressLabel = progress?.phase === 'changes'
    ? `Subiendo cambio ${Math.min(progress.sent + 1, progress.total)} de ${progress.total}`
    : progress?.phase === 'files' ? `Descargando soportes ${progress.completed}/${progress.total}`
    : progress?.table ? `Descargando ${progress.table} · ${progress.completed}/${progress.total}` : ''

  return <div className="offline-access">
    <button type="button" className={`offline-indicator ${online ? 'is-online' : 'is-offline'}`} onClick={() => { setOpen((value) => !value); setError(''); setMessage('') }} aria-expanded={open} title="Estado de conexión y modo offline">
      {online && !offlineSession ? <Wifi size={14} /> : <WifiOff size={14} />}
      <span>{offlineSession ? 'Cuenta local' : online ? 'En línea' : 'Sin conexión'}</span>
      {(overview.pending > 0 || overview.blocked > 0) && <b>{overview.pending + overview.blocked}</b>}
    </button>
    {open && <section className="offline-panel" aria-label="Modo sin conexión">
      <header><div className="offline-panel-icon">{online ? <CloudUpload size={18} /> : <CloudDownload size={18} />}<span className={online ? 'online-dot' : 'offline-dot'} /></div><div><strong>{online ? 'Sincronización' : 'Modo sin conexión'}</strong><small>{offlineSession ? 'Acceso local de la cuenta autorizada' : online ? 'Datos guardados en este dispositivo' : 'Trabaja con la última copia sincronizada'}</small></div></header>

      {!available && !offlineSession && <form onSubmit={activate} className="offline-form">
        <p>Activa la copia local para consultar y registrar operaciones sin internet. Se guardará en este dispositivo y quedará asociada a tu cuenta.</p>
        <button className="primary-button" disabled={busy}><CloudDownload size={15} />{busy ? 'Activando…' : 'Activar y descargar datos'}</button>
      </form>}

      {available && !unlocked && legacyPinRequired && <form onSubmit={migrateLegacy} className="offline-form">
        <p>Esta copia se creó con el sistema anterior. Ingresa su PIN una sola vez para convertirla; después el acceso será directo, sin PIN.</p>
        <label>PIN anterior de la copia<input autoComplete="current-password" inputMode="numeric" pattern="[0-9]{8,12}" minLength={8} maxLength={12} type="password" value={legacyPin} onChange={(event) => setLegacyPin(event.target.value.replace(/\D/g, ''))} placeholder="Solo para esta conversión" required /></label>
        <button className="primary-button" disabled={busy}><CloudDownload size={15} />{busy ? 'Convirtiendo…' : 'Convertir copia offline'}</button>
      </form>}

      {available && !unlocked && !legacyPinRequired && !offlineSession && <p className="offline-error">La copia pertenece a otra cuenta. Inicia sesión con la cuenta que la descargó.</p>}

      {unlocked && <div className="offline-summary">
        <div><Database size={15} /><span>Última descarga</span><strong>{overview.snapshot?.completedAt ? new Date(overview.snapshot.completedAt).toLocaleString('es-CO') : 'Sin descargar'}</strong></div>
        <div><CloudUpload size={15} /><span>Cambios por subir</span><strong>{overview.pending}</strong></div>
        {overview.blocked > 0 && <div className="offline-warning"><AlertCircle size={15} /><span>Cambios detenidos para revisar</span><strong>{overview.blocked}</strong></div>}
        {overview.blockedOperations?.map((operation) => <details className="offline-operation" key={operation.id}><summary>{operation.name} · {operation.status}</summary><p>{operation.message || 'La operación requiere revisión manual antes de reintentar.'}</p><div className="offline-operation-actions"><button type="button" className="outline-button" onClick={() => resolveOperation(operation, 'retry')}>Reintentar tras verificar</button><button type="button" className="outline-button" onClick={() => resolveOperation(operation, 'applied')}>Marcar como aplicada</button></div></details>)}
        {overview.snapshot?.skipped > 0 && <div className="offline-warning"><AlertCircle size={15} /><span>Tablas sin acceso para este rol</span><strong>{overview.snapshot.skipped}</strong></div>}
        {overview.snapshot?.skippedTables?.length > 0 && <details className="offline-operation"><summary>Ver recursos no descargados</summary><p>{overview.snapshot.skippedTables.join(', ')}</p></details>}
        {busy && <div className="offline-progress"><LoaderCircle size={15} className="offline-spin" /><span>{progressLabel || 'Preparando sincronización…'}</span></div>}
        {!busy && online && !offlineSession && <button type="button" className="outline-button" onClick={() => sync(session)}><CloudUpload size={15} />Sincronizar ahora</button>}
        {!busy && offlineSession && online && <button type="button" className="outline-button" onClick={onReconnect}><Wifi size={15} />Iniciar sesión y subir cambios</button>}
        {!busy && !online && <p className="offline-muted">Los cambios quedarán guardados en este dispositivo hasta recuperar conexión.</p>}
      </div>}

      {message && <p className="offline-message"><CheckCircle2 size={15} />{message}</p>}
      {error && <p className="offline-error"><AlertCircle size={15} />{error}</p>}
      <footer>El acceso offline no pide PIN y usa la última cuenta Mercurio autorizada en este dispositivo. Los permisos se vuelven a validar al conectarte.</footer>
    </section>}
  </div>
}
