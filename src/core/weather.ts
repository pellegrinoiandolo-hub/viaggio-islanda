import { useEffect, useState } from 'react'
import { kv } from './kv'
import { useStore } from './store'

const SKY: Record<number, string> = { 0: 'Sereno', 1: 'Poco nuvoloso', 2: 'Nuvoloso a tratti', 3: 'Coperto', 45: 'Nebbia', 48: 'Nebbia gelata', 51: 'Pioviggine', 53: 'Pioviggine', 55: 'Pioviggine fitta',
  56: 'Pioviggine gelata', 57: 'Pioviggine gelata', 61: 'Pioggia debole', 63: 'Pioggia', 65: 'Pioggia forte', 66: 'Pioggia gelata', 67: 'Pioggia gelata', 71: 'Neve debole',
  73: 'Neve', 75: 'Neve forte', 77: 'Nevischio', 80: 'Rovesci', 81: 'Rovesci', 82: 'Rovesci forti', 85: 'Rovesci di neve', 86: 'Rovesci di neve', 95: 'Temporale', 96: 'Temporale e grandine', 99: 'Temporale e grandine' }
export type Weather = { at: number; sky: string; hi: number; lo: number; rain: number; wind: number; gust: number; zone?: string }

export const skyKey = ([lat, lon]: [number, number], date: string) => `meteo:${lat.toFixed(2)},${lon.toFixed(2)},${date}`
/* Previsione di un giorno da Open-Meteo, riletta dopo un'ora. Senza rete resta quella salvata, con la sua ora. */
export async function weather([lat, lon]: [number, number], date: string): Promise<Weather | null> {
  const key = skyKey([lat, lon], date), had = await kv.get<Weather>(key)
  if (had && Date.now() - had.at < 36e5) return had
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max&wind_speed_unit=ms&timezone=auto&start_date=${date}&end_date=${date}`, { signal: AbortSignal.timeout(15000) })
    const j = await r.json(), d = j.daily, one = (k: string) => d[k][0] as number
    if (one('temperature_2m_max') == null) return had ?? null
    const w = { at: Date.now(), sky: SKY[one('weather_code')] ?? 'Variabile', hi: one('temperature_2m_max'), lo: one('temperature_2m_min'), rain: one('precipitation_sum'), wind: one('wind_speed_10m_max'), gust: one('wind_gusts_10m_max'), zone: j.timezone }
    kv.set(key, w)
    return w
  } catch { return had ?? null }
}
export function useWeather(at: [number, number] | null, date: string) {
  const [got, setGot] = useState<{ key: string; w: Weather | null }>(), { offline } = useStore(), key = at && date ? JSON.stringify([at, date]) : ''
  useEffect(() => { let on = true; if (key) { const [p, d] = JSON.parse(key); weather(p, d).then((w) => { if (on) setGot({ key, w }) }) } return () => { on = false } }, [key, offline]) // offline: si riprova quando torna la rete
  return got?.key === key ? got.w : null
}
