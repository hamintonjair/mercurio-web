import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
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

const SHOW_DEMO_CREDENTIALS = import.meta.env.VITE_SHOW_DEMO_CREDENTIALS === 'true'

const DEMO_ACCOUNTS = [
  { role: 'Administrador', email: 'admin@gmail.com', pass: '12345678', tag: 'Control total' },
  { role: 'Operador', email: 'operador@gmail.com', pass: '12345678', tag: 'Guías y rutas' },
  { role: 'Mensajero', email: 'mensajero@gmail.com', pass: '12345678', tag: 'Mis entregas' },
]

export default function AuthScreen({
  hasOfflineVault = false,
  onUnlockOffline,
  recoveryMode = false,
  onRecoveryComplete,
}) {
  const [view, setView] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [offlinePin, setOfflinePin] = useState('')
  const [showOffline, setShowOffline] = useState(false)
  const [legacyPinRequired, setLegacyPinRequired] = useState(false)

  useEffect(() => {
    if (recoveryMode) {
      setError('')
      setSuccess('')
    }
  }, [recoveryMode])

  async function signIn(event) {
    event.preventDefault()
    if (!email.trim() || !password) {
      setError('Ingresa tu correo electrónico y contraseña.')
      return
    }
    setBusy(true)
    setError('')
    setSuccess('')
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (authError) {
      setError('Credenciales incorrectas. Verifica tu correo y contraseña o consulta con tu administrador.')
    }
    setBusy(false)
  }

  async function requestPasswordReset(event) {
    event.preventDefault()
    const targetEmail = email.trim().toLowerCase()
    if (!targetEmail || !targetEmail.includes('@')) {
      setError('Ingresa un correo electrónico válido.')
      return
    }
    setBusy(true)
    setError('')
    setSuccess('')
    const redirectTo = typeof window !== 'undefined' ? window.location.origin : undefined
    let handledByCustomProvider = false

    try {
      const { data, error: fnErr } = await supabase.functions.invoke('mercurio-email', {
        body: { action: 'password_recovery', email: targetEmail, redirectTo },
      })
      if (!fnErr && data?.ok) {
        handledByCustomProvider = true
        setSuccess(
          `Si ${targetEmail} está registrado en Mercurio, recibirás un enlace para restablecer tu contraseña. Revisa también tu bandeja de spam.`
        )
      } else if (!fnErr && data && !data.fallback && data.error) {
        setError(data.error)
        setBusy(false)
        return
      }
    } catch {
      // Si la Edge Function no está disponible, hace fallback a Supabase Auth
    }

    if (!handledByCustomProvider) {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(targetEmail, {
        redirectTo,
      })
      if (resetError) {
        const msg = String(resetError.message || '').toLowerCase()
        if (msg.includes('rate limit') || msg.includes('too many') || msg.includes('seconds')) {
          setError('Has solicitado varios enlaces recientemente. Espera unos minutos e intenta de nuevo.')
        } else {
          setError('No fue posible enviar el correo de recuperación. Verifica tu conexión o contacta al administrador.')
        }
      } else {
        setSuccess(
          `Si ${targetEmail} está registrado en Mercurio, recibirás un enlace para restablecer tu contraseña. Revisa también tu bandeja de spam.`
        )
      }
    }
    setBusy(false)
  }

  async function updateRecoveredPassword(event) {
    event.preventDefault()
    if (!newPassword || newPassword.length < 8) {
      setError('La nueva contraseña debe tener al menos 8 caracteres.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Las contraseñas no coinciden.')
      return
    }
    setBusy(true)
    setError('')
    setSuccess('')
    const { error: updateError } = await supabase.auth.updateUser({ password: newPassword })
    if (updateError) {
      const msg = String(updateError.message || '').toLowerCase()
      if (msg.includes('same password') || msg.includes('different from the old')) {
        setError('La nueva contraseña debe ser diferente a la anterior.')
      } else {
        setError('No fue posible actualizar la contraseña. Es posible que el enlace haya expirado; solicita uno nuevo.')
      }
      setBusy(false)
      return
    }
    setBusy(false)
    setNewPassword('')
    setConfirmPassword('')
    if (onRecoveryComplete) onRecoveryComplete(false)
  }

  function openForgotView() {
    setError('')
    setSuccess('')
    setView('forgot')
  }

  function backToLogin() {
    setError('')
    setSuccess('')
    setView('login')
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

          {recoveryMode ? (
            <>
              <header className="auth-header">
                <h2>Restablecer contraseña</h2>
                <p>Define una nueva contraseña segura (mínimo 8 caracteres) para tu cuenta.</p>
              </header>

              <form className="auth-form" onSubmit={updateRecoveredPassword} noValidate>
                <div className="auth-field">
                  <label htmlFor="new-password">Nueva contraseña</label>
                  <div className="auth-input-wrap">
                    <KeyRound size={16} className="auth-input-icon" aria-hidden="true" />
                    <input
                      id="new-password"
                      type={showNewPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      minLength={8}
                      required
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                      placeholder="Mínimo 8 caracteres"
                    />
                    <button
                      type="button"
                      className="auth-toggle-pwd"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      aria-label={showNewPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      title={showNewPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    >
                      {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div className="auth-field">
                  <label htmlFor="confirm-password">Confirmar nueva contraseña</label>
                  <div className="auth-input-wrap">
                    <LockKeyhole size={16} className="auth-input-icon" aria-hidden="true" />
                    <input
                      id="confirm-password"
                      type={showNewPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      minLength={8}
                      required
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      placeholder="Repite tu nueva contraseña"
                    />
                  </div>
                </div>

                {error && (
                  <div className="auth-error" role="alert">
                    {error}
                  </div>
                )}

                <button type="submit" className="auth-submit-btn" disabled={busy}>
                  <span>{busy ? 'Guardando contraseña…' : 'Guardar y entrar a Mercurio'}</span>
                  <ArrowRight size={17} />
                </button>

                <button
                  type="button"
                  className="auth-back-btn"
                  disabled={busy}
                  onClick={() => onRecoveryComplete && onRecoveryComplete(true)}
                >
                  <ArrowLeft size={15} />
                  <span>Cancelar y volver al inicio de sesión</span>
                </button>
              </form>
            </>
          ) : view === 'forgot' ? (
            <>
              <header className="auth-header">
                <h2>Recuperar contraseña</h2>
                <p>Ingresa el correo de tu cuenta y te enviaremos un enlace para restablecer tu acceso.</p>
              </header>

              <form className="auth-form" onSubmit={requestPasswordReset} noValidate>
                <div className="auth-field">
                  <label htmlFor="reset-email">Correo electrónico</label>
                  <div className="auth-input-wrap">
                    <Mail size={16} className="auth-input-icon" aria-hidden="true" />
                    <input
                      id="reset-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="nombre@empresa.com"
                    />
                  </div>
                </div>

                {error && (
                  <div className="auth-error" role="alert">
                    {error}
                  </div>
                )}

                {success && (
                  <div className="auth-success" role="status">
                    {success}
                  </div>
                )}

                <button type="submit" className="auth-submit-btn" disabled={busy}>
                  <span>{busy ? 'Enviando enlace…' : 'Enviar enlace de recuperación'}</span>
                  <ArrowRight size={17} />
                </button>

                <button type="button" className="auth-back-btn" disabled={busy} onClick={backToLogin}>
                  <ArrowLeft size={15} />
                  <span>Volver a iniciar sesión</span>
                </button>
              </form>
            </>
          ) : (
            <>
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
                  <div className="auth-field-row">
                    <label htmlFor="password">Contraseña</label>
                    <button type="button" className="auth-link-btn" onClick={openForgotView}>
                      ¿Olvidaste tu contraseña?
                    </button>
                  </div>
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

              {SHOW_DEMO_CREDENTIALS && (
                <div className="auth-demo-box" aria-label="Credenciales de demostración">
                  <div className="auth-demo-head">
                    <span>Cuentas de demostración</span>
                    <small>Clic para rellenar</small>
                  </div>
                  <div className="auth-demo-grid">
                    {DEMO_ACCOUNTS.map((acc) => (
                      <button
                        key={acc.email}
                        type="button"
                        className="auth-demo-item"
                        onClick={() => {
                          setEmail(acc.email)
                          setPassword(acc.pass)
                          setError('')
                          setSuccess('')
                        }}
                      >
                        <div className="auth-demo-top">
                          <strong>{acc.role}</strong>
                          <span>{acc.tag}</span>
                        </div>
                        <code>{acc.email} · {acc.pass}</code>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          <footer className="auth-footer">
            <div className="auth-footer-badge">
              <CheckCircle2 size={15} />
              <span>Conexión cifrada con tu base operativa</span>
            </div>
            <p>
              El acceso a Mercurio es administrado por tu organización. Si necesitas un usuario nuevo o permisos adicionales, solicítalo al administrador.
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
