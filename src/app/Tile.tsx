import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../ui/Icon'
import type { IconName } from '../ui/icons'
import { Img } from '../ui/Img'

type Props = { name: string; sub?: string; cover?: string; gem?: boolean; seen?: boolean; icon?: IconName; color?: string; to?: string; onClick?(): void; children?: ReactNode }
/* Tessera con foto. Senza foto è a tinta unita con un'icona. Porta a `to`, oppure chiama `onClick`, oppure mostra `children`. */
export function Tile({ name, sub, cover, gem, seen, icon = 'map-pin', color, to, onClick, children }: Props) {
  const text = <span className="t"><b>{name}</b>{sub && <span>{sub}</span>}</span>
  const body = <><Img src={cover} lazy />{!cover && !gem && <Icon name={icon} size={30} />}{gem && <span className="gem"><Icon name="gem" size={16} />Chicca</span>}{seen && <span className="seen"><Icon name="circle-check" size={26} /><span className="sr">Visto</span></span>}</>
  const p = { className: 'tile on-photo', style: { '--t': color } as CSSProperties, 'data-photo': cover ? '' : undefined, 'data-open': children ? '' : undefined }
  return to ? <Link {...p} to={to}>{body}{text}</Link> : onClick ? <button type="button" {...p} onClick={onClick}>{body}{text}</button> : <div {...p}>{body}{text}{children}</div>
}
