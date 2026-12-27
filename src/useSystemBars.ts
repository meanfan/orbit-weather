import { Capacitor, SystemBars } from '@capacitor/core'
import { useEffect } from 'react'
import { useStored } from './useWeather'

const android = Capacitor.getPlatform() === 'android'

export function useSystemBars() {
  const [hidden, setHidden] = useStored('hide-bars', false)
  useEffect(() => {
    if (!android) return
    function apply() {
      if (document.hidden) return
      const update = hidden ? SystemBars.hide() : SystemBars.show()
      update.catch(() => setHidden(false))
    }
    apply()
    document.addEventListener('visibilitychange', apply)
    return () => document.removeEventListener('visibilitychange', apply)
  }, [hidden, setHidden])
  return android ? { hidden, setHidden } : undefined
}
