import { useEffect, useState } from 'react'
import {
  Check,
  CircleAlert,
  Eye,
  EyeOff,
  LoaderCircle,
  Mail,
  Save,
  Send,
  ShieldCheck,
} from 'lucide-react'
import { supabase } from '../lib/supabase.js'

export function EmailConfigPanel() {
  const [provider, setProvider] = useState('brevo')
  const [apiKey, setApiKey] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [hasApiKey, setHasApiKey] = useState(false)
  const [apiKeyMasked, setApiKeyMasked] = useState('')
  const [fromEmail, setFromEmail] = useState('')
  const [fromName, setFromName] = useState('Mercurio Operaciones')
  const [enabled, setEnabled] = useState(false)
  const [updatedInfo, setUpdatedInfo] = useState(null)

  const [testEmail, setTestEmail] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      if (!supabase) {
        setLoading(false)
        return
      }
      setLoading(true)
      setError('')
      const [{ data: cfg, error: rpcErr }, { data: sessionData }] = await Promise.all([
        supabase.rpc('mercurio_get_email_config'),
        supabase.auth.getSession(),
      ])
      if (!active) return
      if (rpcErr) {
        setError(rpcErr.message || 'No fue posible cargar la configuración de correo.')
      } else if (cfg) {
        setProvider(cfg.provider || 'brevo')
        setFromEmail(cfg.from_email || '')
        setFromName(cfg.from_name || 'Mercurio Operaciones')
        setEnabled(Boolean(cfg.enabled))
        setHasApiKey(Boolean(cfg.has_api_key))
        setApiKeyMasked(cfg.api_key_masked || '')
        setUpdatedInfo(cfg.updated_at ? { at: cfg.updated_at, by: cfg.updated_by } : null)
      }
      const currentEmail = sessionData?.session?.user?.email || ''
      setTestEmail((prev) => prev || currentEmail)
      setLoading(false)
    }
    load()
    return () => { active = false }
  }, [])

  async function saveConfig(event) {
    event.preventDefault()
    if (!supabase) return
    setSaving(true)
    setError('')
    setNotice('')
    const { data, error: saveErr } = await supabase.rpc('mercurio_save_email_config', {
      p_provider: provider,
      p_api_key: apiKey.trim() || null,
      p_from_email: fromEmail.trim(),
      p_from_name: fromName.trim() || 'Mercurio Operaciones',
      p_enabled: enabled,
    })
    if (saveErr) {
      setError(saveErr.message || 'No fue posible guardar la configuración de correo.')
    } else if (data) {
      setApiKey('')
      setHasApiKey(Boolean(data.has_api_key))
      setApiKeyMasked(data.api_key_masked || '')
      setEnabled(Boolean(data.enabled))
      setUpdatedInfo(data.updated_at ? { at: data.updated_at, by: data.updated_by } : null)
      setNotice(
        data.enabled
          ? `Configuración guardada y activa con ${String(data.provider || provider).toUpperCase()}.`
          : 'Configuración guardada (envío personalizado inactivo; se usará el correo por defecto de Supabase).'
      )
    }
    setSaving(false)
  }

  async function sendTestEmail(event) {
    event.preventDefault()
    if (!supabase) return
    const target = testEmail.trim().toLowerCase()
    if (!target || !target.includes('@')) {
      setError('Ingresa un correo destino válido para la prueba.')
      return
    }
    setTesting(true)
    setError('')
    setNotice('')
    const { data, error: fnErr } = await supabase.functions.invoke('mercurio-email', {
      body: { action: 'test_email', to: target },
    })
    if (fnErr) {
      let detail = fnErr.message || 'No fue posible ejecutar la prueba de correo.'
      try {
        if (fnErr.context && typeof fnErr.context.json === 'function') {
          const parsed = await fnErr.context.json()
          if (parsed?.error) detail = parsed.error
        }
      } catch {}
      setError(detail)
    } else if (data?.ok) {
      setNotice(data.message || `Correo de prueba enviado a ${target}.`)
    } else {
      setError(data?.error || 'No fue posible enviar el correo de prueba.')
    }
    setTesting(false)
  }

  if (loading) {
    return (
      <section className="panel ops-list-panel" style={{ padding: 24 }}>
        <div className="ops-state">
          <LoaderCircle size={18} className="spin" />
          Cargando configuración de correo…
        </div>
      </section>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <section className="panel ops-list-panel" style={{ padding: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Mail size={17} />
              Proveedor de correo transaccional (Brevo / Resend)
            </h3>
            <p className="muted" style={{ margin: '4px 0 0', fontSize: 12.5 }}>
              Se utiliza para enviar los enlaces de <strong>«¿Olvidaste tu contraseña?»</strong> y correos del sistema sin depender del límite de Supabase.
            </p>
          </div>
          <span className={`bulk-pill ${enabled && hasApiKey ? 'ok' : ''}`}>
            {enabled && hasApiKey ? `Activo · ${provider.toUpperCase()}` : 'Inactivo (usa Supabase Auth)'}
          </span>
        </div>

        {notice && <div className="ops-success" style={{ marginBottom: 14 }}><Check size={15} />{notice}</div>}
        {error && <div className="ops-error" style={{ marginBottom: 14 }}><CircleAlert size={15} />{error}</div>}

        <form onSubmit={saveConfig}>
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#344054', marginBottom: 8 }}>Proveedor</div>
            <div className="chip-group">
              <button
                type="button"
                className={`chip ${provider === 'brevo' ? 'active' : ''}`}
                onClick={() => setProvider('brevo')}
              >
                Brevo (API v3)
              </button>
              <button
                type="button"
                className={`chip ${provider === 'resend' ? 'active' : ''}`}
                onClick={() => setProvider('resend')}
              >
                Resend (API)
              </button>
            </div>
          </div>

          <div className="dialog-fields">
            <label className="field-wide">
              API Key de {provider === 'brevo' ? 'Brevo' : 'Resend'}
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input
                  type={showKey ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={
                    hasApiKey
                      ? `Guardada: ${apiKeyMasked} (déjalo vacío para mantenerla)`
                      : provider === 'brevo'
                        ? 'xkeysib-...'
                        : 're_...'
                  }
                  style={{ width: '100%', paddingRight: 38 }}
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  aria-label={showKey ? 'Ocultar API Key' : 'Mostrar API Key'}
                  style={{
                    position: 'absolute',
                    right: 6,
                    border: 0,
                    background: 'transparent',
                    color: '#667085',
                    cursor: 'pointer',
                    padding: 4,
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              <small className="muted" style={{ fontWeight: 400, marginTop: 2 }}>
                La clave se almacena protegida en servidor (nunca se expone completa en el navegador).
              </small>
            </label>

            <label>
              Correo remitente (verificado en {provider === 'brevo' ? 'Brevo' : 'Resend'}) <em>*</em>
              <input
                type="email"
                value={fromEmail}
                onChange={(e) => setFromEmail(e.target.value)}
                placeholder="notificaciones@tuempresa.com"
                required={enabled}
              />
            </label>

            <label>
              Nombre remitente
              <input
                type="text"
                value={fromName}
                onChange={(e) => setFromName(e.target.value)}
                placeholder="Mercurio Operaciones"
              />
            </label>

            <label className="field-wide" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, cursor: 'pointer', paddingTop: 6 }}>
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                style={{ width: 16, height: 16, accentColor: '#6c5ce7' }}
              />
              <span>Activar envío personalizado con {provider === 'brevo' ? 'Brevo' : 'Resend'}</span>
            </label>
          </div>

          <div className="dialog-actions" style={{ marginTop: 18 }}>
            <span className="muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <ShieldCheck size={14} />
              {updatedInfo
                ? `Última actualización por ${updatedInfo.by || 'admin'}`
                : 'Solo accesible para administradores'}
            </span>
            <button type="submit" className="primary-button" disabled={saving}>
              {saving ? <LoaderCircle size={15} className="spin" /> : <Save size={15} />}
              Guardar configuración
            </button>
          </div>
        </form>
      </section>

      <section className="panel ops-list-panel" style={{ padding: 22 }}>
        <h3 style={{ margin: '0 0 6px', fontSize: 15 }}>Enviar correo de prueba</h3>
        <p className="muted" style={{ margin: '0 0 14px', fontSize: 12.5 }}>
          Guarda primero tu API Key y correo remitente, y envía un mensaje de verificación para confirmar que las credenciales funcionan.
        </p>
        <form onSubmit={sendTestEmail} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label style={{ flex: '1 1 260px', display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, fontWeight: 600 }}>
            Correo destino de prueba
            <input
              type="email"
              required
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="tu-correo@ejemplo.com"
              style={{ height: 38, padding: '0 12px', borderRadius: 8, border: '1px solid #d0d5dd', fontSize: 13.5 }}
            />
          </label>
          <button type="submit" className="outline-button" disabled={testing || !hasApiKey} style={{ height: 38 }}>
            {testing ? <LoaderCircle size={15} className="spin" /> : <Send size={15} />}
            {testing ? 'Enviando…' : 'Enviar prueba'}
          </button>
        </form>
      </section>
    </div>
  )
}
