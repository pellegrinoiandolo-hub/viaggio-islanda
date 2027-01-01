import { useState, type ReactNode } from 'react'

/* Un riquadro che si apre: il contenuto nasce solo allora. */
export function Fold({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return <details onToggle={(e) => { if (e.target === e.currentTarget) setOpen(e.currentTarget.open) }}><summary>{title}</summary>{open && children}</details>
}
