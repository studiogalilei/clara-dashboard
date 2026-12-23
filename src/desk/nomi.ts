// AZIENDA IN GRANDE, REFERENTE SOTTO (23/12/2026). Dre: «in alto nome dell'azienda e sotto il nome del referente, cosi' io
// so sempre qual e' il nome dell'azienda». Nel modulo pero' tanti scrivono come azienda il proprio nome («Marco», «Luigi»):
// quella non e' un'azienda. Allora vale quella trovata nei registri (solo se certa), poi il sito, se no si dice che manca.
import { leggiScheda, sitoDi } from './datiInfo'
import type { Lead } from './datiLead'

type Chi = Pick<Lead, 'nome' | 'azienda' | 'email' | 'sito'> & { telefono?: string; scheda?: string }
const parole = (t: string) => t.toLowerCase().split(/[^a-zà-ÿ0-9]+/).filter(Boolean)

const DITTA = /tour|viagg|travel|trip|bus|servi|driver|event|agen|group|s\.?r\.?l|s\.?a\.?s|s\.?p\.?a/i

/** Il campo «azienda» del modulo e' un pezzo del nome della persona. */
function ePersona(l: Chi): boolean {
  const a = parole(l.azienda)
  const n = parole(l.nome)
  // nome e cognome ripetuti: «Mario Rossi Rossi» + «Mario Rossi». «Esempio Tour» dentro al nome resta un'azienda
  if (a.length === 2 && n.length > 2 && a.every((p) => n.includes(p)) && !DITTA.test(l.azienda)) return true
  if (a.length !== 1) return false
  if (n.length > 1 && n.includes(a[0])) return true
  // nome e cognome divisi nei due campi: «Palma» + «Valentin» con la mail palmavalentin@…
  const mail = (l.email || '').toLowerCase().split('@')[0]
  if (n.length === 1 && n[0] !== a[0] && mail.includes(a[0]) && mail.includes(n[0])) return true
  // una parola sola che non c'entra col sito dell'azienda: «Camporese» + «Lucia», info@esempioviaggi.it
  const sito = sitoDi(l, null)
  return n.length === 1 && n[0] !== a[0] && !!sito && !sito.includes(a[0])
}

/** Il nome vero dell'azienda, o vuoto se non si sa. */
export function aziendaVera(l: Chi): string {
  const a = (l.azienda || '').trim()
  if (a && !ePersona(l)) return a
  const s = leggiScheda(l.scheda ?? '')
  return s?.trovata && !s.dubbio ? s.ragione : ''
}

export function titoli(l: Chi): { grande: string; sotto: string; manca: boolean } {
  const nome = (l.nome || '').trim()
  const persona = ePersona(l) && !parole(nome).includes(parole(l.azienda)[0]) ? `${nome} ${l.azienda.trim()}` : nome
  const azienda = aziendaVera(l) || sitoDi(l, null)
  if (!azienda) return { grande: persona || l.telefono || l.email || 'Senza nome', sotto: '', manca: true }
  return { grande: azienda, sotto: persona.toLowerCase() === azienda.toLowerCase() ? '' : persona, manca: false }
}
