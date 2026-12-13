import { useState } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Truck,
} from 'lucide-react'
import { supabase } from '../lib/supabase.js'
import { AppFooter } from './AppFooter.jsx'
import './auth.css'

export default function AuthScreen({ hasOfflineVault = false, onUnlockOffline }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [offlinePin, setOfflinePin] = useState('')
  const [showOffline, setShowOffline] = useState(false)
  const [legacyPinRequired, setLegacyPinRequired] = useState(false)

  async function signIn(event) {
    event.preventDefault()
    if (!email.trim() || !password) {
      setError('Ingresa tu correo electrónico y contraseña.')
      return
    }
    setBusy(true)
    setError('')
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (authError) {
      setError('Credenciales incorrectas. Verifica tu correo y contraseña o consulta con tu administrador.')
    }
    setBusy(false)
  }

  async function unlockOffline(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onUnlockOffline(offlinePin)
    } catch (unlockError) {
      if (unlockError?.code === 'LEGACY_OFFLINE_PIN_REQUIRED') setLegacyPinRequired(true)
      setError(unlockError?.message || 'No fue posible abrir la copia offline.')
    } finally {
      setBusy(false)
    }
  }

  async function enterOfflineWithoutPin() {
    setBusy(true)
    setError('')
    try {
      await onUnlockOffline()
    } catch (unlockError) {
      if (unlockError?.code === 'LEGACY_OFFLINE_PIN_REQUIRED') {
        setLegacyPinRequired(true)
        setShowOffline(true)
      } else setError(unlockError?.message || 'No fue posible abrir la copia offline.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-hero" aria-label="Información de Mercurio">
        <div className="auth-hero-bg" aria-hidden="true">
          <svg className="auth-route-svg" viewBox="0 0 640 520" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="mercurio-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" stroke="rgba(148, 163, 184, 0.08)" strokeWidth="1" />
              </pattern>
              <linearGradient id="route-grad" x1="60" y1="390" x2="560" y2="110" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#6c5ce7" />
                <stop offset="55%" stopColor="#8b7cf6" />
                <stop offset="100%" stopColor="#34d399" />
              </linearGradient>
            </defs>
            <rect width="640" height="520" fill="url(#mercurio-grid)" />
            <path
              d="M 62 396 C 165 396, 178 272, 294 268 C 406 264, 412 134, 560 116"
              stroke="rgba(108, 92, 231, 0.25)"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              className="auth-route-line"
              d="M 62 396 C 165 396, 178 272, 294 268 C 406 264, 412 134, 560 116"
              stroke="url(#route-grad)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="8 8"
            />
            <circle cx="62" cy="396" r="6" fill="#6c5ce7" />
            <circle cx="62" cy="396" r="14" fill="rgba(108, 92, 231, 0.22)" />
            <circle cx="294" cy="268" r="6" fill="#8b7cf6" />
            <circle cx="294" cy="268" r="14" fill="rgba(139, 124, 246, 0.2)" />
            <circle cx="560" cy="116" r="6" fill="#34d399" />
            <circle cx="560" cy="116" r="15" fill="rgba(52, 211, 153, 0.22)" />
          </svg>
        </div>

        <div className="auth-hero-inner">
          <div className="auth-brand-dark">
            <div className="brand-mark">
              <span></span>
              <span></span>
              <span></span>
            </div>
            <span>
              mercurio<span>.</span>
            </span>
          </div>

          <div className="auth-hero-copy">
            <h1>Control total de cada guía, desde el ingreso hasta la entrega.</h1>
            <p>
              Centraliza despachos, zonificación, seguimiento de mensajeros, facturación y liquidación en un solo entorno conectado en tiempo real.
            </p>
          </div>

          <div className="auth-flow-preview" aria-label="Flujo operativo">
            <div className="auth-flow-step">
              <span className="auth-flow-dot is-indigo">
                <PackageCheck size={16} />
              </span>
              <div>
                <strong>Ingreso y zonificación</strong>
                <span>Registro unitario o carga masiva desde Excel</span>
              </div>
            </div>
            <div className="auth-flow-step">
              <span className="auth-flow-dot is-violet">
                <Truck size={16} />
              </span>
              <div>
                <strong>Distribución y portal mensajero</strong>
                <span>Asignación por zona con entregas y devoluciones en vivo</span>
              </div>
            </div>
            <div className="auth-flow-step">
              <span className="auth-flow-dot is-emerald">
                <MapPin size={16} />
              </span>
              <div>
                <strong>Despachos, facturación y nómina</strong>
                <span>Trazabilidad completa hasta el cierre contable</span>
              </div>
            </div>
          </div>

          <div className="auth-hero-footer">
            <span className="auth-status-pill">
              <span className="auth-status-dot" />
              Plataforma operativa en línea
            </span>
            <span className="auth-security-note">
              <ShieldCheck size={14} />
              Acceso protegido por roles
            </span>
          </div>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-panel-inner">
          <div className="auth-brand-mobile">
            <div className="brand-mark">
              <span></span>
              <span></span>
              <span></span>
            </div>
            <span>
              mercurio<span>.</span>
            </span>
          </div>

          <header className="auth-header">
            <h2>Iniciar sesión</h2>
            <p>Ingresa con tu cuenta de administrador, operador o mensajero.</p>
          </header>

          <form className="auth-form" onSubmit={signIn} noValidate>
            <div className="auth-field">
              <label htmlFor="email">Correo electrónico</label>
              <div className="auth-input-wrap">
                <Mail size={16} className="auth-input-icon" aria-hidden="true" />
                <input
                  id="email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="nombre@empresa.com"
                />
              </div>
            </div>

            <div className="auth-field">
              <label htmlFor="password">Contraseña</label>
              <div className="auth-input-wrap">
                <LockKeyhole size={16} className="auth-input-icon" aria-hidden="true" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Ingresa tu contraseña"
                />
                <button
                  type="button"
                  className="auth-toggle-pwd"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="auth-error" role="alert">
                {error}
              </div>
            )}

            <button type="submit" className="auth-submit-btn" disabled={busy}>
              <span>{busy ? 'Verificando acceso…' : 'Entrar a Mercurio'}</span>
              <ArrowRight size={17} />
            </button>
          </form>

          <footer className="auth-footer">
            <div className="auth-footer-badge">
              <CheckCircle2 size={15} />
              <span>Conexión cifrada con tu base operativa</span>
            </div>
            <p>
              El acceso a Mercurio es administrado por tu organización. Si olvidaste tu contraseña o necesitas un usuario nuevo, solicítalo al administrador.
            </p>
          </footer>
          {hasOfflineVault && onUnlockOffline && <div className="auth-offline-entry">
            {!showOffline ? <button type="button" className="outline-button" disabled={busy} onClick={enterOfflineWithoutPin}>{busy ? 'Abriendo copia…' : 'Entrar sin conexión'}<ArrowRight size={17} /></button> : <form onSubmit={unlockOffline}>
              <label htmlFor="offline-pin">PIN anterior, solo para convertir esta copia</label>
              <input id="offline-pin" type="password" inputMode="numeric" pattern="[0-9]{8,12}" minLength={8} maxLength={12} autoComplete="current-password" value={offlinePin} onChange={(event) => setOfflinePin(event.target.value.replace(/\D/g, ''))} placeholder="8 a 12 dígitos" required />
              <small>{legacyPinRequired ? 'Después de esta conversión, el acceso offline no volverá a pedir PIN.' : 'Conversión única de una copia offline antigua.'}</small>
              <button type="submit" className="auth-submit-btn" disabled={busy}>{busy ? 'Convirtiendo copia…' : 'Convertir y entrar'}<ArrowRight size={17} /></button>
            </form>}
          </div>}
        </div>
        <AppFooter variant="auth" />
      </section>
    </main>
  )
}
