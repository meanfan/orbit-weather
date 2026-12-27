import { Capacitor } from '@capacitor/core'
import { useEffect, useState } from 'react'
import type { Modal } from './Popup'

type Panel = NonNullable<Modal>
// Native Back sends the same cancel event as Escape. Browsers also need a
// same-document history entry so the first Back doesn't leave the weather page.
const browser = !Capacitor.isNativePlatform()

export function usePopupNavigation() {
  const [panels, setPanels] = useState<Panel[]>([])
  const [depth, setDepth] = useState(0)
  const modal = panels[depth - 1] ?? null
  const parent = panels[depth - 2]

  useEffect(() => {
    if (!browser) return
    function navigate(e: PopStateEvent) {
      const next = e.state?.orbitPanel
      setDepth(Number.isInteger(next) && next > 0 && next <= panels.length ? next : 0)
    }
    window.addEventListener('popstate', navigate)
    return () => window.removeEventListener('popstate', navigate)
  }, [panels.length])

  function dismiss(count: number) {
    if (!count) return
    if (browser && history.state?.orbitPanel === depth) history.go(-count)
    else {
      setDepth(depth - count)
      setPanels(panels.slice(0, depth - count))
    }
  }

  function setModal(next: Modal) {
    if (!next) return dismiss(depth)
    if (parent?.type === next.type) return dismiss(1)
    if (modal?.type === next.type) return
    // A direct map's list shortcut switches panels at the same level.
    const replace = modal?.type === 'map' && next.type === 'planets'
    const trail = [...panels.slice(0, replace ? depth - 1 : depth), next]
    if (browser && !replace) {
      // Keep coordinates and the original GPS fix out of browser history.
      history.pushState({ orbitPanel: trail.length }, '')
    }
    setPanels(trail)
    setDepth(trail.length)
  }

  return { modal, setModal, back: () => dismiss(1), nested: depth > 1 }
}
