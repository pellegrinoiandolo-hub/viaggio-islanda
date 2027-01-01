import writeXlsxFile from 'write-excel-file/browser'
import { inEur, settle } from './costs'
import type { Item, Trip } from './types'
import { isDate, lines, str } from './util'

/* File Excel con tre fogli: le spese, i saldi, chi deve dare a chi. Caricato solo quando si esporta. */
export async function exportXlsx(costs: Item[], trip: Trip) {
  const { paid, owed, bal, moves, odd } = settle(costs, trip), EUR = '#,##0.00 "€"', two = (x: number) => Math.round(x * 100) / 100
  const head = (xs: string[]) => xs.map((value) => ({ value, fontWeight: 'bold' as const })), cash = (x: number) => ({ value: two(x), format: EUR })
  const rows = [...costs].sort((a, b) => str(a.date).localeCompare(str(b.date)) || a.o - b.o).map((c) => {
    const v = inEur(c, trip)
    return [isDate(c.date) ? { value: new Date(c.date + 'T12:00'), format: 'dd/mm/yyyy' } : null, str(c.desc), str(c.cat) || 'Altro', str(c.payer), lines(c.split).join(', ') || 'Tutti',
      { value: Number(str(c.amount).replace(',', '.')) || 0, format: '#,##0.00' }, str(c.cur) || 'EUR', v === null ? 'senza cambio' : cash(v), odd.includes(c) ? 'fuori dai saldi' : '']
  })
  const tot = costs.reduce((a, c) => a + (inEur(c, trip) ?? 0), 0), cols = (...ws: number[]) => ws.map((width) => ({ width }))
  await writeXlsxFile([
    { sheet: 'Spese', columns: cols(12, 34, 14, 14, 24, 12, 8, 14, 16), data: [head(['Data', 'Descrizione', 'Categoria', 'Pagato da', 'Diviso tra', 'Importo', 'Valuta', 'In euro', 'Nota']), ...rows, [null, null, null, null, null, null, ...head(['Totale']), { ...cash(tot), fontWeight: 'bold' as const }]] },
    { sheet: 'Saldi', columns: cols(16, 14, 14, 14), data: [head(['Persona', 'Ha pagato', 'Sua parte', 'Saldo']), ...bal.map(([m, v]) => [m, cash(paid[m]!), cash(owed[m]!), cash(v)])] },
    { sheet: 'Da dare', columns: cols(16, 16, 14), data: [head(['Chi', 'A chi', 'Quanto']), ...moves.map(([a, b, x]) => [a, b, cash(x)])] },
  ], { fontFamily: 'Calibri', fontSize: 11 }).toFile(`Spese ${trip.name.replace(/[\\/:*?"<>|]/g, ' ')}.xlsx`)
}
