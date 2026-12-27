import { useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { KeepAwake } from '@capacitor-community/keep-awake'
import { useStored } from './useWeather'

const platform = Capacitor.getPlatform()
const native = platform === 'android' || platform === 'ios'
const mobile =
  native ||
  (location.protocol !== 'orbit:' &&
    (matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod/.test(navigator.userAgent)))
const supported = native || !!navigator.wakeLock?.request

export function useKeepAwake() {
  const [enabled, setEnabled] = useStored('keep-awake', false)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!mobile || !supported || !enabled) return
    let active = false,
      generation = 0
    let lock: WakeLockSentinel | undefined
    function fail() {
      if (!active || document.hidden) return
      setFailed(true)
      setEnabled(false)
    }
    function release() {
      if (!active) return
      active = false
      generation++
      if (native) void KeepAwake.allowSleep().catch(() => setFailed(true))
      if (lock) {
        lock.removeEventListener('release', fail)
        void lock.release().catch(() => setFailed(true))
        lock = undefined
      }
    }
    async function sync() {
      if (document.hidden) return release()
      if (active) return
      active = true
      const request = ++generation
      try {
        if (native) await KeepAwake.keepAwake()
        else {
          const next = await navigator.wakeLock.request('screen')
          // A pending browser request can finish after pagehide or a quick toggle.
          if (request !== generation) return await next.release()
          lock = next
          lock.addEventListener('release', fail)
        }
      } catch {
        if (request === generation) fail()
      }
    }
    void sync()
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('pagehide', release)
    window.addEventListener('pageshow', sync)
    return () => {
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('pagehide', release)
      window.removeEventListener('pageshow', sync)
      release()
    }
  }, [enabled, setEnabled])
  if (!mobile) return undefined
  return {
    enabled: enabled && supported,
    supported,
    failed,
    toggle: () => {
      setFailed(false)
      setEnabled(!enabled)
    },
  }
}
