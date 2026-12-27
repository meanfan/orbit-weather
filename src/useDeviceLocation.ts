import { useCallback, useEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { earthFix, mapLocation, type EarthFix } from './location'
import type { Body, Place } from './planets'
import type { Message } from './messages'

async function readPosition() {
  const options = { timeout: 12000, maximumAge: 60000, enableHighAccuracy: false }
  if (Capacitor.isNativePlatform()) {
    const { Geolocation } = await import('@capacitor/geolocation')
    return Geolocation.getCurrentPosition(options)
  }
  return new Promise<GeolocationPosition>((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, options),
  )
}

function reason(error: unknown): Message {
  const code = (error as { code?: unknown } | null)?.code
  if (code === 1 || code === 'OS-PLUG-GLOC-0003' || code === 'OS-PLUG-GLOC-0008')
    return '请在系统或浏览器设置中允许访问位置。'
  if (code === 'OS-PLUG-GLOC-0007' || code === 'OS-PLUG-GLOC-0009') return '请先开启设备的定位服务。'
  if (code === 3 || code === 'OS-PLUG-GLOC-0010') return '定位超时，请重试或手动选点。'
  return '定位不可用，请检查权限，或手动选择位置。'
}

export function useDeviceLocation(body: Body, apply: (place: Place, fix: EarthFix) => void) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<Message>()
  const request = useRef(0)
  // A late response must never undo a manual selection or reopen a closed map.
  const cancel = useCallback(() => {
    request.current++
    setPending(false)
    setError(undefined)
  }, [])
  useEffect(
    () => () => {
      request.current++
    },
    [],
  )
  async function locate() {
    if (pending) return
    const id = ++request.current
    setPending(true)
    setError(undefined)
    try {
      const { coords } = await readPosition()
      if (id !== request.current) return
      const fix = earthFix(coords, Date.now())
      apply(mapLocation(body, fix), fix)
    } catch (e) {
      if (id === request.current) setError(reason(e))
    } finally {
      if (id === request.current) setPending(false)
    }
  }
  return { locate, cancel, pending, error }
}
