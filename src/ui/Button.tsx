import { useEffect, useState, type ButtonHTMLAttributes } from 'react'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'main' | 'quiet' | 'photo' | 'ghost' | 'bad' }
export const Button = ({ kind = 'quiet', className = '', ...p }: Props) => <button type="button" className={`btn ${kind} ${className}`} {...p} />

/* Chiede conferma cambiando testo: il secondo tocco entro tre secondi e mezzo esegue. */
export function Confirm({ label, sure, onYes }: { label: string; sure: string; onYes(): void }) {
  const [armed, arm] = useState(false)
  useEffect(() => { if (!armed) return; const t = setTimeout(() => arm(false), 3500); return () => clearTimeout(t) }, [armed])
  return <Button kind="bad" onClick={() => (armed ? onYes() : arm(true))}>{armed ? sure : label}</Button>
}
