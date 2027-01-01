import { useState } from 'react'
import { srcOf } from '../core/photos'

/* Una foto che non si carica lascia vedere il colore sotto, mai l'icona rotta del browser. */
export function Img({ src, alt = '', lazy, pos }: { src?: string; alt?: string; lazy?: boolean; pos?: string }) {
  const [bad, setBad] = useState('')
  if (!src || bad === src) return null
  return <img src={srcOf(src)} alt={alt} loading={lazy ? 'lazy' : undefined} style={pos ? { objectPosition: pos } : undefined} onError={() => setBad(src)} />
}
