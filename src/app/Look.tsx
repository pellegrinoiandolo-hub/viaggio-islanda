import { shared } from '../core/photos'
import { coverOf, DAY_COLORS } from '../core/plan'
import { useTrip } from '../core/store'
import { fdate, str } from '../core/util'
import { Img } from '../ui/Img'

const NAMES = ['Mattone', 'Ocra', 'Ardesia', 'Bosco', 'Notte', 'Mare', 'Prugna', 'Oliva']
/* Colore e copertina del viaggio: si vedono in Oggi e nell'elenco dei viaggi. */
export function Look() {
  const { trip, col, photos, put } = useTrip(), set = (k: string, v: string) => put('trip', 'info', { [k]: v })
  const sites = ['days', 'places', 'hikes'].flatMap((c) => col(c).map((i) => ({ src: coverOf(c, i), name: str(i.name) || str(i.title) })))
  const all = [...shared(photos).map((p) => ({ src: 'foto:' + p.path, name: p.cap || p.label || (p.day ? 'Foto del ' + fdate(p.day, { day: 'numeric', month: 'long' }) : 'Foto del gruppo') })), ...sites].filter((x, i, l) => x.src && l.findIndex((y) => y.src === x.src) === i)
  const radio = (k: 'color' | 'cover', v: string, name: string, style?: React.CSSProperties, src?: string) => <label key={v} style={style}><input type="radio" name={k} aria-label={name} checked={(trip[k] ?? '') === v} onChange={() => set(k, v)} /><Img src={src} lazy />{!v && <span>{name}</span>}</label>
  return <><fieldset className="field wide"><legend>Colore</legend><div className="look">{radio('color', '', 'Automatico')}{DAY_COLORS.map((c, i) => radio('color', c, NAMES[i]!, { background: c }))}</div></fieldset>
    {all.length > 0 && <fieldset className="field wide"><legend>Copertina</legend><div className="look big">{radio('cover', '', 'Automatica')}{all.map((x) => radio('cover', x.src!, x.name, undefined, x.src))}</div></fieldset>}</>
}
