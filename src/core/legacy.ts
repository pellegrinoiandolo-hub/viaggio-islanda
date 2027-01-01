import { kv, outbox } from './kv'
import type { Box } from './types'

const old = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
/* Chi usava il sito 1.x sullo stesso telefono entra senza codice e non perde le modifiche ancora da inviare. */
export async function takeover(seed: (box: Box, at: number) => Promise<unknown>) {
  const k = old('isl-k')
  if (k && !(await kv.get('k')) && await kv.set('k', k)) { await kv.set('me', old('isl-me')); await kv.set('join', old('isl-join')) }
  if (k && !(await kv.get('trips'))) try { // il piano già sul telefono, con le modifiche in attesa: la prima apertura può essere senza rete
    const box = JSON.parse(old('isl-state') || '{}')
    if ([box.items, box.votes, box.photos].every(Array.isArray)) await seed(box, Number(old('isl-sync')) || Date.now())
  } catch {}
  let q: [string, object][] = []
  try { q = JSON.parse(old('isl-out') || '[]') } catch {}
  while (q.length && await outbox.add(...q[0]!)) { // una alla volta: se l'app si chiude a metà, nessuna parte due volte
    q = q.slice(1)
    q.length ? localStorage.setItem('isl-out', JSON.stringify(q)) : localStorage.removeItem('isl-out')
  }
}
/* Codice e nome restano finché non si esce, nel caso si debba tornare al sito vecchio. */
export function forget(all = false) {
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('isl-') && k !== 'isl-out' && (all || (k !== 'isl-k' && k !== 'isl-me'))) localStorage.removeItem(k) } catch {}
}
