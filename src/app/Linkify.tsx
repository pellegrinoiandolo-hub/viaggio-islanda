/* Gli indirizzi https dentro un testo diventano cliccabili; la punteggiatura che segue non ne fa parte. */
export const Linkify = ({ text }: { text: string }) => text.split(/(https:\/\/[^\s]*[^\s.,;:!?)\]])/g).map((p, i) => (i % 2
  ? <a key={i} href={p} target="_blank" rel="noopener noreferrer">{p.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '')}</a> : p))
