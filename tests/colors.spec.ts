import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { DAY_COLORS } from '../src/core/plan'

const css = readFileSync('src/ui/tokens.css', 'utf8')
const vars = (block: string) => Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]))
const light = vars(css.match(/:root \{[^}]*\}/)![0]), dark = { ...light, ...vars(css.match(/:root\[data-theme="dark"\] \{[^}]*\}/)![0]) }
const lum = (h: string) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]! }
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05) }

const pairs = [['ink', 'bg'], ['mu', 'bg'], ['ink', 'side'], ['mu', 'side'], ['go', 'bg'], ['go-ink', 'go'], ['pop-ink', 'pop'], ['bad', 'bg'], ['gem-ink', 'gem'], ['ink', 'field'], ['mu', 'field']]
for (const [name, v] of [['chiaro', light], ['scuro', dark]] as const) test('contrasto dei colori, tema ' + name, () => {
  for (const [t, b] of pairs) expect(ratio(v[t!]!, v[b!]!), `${t} su ${b}`).toBeGreaterThanOrEqual(4.5)
})
test('i colori dei giorni reggono il testo bianco', () => {
  expect(DAY_COLORS).toHaveLength(8)
  for (const c of [...DAY_COLORS, light.tile!]) expect(ratio('#ffffff', c), c).toBeGreaterThanOrEqual(4.5)
})
