import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { AlertTriangle, Check, HelpCircle, Trash2, X } from 'lucide-react'
import './operations.css'

const ConfirmContext = createContext(null)

export function ConfirmProvider({ children }) {
  const [dialog, setDialog] = useState(null)
  const resolverRef = useRef(null)

  const confirm = useCallback((options) => {
    const normalized = typeof options === 'string'
      ? { title: 'Confirmar acción', message: options, confirmText: 'Confirmar', tone: 'primary' }
      : {
          title: options.title || 'Confirmar acción',
          message: options.message || '',
          confirmText: options.confirmText || 'Confirmar',
          cancelText: options.cancelText || 'Cancelar',
          tone: options.tone || 'primary',
        }
    return new Promise((resolve) => {
      resolverRef.current = resolve
      setDialog(normalized)
    })
  }, [])

  const finish = useCallback((result) => {
    const resolve = resolverRef.current
    resolverRef.current = null
    setDialog(null)
    if (resolve) resolve(result)
  }, [])

  useEffect(() => {
    if (!dialog) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') finish(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dialog, finish])

  const isDanger = dialog?.tone === 'danger'

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {dialog && (
        <div className="ops-overlay confirm-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) finish(false) }}>
          <section className="ops-dialog confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="mercurio-confirm-title">
            <div className="confirm-head">
              <div className={`confirm-badge ${isDanger ? 'danger' : 'primary'}`}>
                {isDanger ? <AlertTriangle size={20} /> : <HelpCircle size={20} />}
              </div>
              <div className="confirm-copy">
                <h2 id="mercurio-confirm-title">{dialog.title}</h2>
                <p>{dialog.message}</p>
              </div>
              <button type="button" className="icon-button" aria-label="Cerrar" onClick={() => finish(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="confirm-actions">
              <button type="button" className="outline-button" onClick={() => finish(false)}>
                {dialog.cancelText || 'Cancelar'}
              </button>
              <button
                type="button"
                autoFocus
                className={`primary-button ${isDanger ? 'danger-button' : ''}`}
                onClick={() => finish(true)}
              >
                {isDanger ? <Trash2 size={14} /> : <Check size={14} />}
                {dialog.confirmText}
              </button>
            </div>
          </section>
        </div>
      )}
    </ConfirmContext.Provider>
  )
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext)
  if (!ctx) return async (opts) => window.confirm(typeof opts === 'string' ? opts : opts.message)
  return ctx
}
