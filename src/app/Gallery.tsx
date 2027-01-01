import { useState } from 'react'
import type { Photo } from '../core/types'
import { Img } from '../ui/Img'
import { Lightbox } from '../ui/Lightbox'

export function Gallery({ photos }: { photos: Photo[] }) {
  const [at, setAt] = useState(-1)
  return <>{photos.length > 0 && <ul className="photos">{photos.map((p, i) => <li key={p.id}><button type="button" aria-label={'Apri la foto ' + (p.cap || p.label || i + 1)} onClick={() => setAt(i)}><Img src={'foto:' + p.path} lazy /></button></li>)}</ul>}
    {at >= 0 && <Lightbox photos={photos} index={at} onClose={() => setAt(-1)} />}</>
}
