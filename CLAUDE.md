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
  `days, places, hikes, stays, tasks, costs, pack, guide, contacts, ideas, diary, variants, shop`, più `trip/info` per i dati generali.
  Nei luoghi `gem` segna le chicche (deviazioni facoltative: restano fuori dal percorso stradale, come i luoghi senza giorno) e `more` è
  l'approfondimento richiudibile. `variants` sono le varianti dell'itinerario: `stops` elenca nomi della lista Luoghi, uno per riga, per
  disegnarle sulla mappa. `shop` è la lista Da comprare.
  `diary` sono le note del Diario (`day` = id del giorno). Nelle spese `split` è l'elenco di chi divide (vuoto = tutti).
- `public.votes(col, item, member)`, `public.photos(id, path, col, item, label, by, cap, day)`.
- Le foto degli utenti sono nel bucket pubblico `photos/<folder>/…`; le foto dei luoghi (Wikimedia Commons) sono in `public/img/`.
  Ogni file lì dentro viene scaricato per l'uso offline: lato lungo 1200 px, al massimo circa 300 KB, il soggetto al centro (le schede ritagliano in
  orizzontale). Il nome è l'id della voce; `img` e `credit` si scrivono nei dati solo dopo che il file è online, altrimenti la foto risulta rotta.
- I campi di ogni lista sono definiti in `src/lib/schema.js`: aggiungere un campo lì basta per poterlo modificare.
- Le foto con `col = 'costs'` sono scontrini: non compaiono nella galleria. Nel Diario un giorno mostra le sue foto e quelle caricate in quella data (`photos.day`).
- Il nome scritto all'ingresso passa da `join_member(k, nome)`: prende il posto del primo segnaposto `Amico N` (con voti, spese e
  compiti assegnati a quel segnaposto), riconosce un nome già presente senza badare alle maiuscole, altrimenti si aggiunge in coda.
- La cartella delle foto è il segreto che le protegge: la policy SELECT su `storage.objects` vale solo per caricare ed eliminare
  (`storage.allow_any_operation`), mai per elencare. Non allargarla: la chiave pubblica è nel codice del sito.
- Sincronizzazione: dopo ogni scrittura il client manda un broadcast Realtime sul canale `trip-<hash>`; gli altri ricaricano.

