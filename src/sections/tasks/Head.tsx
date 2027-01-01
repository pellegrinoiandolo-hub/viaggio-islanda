import { useTrip } from '../../core/store'
import { eur } from '../../core/util'

export function Head() {
  const { col, trip } = useTrip(), all = col('tasks'), cost = all.reduce((a, x) => a + (Number(x.cost) || 0), 0) / (trip.members.length || 1)
  if (!all.length) return null
  return <div className="figures"><p><b>{all.filter((x) => x.done).length} di {all.length}</b>fatte</p>{cost > 0 && <p><b>{eur(Math.round(cost))}</b>costo previsto a testa</p>}</div>
}
