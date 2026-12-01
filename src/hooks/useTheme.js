import { useEffect, useState } from 'react'

const STORAGE_KEY = 'pixelfit-theme'
const choices = ['light', 'dark', 'system']

function savedTheme() {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return choices.includes(value) ? value : 'system'
  } catch {
    return 'system'
  }
}

export function useTheme() {
  const [theme, setTheme] = useState(savedTheme)

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && media.matches)
      document.documentElement.classList.toggle('dark', dark)
      document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])

  function changeTheme(value) {
    if (!choices.includes(value)) return
    setTheme(value)
    try { localStorage.setItem(STORAGE_KEY, value) } catch { /* Storage may be unavailable. */ }
  }

  return { theme, changeTheme }
}
