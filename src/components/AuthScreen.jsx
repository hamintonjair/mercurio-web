import { useState } from 'react'
import { ArrowRight, LockKeyhole } from 'lucide-react'
import { supabase } from '../lib/supabase.js'
import './auth.css'

export default function AuthScreen() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function signIn(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
    if (authError) setError('No pudimos iniciar sesión. Verifica tu correo y contraseña.')
    setBusy(false)
  }
  return <main className="auth-page"><div className="auth-card"><div className="auth-brand"><div className="brand-mark"><span></span><span></span><span></span></div><span>mercurio<span>.</span></span></div><div className="auth-icon"><LockKeyhole size={20} /></div><h1>Bienvenido de nuevo</h1><p>Ingresa a tu espacio de operaciones.</p><form onSubmit={signIn}><label htmlFor="email">Correo electrónico</label><input id="email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nombre@empresa.com" /><label htmlFor="password">Contraseña</label><input id="password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Tu contraseña" />{error && <div className="auth-error" role="alert">{error}</div>}<button className="primary-button auth-submit" disabled={busy}>{busy ? 'Ingresando…' : 'Iniciar sesión'}<ArrowRight size={16} /></button></form><small>El acceso a Mercurio es administrado por tu organización.</small></div></main>
}
