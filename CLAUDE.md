# Viaggi — il sito del gruppo (2.0)

Sito privato per organizzare e vivere i viaggi, sempre con le stesse persone. Serve per pianificare (computer) e come guida sul posto (telefono, anche senza rete).
Progetto in `docs/superpowers/specs/`, piani in `docs/superpowers/plans/`, stile in `docs/design/`. Il ramo `versione-2.0` contiene tutta la 2.0; `main` resta il sito 1.x, con gli stessi dati, finché il gruppo non dà il via.

## Stack
- Vite, React 19, TypeScript stretto, CSS semplice. Nessun altro strato: prima di aggiungere una libreria, guardare se basta la piattaforma.
- Supabase (progetto `viaggio-islanda`, id `osdhetytuawbqwqiraws`) per dati e foto. Vercel pubblica ogni push: `main` va online, gli altri rami hanno un'anteprima (con il database vero).

## Struttura
- `src/core`: dati e regole, senza aspetto. `store.ts` (stato, coda, sincronizzazione), `kv.ts` (IndexedDB), `remote.ts`, `legacy.ts` (passaggio dal sito 1.x), `plan.ts` (giorni, tappe, colori),
  `time.ts` (fase del viaggio), `sections.ts` (sezioni di un viaggio), `made.ts` (sezioni create dal gruppo), `packs.ts` (pacchetti), `copy.ts` (cosa si copia in un altro viaggio), `sun.ts` (alba, buio), `route.ts`, `weather.ts`, `photos.ts`, `upload.ts`, `costs.ts` (saldi), `excel.ts`, `search.ts`, `ready.ts` (cosa c'è sul telefono), `install.ts`, `types.ts`.
- `src/ui`: pezzi comuni (`Sheet`, `Field`, `Button`, `Img`, `Icon`), colori in `tokens.css`.
- `src/app`: struttura, ingresso, e le pagine standard: `List` (elenco), `ItemPage` (scheda), `Form` (modulo); `Search` (tasto `/`), `Quick` (il +), `TripForm` (dati del viaggio), `Gallery`, `NewTrip`, `SectionMenu`, `Look` (colore e copertina).
- `src/sections/<nome>/index.ts`: una sezione. **Aggiungere una cartella basta**: menu, elenco, scheda e modulo arrivano dai campi (`Section` in `types.ts`). `page` solo se l'elenco standard non va bene;
  `rows` righe con spunta, `Head` riepilogo sopra, `More` in fondo alla scheda, `link` dove apre la ricerca se non c'è scheda.
  `special` la rende facoltativa (`'islanda'`: solo per quel pacchetto), `keep` dice cosa scaricare per Pronti, un campo `lat` la porta nella mappa del viaggio.
- `src/packs/<luogo>`: ciò che vale solo lì (costa, strade e servizi dell'Islanda), caricato solo se serve; l'elenco è in `core/packs.ts`. Niente di islandese fuori da qui e da `packs.ts`.
- Sezioni del gruppo: voce `sections/<id>` (`title, one, icon, space, has, archived`), le sue voci hanno `col` = `x-<id>`. `has` mostra o nasconde i campi, i dati restano. Archiviare non elimina niente.
- Viaggio: `pack` il pacchetto, `extra` le speciali attive (assente = quelle del pacchetto, vuoto = nessuna), `color`, `cover`, `sos`, `archived`.

## Accesso e database
- Nessun account: un solo **codice di gruppo** per tutti i viaggi. `k = sha256('islanda2027|' + codice in minuscolo)`, passato a ogni funzione RPC. Nel database c'è solo `sha256(k)` (`private.settings`).
- Tutto passa dalle funzioni `security definer` che controllano `k`; le tabelle non sono leggibili direttamente. Funzioni: `trips`, `trip_state`, `trip_put`, `trip_del`, `trip_vote`, `trip_join`, …
  Quelle del sito 1.x (`get_state`, `put_item`, …) chiamano queste con il viaggio `islanda-2027`: non toglierle finché quel sito è in uso.
- `items(trip, col, id, data jsonb, o)`: `col` è l'`id` della sezione, oppure `trip/info` (`name, start, end, members` uno per riga, `pack`, `archived`). `votes(trip, col, item, member)`, `photos(trip, …)`.
- Migrazioni in `supabase/migrations`, ritorno indietro in `supabase/rollback`, prove su un Postgres locale con `bash supabase/test.sh`.
- La cartella delle foto è il segreto che le protegge: la policy SELECT su `storage.objects` vale solo per caricare ed eliminare, mai per elencare. Non allargarla.
- «Giorno 4» in un luogo è il quarto giorno dell'elenco. `gem` segna le chicche: deviazioni facoltative, fuori dalle tappe e dal percorso. `at` è l'orario previsto, `time` la durata, `seen` visto.

- Spese: in euro o nella valuta del viaggio (`currency`, `rate`). Una spesa con valuta, importo o nome sconosciuto resta fuori dai saldi e sta in «Da sistemare» (`odd`). `split` vuoto = tutti.
- Foto: ridotte a 1800 px, `col`+`item` dicono di cosa sono. Quelle di `costs` sono scontrini: mai in galleria, diario, copertine o copia automatica (`shared()`). Caricarle richiede la rete.
- Importi: `parseNum` (`12.500` = dodicimila; nelle coordinate, i soli campi con `max`, il punto è decimale).
- Diario: `{day: id del giorno, text, by}`.

## Modifiche e assenza di rete
- Ogni modifica si vede subito, va in `outbox` (una riga ciascuna) e parte in ordine prima di ogni lettura. Una lettura cominciata prima di una modifica si butta. Scrivere sempre con `put/add/del/vote` di `useTrip()`.
- Errori passeggeri (rete, 5xx, 429, `PGRST*`) lasciano la coda com'è; un errore sui dati toglie solo quella modifica e lo dice; `28000` riporta all'ingresso ma tiene la coda. Una modifica può arrivare due volte: devono restare ripetibili.
- Il sito si apre sempre dalla copia salvata; una versione nuova arriva in sottofondo e si vede all'apertura successiva.
- `src/sw.js` (scritto come `/sw.js` da `vite.config.js`, solo nella build): `app-*` con il sito, `foto-v1` con copertine e foto del viaggio aperto, `tiles-v1` con le tessere già viste (OpenStreetMap vieta di scaricarle in blocco).
- Nomi in IndexedDB `viaggi/kv`: `k, me, join, trips, state:<viaggio>, bozza:<viaggio>, livelli, perse, mappa:<punti>, strada:<punti>, meteo:<luogo,data>`.

## Servizi esterni (senza chiavi)
- Tessere OpenStreetMap (attribuzione obbligatoria), percorsi `router.project-osrm.org`, meteo Open-Meteo.
- `vercel.json` ha una Content-Security-Policy: un servizio nuovo va aggiunto a `connect-src` (e `img-src`), altrimenti il browser lo blocca. Le prove la applicano, `npm run dev` no.
- Strade islandesi (`/dati/strade`, inoltro di Vercel) e attività aurorale (NOAA). Una stima si dice stima, e ogni dato salvato mostra la sua ora.

## Aspetto
- Mix di manifesti (un colore per giorno, `DAY_COLORS`) e vetrina (tessere con foto). Le pagine di elenco e i moduli restano sobri. Carattere unico: Sofia Sans Semi Condensed, incluso nel sito.
- Tre larghezze: sotto 820 px menu in basso; da 820 barra stretta; da 1100 barra larga con le sottosezioni.
- I colori stanno solo in `tokens.css` e ogni coppia è controllata da `tests/colors.spec.ts` (contrasto 4,5). Testo su foto: bianco, sempre sopra una sfumatura scura o del colore del giorno.
- Una foto che manca lascia il colore del giorno, mai un riquadro rotto. Bersagli almeno 44 px. Movimento 120-280 ms, curva `--ease`, e con "riduci movimento" solo dissolvenze. L'uscita di una finestra ha un `@keyframes` suo: con lo stesso nome dell'entrata non parte.
- Negli elenchi sul telefono il tasto si vede «Aggiungi», ma per chi ascolta resta «Aggiungi luogo». Le tessere di un gruppo senza nessuna foto sono basse. `theme-color` segue il tema (`applyTheme`).
- `Sheet` aggiunge un passo alla cronologia, così Indietro la chiude salvando: i link al suo interno usano `replace`, e per chiuderla da dentro c'è `useLeave()`.
- Ogni eliminazione si può annullare. Una voce nuova chiusa vuota sparisce. Niente emoji come icone: le icone sono in `src/ui/icons.ts` (Lucide).
- Foto del sito in `public/img/`: lato lungo 1200 px, circa 300 KB al massimo; `img` e `credit` si scrivono nei dati solo dopo che il file è online.

## Comandi
- `npm run dev`, `npm run check` (tipi), `npm run build`, `npm test` (build e tutte le prove, circa un minuto e mezzo). `npx playwright test viaggio` ne lancia una parte sull'ultima build.
- Le prove usano un server finto e dati inventati (`tests/site.ts`). Il repository è pubblico: mai dati reali del viaggio, codici o segreti, nemmeno nelle prove e nei documenti.
