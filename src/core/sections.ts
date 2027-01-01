import { collect } from './collect'
import type { Section, Space } from './types'

export const sections = collect(import.meta.glob<{ default: Section }>('../sections/*/index.{ts,tsx}', { eager: true }))
export const inSpace = (s: Space) => sections.filter((x) => x.space === s)
