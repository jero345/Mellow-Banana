import { useCallback, useEffect, useMemo, useState } from 'react'
import { useContent } from '../content/useContent'
import { LanguageContext } from './useLang'

/*
  Only an explicit choice is stored. (The old 'mb-lang' key was written on
  every visit, so it cannot tell a choice from the old default — it is ignored.)
*/
const STORAGE_KEY = 'mb-lang-choice'

// English is the default, at the client's request; the Es/En switch is remembered.
function initialLang() {
  if (typeof window === 'undefined') return 'en'
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'es' ? 'es' : 'en'
  } catch {
    return 'en'
  }
}

function remember(lang) {
  try {
    window.localStorage.setItem(STORAGE_KEY, lang)
  } catch {
    /* Blocked storage: the choice lasts this visit only. */
  }
}

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(initialLang)
  // UI copy comes from the CMS, merged over the bundled dictionary.
  const dictionary = useContent().translations

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const t = useCallback((key) => dictionary[lang][key] ?? dictionary.en[key] ?? key, [lang, dictionary])

  /** Resolve a { es, en } field from the data layer. */
  const f = useCallback(
    (field) => (field == null ? '' : field[lang] || field.en || field.es || ''),
    [lang],
  )

  const choose = useCallback((next) => {
    remember(next)
    setLang(next)
  }, [])

  const toggle = useCallback(() => choose(lang === 'es' ? 'en' : 'es'), [choose, lang])

  const value = useMemo(() => ({ lang, setLang: choose, toggle, t, f }), [lang, choose, toggle, t, f])

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}
