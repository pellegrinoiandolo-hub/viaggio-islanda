import { lines } from './util.js'
import { lazyLoad } from '../components/Map.jsx'

/* Who shares a cost: the names in its "split" field that are still participants; empty means everyone. */
export function sharers(c, members) {
  const s = lines(c.split).filter((x) => members.includes(x))
  return s.length ? s : members
}

export const inEur = (c, rate) => (c.cur === 'ISK' ? (+c.amount || 0) / rate : (+c.amount || 0))

/* Totals, what each person paid, their share, balances and the payments that settle them. */
export function settle(costs, members, rate) {
  const paid = Object.fromEntries(members.map((m) => [m, 0])), owed = { ...paid }
  let tot = 0
  for (const c of costs) {
    const v = inEur(c, rate), who = sharers(c, members)
    tot += v
    if (c.payer in paid) paid[c.payer] += v
    for (const m of who) owed[m] += v / who.length
  }
  const bal = members.map((m) => [m, paid[m] - owed[m]])
  const deb = bal.filter((b) => b[1] < -0.5).map(([a, v]) => [a, -v]), cre = bal.filter((b) => b[1] > 0.5).map((b) => [...b]), moves = []
  let i = 0, j = 0
  while (i < deb.length && j < cre.length) {
    const x = Math.min(deb[i][1], cre[j][1])
    moves.push([deb[i][0], cre[j][0], x])
    deb[i][1] -= x; cre[j][1] -= x
    if (deb[i][1] < 0.5) i++
    if (cre[j][1] < 0.5) j++
  }
  return { tot, paid, owed, bal, moves }
}

/* Excel file with three sheets: every cost, balances, who pays whom. */
export async function exportXlsx(costs, members, rate, name = 'Islanda 2027') {
  const { default: writeXlsxFile } = await lazyLoad(() => import('write-excel-file/browser'))()
  const { paid, owed, bal, moves } = settle(costs, members, rate)
  const EUR = '#,##0.00 "€"', B = (value) => ({ value, fontWeight: 'bold' })
  const rows = [...costs].sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || a.o - b.o).map((c) => [
    c.date ? { value: new Date(c.date + 'T12:00'), format: 'dd/mm/yyyy' } : null,
    c.desc || '', c.cat || 'Altro', c.payer || '',
    lines(c.split).length ? sharers(c, members).join(', ') : 'Tutti',
    { value: +c.amount || 0, format: '#,##0.00' }, c.cur || 'EUR',
    { value: Math.round(inEur(c, rate) * 100) / 100, format: EUR },
  ])
  const sum = rows.reduce((a, r) => a + r[7].value, 0)
  const sheets = [
    { sheet: 'Spese', columns: [{ width: 12 }, { width: 34 }, { width: 14 }, { width: 14 }, { width: 24 }, { width: 12 }, { width: 8 }, { width: 14 }],
      data: [['Data', 'Descrizione', 'Categoria', 'Pagato da', 'Diviso tra', 'Importo', 'Valuta', 'In euro'].map(B), ...rows,
        [null, null, null, null, null, null, B('Totale'), { value: Math.round(sum * 100) / 100, format: EUR, fontWeight: 'bold' }]] },
    { sheet: 'Saldi', columns: [{ width: 16 }, { width: 14 }, { width: 14 }, { width: 14 }],
      data: [['Persona', 'Ha pagato', 'Sua parte', 'Saldo'].map(B), ...bal.map(([m, v]) => [m, ...[paid[m], owed[m], v].map((x) => ({ value: Math.round(x * 100) / 100, format: EUR }))])] },
    { sheet: 'Da dare', columns: [{ width: 16 }, { width: 16 }, { width: 14 }],
      data: [['Chi', 'A chi', 'Quanto'].map(B), ...moves.map(([a, b, x]) => [a, b, { value: Math.round(x * 100) / 100, format: EUR }])] },
  ]
  await writeXlsxFile(sheets, { fontFamily: 'Calibri', fontSize: 11 }).toFile(`Spese ${name}.xlsx`)
}
