export type Theme = 'auto' | 'light' | 'dark'
const KEY = 'vg-theme', dark = matchMedia('(prefers-color-scheme: dark)')
export const theme = (): Theme => { try { return (localStorage.getItem(KEY) as Theme) || 'auto' } catch { return 'auto' } }
export function applyTheme(t: Theme = theme()) {
  try { t === 'auto' ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, t) } catch {}
  document.documentElement.dataset.theme = t === 'auto' ? (dark.matches ? 'dark' : 'light') : t
  document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content = getComputedStyle(document.documentElement).backgroundColor
}
dark.addEventListener('change', () => applyTheme())
