import { createClient } from '@supabase/supabase-js'
import { sha256 } from './util'

const URL = import.meta.env.VITE_SUPABASE_URL || 'https://osdhetytuawbqwqiraws.supabase.co'
const KEY = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_pRMkRCTGLF0j406AEkZAWQ_aEGPpUp0'
export const sb = createClient(URL, KEY, { auth: { persistSession: false } })
export const photoUrl = (path: string) => sb.storage.from('photos').getPublicUrl(path).data.publicUrl
export const keyFor = (code: string) => sha256('islanda2027|' + code.trim().toLowerCase())

/* `later`: il server non ha risposto sulla modifica in sé (rete, sovraccarico, funzione non trovata), quindi va riprovata.
   `denied`: codice non più valido. Altrimenti l'errore riguarda proprio quei dati. */
export type Answer = { data: any; error?: string; later?: boolean; denied?: boolean }
export async function rpc(fn: string, args: object): Promise<Answer> {
  if (!navigator.onLine) return { data: null, error: 'Senza rete', later: true }
  try {
    const { data, error, status } = await sb.rpc(fn, args).abortSignal(AbortSignal.timeout(20000)) // una tacca di segnale può restare appesa per sempre
    if (!error) return { data }
    return { data: null, error: error.message, denied: error.code === '28000', later: !status || status >= 500 || status === 408 || status === 429 || !error.code || /^PGRST/.test(error.code) }
  } catch (e) { return { data: null, error: String(e), later: true } }
}
