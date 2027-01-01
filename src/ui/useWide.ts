import { useSyncExternalStore } from 'react'

const q = matchMedia('(min-width: 820px)') // lo stesso confine dei fogli di stile
export const useWide = () => useSyncExternalStore((f) => { q.addEventListener('change', f); return () => q.removeEventListener('change', f) }, () => q.matches)
