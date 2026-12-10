import { useEffect, useRef } from 'react'
import { supabase } from './supabase.js'

/**
 * Suscribe una vista a cambios en tiempo real sobre `legacy.principal`
 * (Supabase Realtime + refresco silencioso al enfocar la pestaña y respaldo periódico).
 */
export function usePrincipalRealtime(onUpdate, enabled = true, intervalMs = 10000) {
  const cbRef = useRef(onUpdate)
  cbRef.current = onUpdate

  useEffect(() => {
    if (!enabled || !supabase) return undefined
    const trigger = () => {
      if (typeof cbRef.current === 'function') cbRef.current()
    }
    const channelName = `principal-live-${Math.random().toString(36).slice(2, 9)}`
    const channel = supabase
      .channel(channelName)
      .on('postgres_changes', { event: '*', schema: 'legacy', table: 'principal' }, trigger)
      .subscribe()
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') trigger()
    }, intervalMs)
    const onFocus = () => {
      if (document.visibilityState === 'visible') trigger()
    }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onFocus)
    return () => {
      supabase.removeChannel(channel)
      clearInterval(timer)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
    }
  }, [enabled, intervalMs])
}