## App e funzionamento senza rete
- PWA: `public/manifest.webmanifest`, icone in `public/icons/`, service worker in `src/sw.js`
  (colonne di basalto: scena 3D per l'app, `favicon.svg` disegnata per la scheda del browser; un'icona nuova va salvata con un nome nuovo, così Android la aggiorna)
  (il plugin in `vite.config.js` lo scrive come `/sw.js` con l'elenco dei file da tenere offline; esiste solo nella build).
- Lo store tiene l'ultimo stato in `localStorage` (`isl-state`); le modifiche fatte senza rete vanno in `isl-out` e partono al ritorno della rete.
- Una lettura dello stato arrivata mentre si salva viene scartata e rifatta (`saving` in `store.jsx`): ogni nuova scrittura deve passare da lì.
- Pronti a partire (`/pronti`, `Ready.jsx`): legge le memorie vere (`app-*`, `run-v1`, `tiles-v1`, `isl-*`) e scarica ciò che manca. Un nuovo dato utile senza rete va
  aggiunto a `inspect`. Le tessere della mappa si contano soltanto: OpenStreetMap vieta di scaricarle in blocco.
- I caratteri sono inclusi nel sito (`@fontsource-variable`), non da Google Fonts.

## Servizi esterni (senza chiavi)
- Mappa: Leaflet + tessere OpenStreetMap (attribuzione obbligatoria, niente download in blocco). Percorso stradale da
  `router.project-osrm.org`, salvato in `localStorage` (`isl-route`). Sotto le tessere c'è la costa da `src/lib/coast.js`, visibile offline.
  La pagina `/mappa` aggiunge chicche, partenze dei sentieri, varianti e i servizi (supermercati, benzina, piscine, bagni) di OpenStreetMap, che stanno
  in `src/lib/services.js` (data di scarico in testa): i server pubblici Overpass rifiutano spesso le richieste, quindi il sito non li chiama. Per aggiornarli si
  rifà una sola richiesta Overpass a mano.
- Strade (`/strade`): tratti e stato da Vegagerðin (CC BY 4.0, attribuzione obbligatoria), salvati in `isl-strade`. Il loro server non permette la lettura da altri siti:
  si chiede `/dati/strade`, che Vercel inoltra (`rewrites` in `vercel.json`; in `npm run dev` il `proxy` di `vite.config.js`; in `preview` non esiste). I tratti mostrati
  sono in `src/lib/roads.js`. Uno stato non in elenco mostra il testo inglese ufficiale e non va mai dato per libero. Il service worker non salva `/dati/`.
- Meteo: Open-Meteo (`api.open-meteo.com`), salvato in `isl-meteo` per ogni giorno aperto e per il giorno dopo, scaricato in anticipo: senza rete resta leggibile.
- Alba, tramonto e buio sono calcolati sul telefono (`src/lib/sun.js`, ora islandese = UTC) per i luoghi di ogni giorno.
- Aurora (`/aurora`): indice Kp da NOAA (`services.swpc.noaa.gov`, salvato in `isl-kp`), nuvole ora per ora da Open-Meteo per tutte le notti del viaggio entro 15 giorni (`src/lib/clouds.js`, una sola richiesta, `isl-cloud`),
  immagine dell'ovale aurorale NOAA. Il file Kp di NOAA sta cambiando formato: il codice legge sia il vecchio sia il nuovo.
- `vercel.json` ha una Content-Security-Policy: un servizio nuovo va aggiunto a `connect-src` (e `img-src` per le immagini), altrimenti il
  browser lo blocca. Le immagini tenute offline dal service worker servono in entrambi. Se cambia il progetto Supabase
  (`VITE_SUPABASE_URL`) va cambiato anche lì. In `npm run dev` la policy non è attiva; in `preview` e nelle prove sì.
- Excel: `write-excel-file`, caricato solo quando si esporta.

## Design
- Colori: basalto #1E2326, ghiaccio #E9F1F2, lupino #5B4BA6 (accento), muschio #6E8B3D, zolfo #E3B23C, mare #20546B.
- Ogni colore ha un ruolo: lupino = azioni, link, selezione e numero del giorno; muschio = fatto, a favore; mare = date, zone e importi
  (`--sea-ink`); zolfo = chicche e avvisi (`--warn`); lava = emergenze, debiti, contro. Mai una barra colorata su un solo lato di un riquadro.
- Le prossime notti in Aurora (`.night`) restano scure anche nel tema chiaro.
- Caratteri: Archivo stretto (titoli, interfaccia) + Literata (testi lunghi).
- Desktop: barra laterale e foto grandi. Mobile: menu in basso con Oggi, Itinerario, Luoghi, Spese, Altro.
- Testo sopra lupino, muschio e lava: sempre `var(--lupine-ink)` (bianco in chiaro, scuro nel tema scuro), mai `#fff`.
- Spaziature a multipli di 4 px (2 e 6 solo dentro i controlli); testi piccoli 12, 14, 16, 18 px.
- Il titolo di un giorno è sempre `DayHead` (`Card.jsx`): numero nel cerchio viola, lo stesso segno della mappa. Unica eccezione: Oggi
  durante il viaggio, dove titolo e data sono già nella foto (`DayBody bare`).
- Durante il viaggio Oggi mostra subito il programma e poi il 112; i conteggi dei preparativi compaiono solo prima della partenza.
- Le sezioni stanno in gruppi (`GROUPS` in `App.jsx`), usati dal menu e dalla pagina Altro.
- Una voce nuova chiusa senza scrivere niente viene eliminata (`Editor fresh`). Ogni eliminazione di una voce si può annullare dal messaggio (`say(testo, undo)`).
- Finestre (`Sheet`, `Lightbox`): `useDialog` in `ui.jsx` gestisce focus, Tab ed Esc.
- Movimento: solo per spiegare un cambiamento (strada che si traccia, finestre, spunte, barre), 120-320 ms, curva `--ease`. Con
  "riduci movimento" restano dissolvenze e colori. Le barre usano `scale`, non `width`. Nelle prove aspettare `document.getAnimations()`.
- `Sky` in `Card.jsx`: le 24 ore del giorno come cielo (notte, crepuscolo, luce), calcolate con `sun.js`. Messaggi speciali solo per traguardi veri
  (ultima cosa in valigia, ultima prenotazione), mai a ogni clic.
- Evitare: maiuscoletto sulle etichette, schede tutte uguali con ombre, emoji come icone.

## Comandi
- `npm install`, `npm run dev`, `npm run build`.
- `npm test`: costruisce il sito e lancia tutte le prove in `tests/` (Playwright). `npx playwright test -g mappa` ne lancia una parte sull'ultima build.
  Sul proprio computer serve una volta `npx playwright install chromium`.
  Su ogni pull request le lancia GitHub (`.github/workflows/prove.yml`).
- Le prove usano un server finto e dati inventati (`tests/site.js`): non toccano mai il database vero. Il repository è pubblico:
  non metterci dati reali del viaggio, nemmeno nelle prove.
