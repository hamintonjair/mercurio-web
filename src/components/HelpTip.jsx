import { useEffect, useRef, useState } from 'react'
import { HelpCircle, X } from 'lucide-react'
import './operations.css'

/**
 * Botón discreto `?` que al hacer clic muestra una guía contextual clara
 * sobre qué hace la acción o el módulo y qué pasos seguir.
 */
export function HelpTip({ title, summary, steps = [], align = 'left' }) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <span className="help-tip-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`help-tip-btn ${open ? 'open' : ''}`}
        aria-label={`Ayuda: ${title}`}
        title={`¿Cómo funciona ${title}?`}
        aria-expanded={open}
        onClick={(e) => { e.stopPropagation(); setOpen((v) => !v) }}
      >
        <HelpCircle size={14} />
      </button>
      {open && (
        <div className={`help-tip-popover ${align === 'right' ? 'align-right' : ''}`} role="dialog" aria-label={title}>
          <div className="help-tip-head">
            <strong>{title}</strong>
            <button type="button" className="help-tip-close" aria-label="Cerrar ayuda" onClick={() => setOpen(false)}>
              <X size={13} />
            </button>
          </div>
          {summary && <p className="help-tip-summary">{summary}</p>}
          {steps.length > 0 && (
            <ol className="help-tip-steps">
              {steps.map((step, i) => <li key={i}>{step}</li>)}
            </ol>
          )}
        </div>
      )}
    </span>
  )
}
