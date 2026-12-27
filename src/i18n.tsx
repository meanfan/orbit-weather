import { createContext, useContext, useEffect, useLayoutEffect, useState, type ReactNode } from 'react'
import { english, type Message, sourceNames } from './messages'
import { bodyLabel, placeLabel } from './placeNames'
import type { Body, Place } from './planets'
import { useStored } from './useWeather'

type Language = 'zh-CN' | 'en'
type Preference = Language | 'system'
const systemLanguage = (): Language => (/^zh(?:-|$)/i.test(navigator.language) ? 'zh-CN' : 'en')
function translator(language: Language) {
  const en = language === 'en'
  const t = (key: Message): string => (en ? english[key] : key)
  return {
    language,
    en,
    t,
    // Times, Sol numbers and unknown labels from older caches pass through unchanged.
    label: (value: string) => (Object.hasOwn(english, value) ? t(value as Message) : value),
    status: (source: keyof typeof sourceNames) => t(sourceNames[source]),
    planetName: (body: Body) => bodyLabel(body, en),
    placeName: (place: Place) => placeLabel(place, en),
  }
}
const translations = { en: translator('en'), 'zh-CN': translator('zh-CN') }
const Locale = createContext<
  | (ReturnType<typeof translator> & {
      preference: Preference
      setLanguage: (preference: Preference) => void
    })
  | null
>(null)
export function useLocale() {
  const locale = useContext(Locale)
  if (!locale) throw new Error('Missing language provider')
  return locale
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [saved, setLanguage] = useStored<Preference>('language', 'system')
  const preference = saved === 'zh-CN' || saved === 'en' ? saved : 'system'
  const [system, setSystem] = useState(systemLanguage)
  const current = translations[preference === 'system' ? system : preference]
  useEffect(() => {
    const update = () => setSystem(systemLanguage())
    window.addEventListener('languagechange', update)
    return () => window.removeEventListener('languagechange', update)
  }, [])
  useLayoutEffect(() => {
    document.documentElement.lang = current.language
    const description = document.querySelector<HTMLMetaElement>('meta[name=description]')
    if (description)
      description.content = current.t('在 3D 星球上选择经纬度，查看地球天气预报与太阳系星球气候模拟。')
    const manifest = document.querySelector<HTMLLinkElement>('link[rel=manifest]')
    if (manifest) manifest.href = current.en ? '/manifest-en.webmanifest' : '/manifest.webmanifest'
  }, [current])
  return <Locale.Provider value={{ ...current, preference, setLanguage }}>{children}</Locale.Provider>
}
