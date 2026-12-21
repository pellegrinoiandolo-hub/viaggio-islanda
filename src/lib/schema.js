import { SCENES } from './scene.js'

const SC = ['scene', 'Illustrazione di riserva', 'sel', SCENES]
const IMG = [['img', 'Foto di copertina (file img/…)', 'text'], ['credit', 'Fonte della foto (link)', 'url']]

export const COLS = {
  days: {
    path: 'itinerario', title: 'Itinerario', add: 'Aggiungi giorno', cover: true,
    intro: 'Un giorno per scheda: programma, dove si dorme e il percorso pronto su Google Maps.',
    f: [['date', 'Data', 'date'], ['title', 'Titolo del giorno', 'text'], ['base', 'Dove si dorme', 'text'], ['drive', 'Guida (tempi)', 'text'],
      ['route', 'Percorso per Google Maps (luoghi separati da virgola)', 'text', 'w'], ['stops', 'Programma (una riga per tappa)', 'area'], ['notes', 'Note', 'area']],
  },
  places: {
    path: 'luoghi', title: 'Luoghi', add: 'Aggiungi luogo', cover: true, sorts: [['o', 'Ordine scelto'], ['day', 'Per giorno']],
    intro: 'Cosa vedere, quanto tempo serve, dove si parcheggia e i consigli per ogni posto.',
    f: [['name', 'Nome', 'text'], ['area', 'Zona', 'text'], ['day', 'Giorno', 'text'], ['time', 'Tempo da dedicare', 'text'], ['parking', 'Parcheggio o ingresso', 'text', 'w'],
      ['desc', 'Descrizione', 'area'], ['tips', 'Consigli (uno per riga)', 'area'], ['lat', 'Latitudine', 'num'], ['lon', 'Longitudine', 'num'], ...IMG, SC, ['link', 'Sito ufficiale', 'url', 'w']],
  },
  hikes: {
    path: 'escursioni', title: 'Escursioni', add: 'Aggiungi escursione', cover: true, votes: true, sorts: [['o', 'Ordine scelto'], ['v', 'Più votate'], ['day', 'Per giorno']],
    intro: 'Distanza, dislivello, cosa serve e come restare al sicuro. Votate quelle che volete fare.',
    f: [['name', 'Nome', 'text'], ['area', 'Zona', 'text'], ['level', 'Difficoltà', 'sel', ['', 'Facile', 'Media', 'Impegnativa']], ['day', 'Giorno previsto', 'text'],
      ['km', 'Km', 'num'], ['gain', 'Dislivello (m)', 'num'], ['hours', 'Durata', 'text'], ['start', 'Partenza', 'text'], ['need', 'Serve (bus, guida, prenotazione)', 'text', 'w'],
      ['safety', 'Sicurezza', 'area'], ['notes', 'Note', 'area'], ...IMG, SC, ['link', 'Dettagli del sentiero', 'url', 'w']],
  },
  stays: {
    path: 'alloggi', title: 'Alloggi', add: 'Aggiungi alloggio', cover: true, votes: true, sorts: [['o', 'Ordine scelto'], ['v', 'Più votati'], ['area', 'Per zona']],
    intro: 'Le opzioni per ogni base. Votate, poi segnate "Prenotato" e aggiungete indirizzo e orari.',
    f: [['name', 'Nome', 'text'], ['area', 'Zona o base', 'text'], ['type', 'Tipo', 'sel', ['', 'Cottage', 'Guesthouse', 'Hotel', 'Ostello', 'Rifugio', 'Camper', 'Campeggio', 'Altro']],
      ['status', 'Stato', 'sel', ['Idea', 'Opzionato', 'Prenotato', 'Scartato']], ['nights', 'Notti', 'num'], ['price', 'Prezzo totale €', 'num'], ['checkin', 'Check-in / check-out', 'text'],
      ['addr', 'Indirizzo', 'text'], ['link', 'Link', 'url', 'w'], ['notes', 'Note', 'area']],
  },
  tasks: {
    path: 'prenotazioni', title: 'Da prenotare', add: 'Aggiungi cosa da fare', rows: true, who: 'who',
    intro: 'Tutto quello che va prenotato o sistemato prima di partire. Spunta quando è fatto.',
    f: [['done', 'Fatto', 'chk'], ['text', 'Cosa', 'text', 'w'], ['who', 'Chi se ne occupa', 'mem'], ['due', 'Entro il', 'date'], ['cost', 'Costo previsto €', 'num'], ['link', 'Link', 'url'], ['notes', 'Note', 'area']],
  },
  costs: {
    path: 'spese', title: 'Spese', add: 'Aggiungi spesa', rows: true, who: 'payer', sorts: [['o', 'Ordine'], ['cat', 'Per categoria'], ['date', 'Per data']],
    intro: 'Chi ha pagato cosa, in euro o in corone. I conti si fanno da soli: in parti uguali tra tutti, oppure solo tra chi spunti.',
    f: [['desc', 'Descrizione', 'text', 'w'], ['amount', 'Importo', 'num'], ['cur', 'Valuta', 'sel', ['EUR', 'ISK']], ['payer', 'Pagato da', 'mem'], ['split', 'Diviso tra (nessuno spuntato = tutti)', 'memset'],
      ['cat', 'Categoria', 'sel', ['Voli', 'Auto', 'Carburante', 'Parcheggi', 'Alloggi', 'Escursioni', 'Terme', 'Cibo', 'Altro']], ['date', 'Data', 'date']],
  },
  pack: {
    path: 'bagaglio', title: 'Bagaglio', add: 'Aggiungi oggetto', rows: true, who: 'who', sorts: [['cat', 'Per categoria'], ['o', 'Ordine scelto']],
    intro: 'Lista comune e personale. "Tutti" vuol dire che ognuno deve averlo.',
    f: [['done', 'Preso', 'chk'], ['item', 'Cosa', 'text', 'w'], ['who', 'Di chi', 'memall'], ['cat', 'Categoria', 'sel', ['Abbigliamento', 'Escursioni', 'Documenti', 'Elettronica', 'Salute', 'Gruppo', 'Altro']]],
  },
  guide: {
    path: 'guida', title: 'Guida pratica', add: 'Aggiungi scheda',
    intro: 'Le cose da sapere sul posto. Ogni scheda si può correggere o completare.',
    f: [['title', 'Titolo', 'text', 'w'], ['body', 'Punti (uno per riga; i link https diventano cliccabili)', 'area']],
  },
  contacts: {
    path: 'contatti', title: 'Contatti', add: 'Aggiungi contatto',
    intro: 'Numeri e indirizzi da avere sotto mano.',
    f: [['name', 'Nome', 'text'], ['role', 'Cos\'è', 'text'], ['phone', 'Telefono', 'text'], ['email', 'Email', 'text'], ['addr', 'Indirizzo', 'text', 'w'], ['notes', 'Note', 'area']],
  },
  diary: {
    title: 'Nota del diario',
    f: [['text', 'Nota', 'area'], ['by', 'Scritta da', 'mem']],
  },
  ideas: {
    path: 'idee', title: 'Idee', add: 'Aggiungi idea', votes: true, sorts: [['o', 'Ordine scelto'], ['v', 'Più votate']],
    intro: 'Proposte libere: posti, ristoranti, deviazioni. Votatele.',
    f: [['text', 'Idea', 'area'], ['by', 'Proposta da', 'mem']],
  },
}

export const INFO = [['name', 'Nome del viaggio', 'text'], ['start', 'Partenza', 'date'], ['end', 'Rientro', 'date'], ['budget', 'Budget a persona €', 'num'],
  ['rate', 'Cambio: corone per 1 €', 'num'], ['flyOut', 'Volo di andata', 'text', 'w'], ['flyBack', 'Volo di ritorno', 'text', 'w'], ['car', 'Auto a noleggio', 'text', 'w'],
  ['members', 'Partecipanti (uno per riga)', 'area'], ['notes', 'Note generali', 'area']]
