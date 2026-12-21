# Islanda 2027 — sito del viaggio

Sito privato per organizzare e vivere un viaggio in Islanda (agosto 2027, 4 persone).
Serve sia per pianificare (computer) sia come guida in viaggio (telefono).

## Stack
- Vite + React 19, JavaScript (niente TypeScript), CSS semplice in `src/styles.css`.
- Supabase (progetto `viaggio-islanda`, id `osdhetytuawbqwqiraws`, regione eu-central-1) per dati e foto.
- Deploy su Vercel collegato a questo repository: ogni push su `main` va online.

## Accesso
- Nessun account: si entra con un **codice di gruppo**. Il client calcola
  `k = sha256('islanda2027|' + codice in minuscolo)` e lo passa a ogni funzione RPC.
- Nel database c'è solo `sha256(k)` (tabella `private.settings`). Le tabelle `public.*` non sono leggibili
  direttamente: tutto passa dalle funzioni `security definer` che controllano `k`.
- Per cambiare codice: calcola il nuovo `k` e aggiorna `private.settings.key_hash` e `folder`
  (`folder = sha256('folder|' + k)`). Le foto già caricate restano nella cartella vecchia: spostale o aggiorna `photos.path`.

## Dati
- `public.items(col, id, data jsonb, o)`: tutte le liste. `col` è una di
  `days, places, hikes, stays, tasks, costs, pack, guide, contacts, ideas`, più `trip/info` per i dati generali.
- `public.votes(col, item, member)`, `public.photos(id, path, col, item, label, by, cap, day)`.
- Le foto degli utenti sono nel bucket pubblico `photos/<folder>/…`; le foto dei luoghi (Wikimedia Commons) sono in `public/img/`.
- I campi di ogni lista sono definiti in `src/lib/schema.js`: aggiungere un campo lì basta per poterlo modificare.
- Sincronizzazione: dopo ogni scrittura il client manda un broadcast Realtime sul canale `trip-<hash>`; gli altri ricaricano.

## Design
- Colori: basalto #1E2326, ghiaccio #E9F1F2, lupino #5B4BA6 (accento), muschio #6E8B3D, zolfo #E3B23C, mare #20546B.
- Caratteri: Archivo stretto (titoli, interfaccia) + Literata (testi lunghi).
- Desktop: barra laterale e foto grandi. Mobile: menu in basso con Oggi, Itinerario, Luoghi, Spese, Altro.
- Evitare: maiuscoletto sulle etichette, schede tutte uguali con ombre, emoji come icone.

## Comandi
- `npm install`, `npm run dev`, `npm run build`.
