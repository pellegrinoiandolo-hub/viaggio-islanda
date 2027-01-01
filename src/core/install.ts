import { useSyncExternalStore } from 'react'

type Ask = Event & { prompt(): Promise<unknown>; userChoice: Promise<{ outcome: string }> }
/* L'invito a installare arriva quando vuole il browser (mai su iPhone): si tiene da parte per il tasto in Pronti. */
let ask: Ask | null = null, done = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
const subs = new Set<() => void>(), now = () => (done ? 'done' : ask ? 'ask' : 'by hand'), tell = () => subs.forEach((f) => f())
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e as Ask; tell() })
addEventListener('appinstalled', () => { done = true; tell() })
export const useInstall = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, now)
export async function install() { const a = ask; if (!a) return; await a.prompt(); ask = null; done ||= (await a.userChoice).outcome === 'accepted'; tell() }
