// IL CALENDARIO COMANDA (21/12/2026, Dre: strada A). La data delle call non la scrive piu' nessuno a mano nel Desk:
// la leggiamo dal calendario di Dre (funzione desk-call, script scripts/apps-script/desk-call.gs)
// 22/12, Dre: «non c'e' piu' Andrei, solo io e chi fa i progetti; io faccio le call e i progetti». Una vista sola, la sua.
// e la agganciamo al lead tramite la mail dell'invitato. Dallo stesso giro arrivano il codice PS e la cartella su Drive.
// Il Desk non crea, non sposta e non cancella eventi: «Fissa call» apre Google Calendar gia' compilato, l'ultimo click
// resta di Dre.
import { demo, supabase } from '../lib/supabase'
import type { Lead } from './datiLead'
import { giorno, propostaCall } from './regoleChat'
import type { Prenotazione } from './datiPrenotazioni'

export const DRE = 'dramane@studiogalilei.com'

export interface Ospite { email: string; risposta: string }
export interface Call {
  id: string
  inizio: string
  fine: string
  titolo: string
  /** Meet (o Zoom/Cal.com) per collegarsi; vuoto se l'invito non ce l'ha */
  link: string
  /** l'evento in Google Calendar */
  apri: string
  ospiti: Ospite[]
  /** in quali calendari c'e' */
  calendari: string[]
  squadra: string[]
}
export interface Prospect { chiave: string; codice: string; cartella: string; scheda: string; domande: string }
export interface DatiCal { aggiornato: string; call: Call[]; prospect: Prospect[] }

/** Il lead con quello che sa il calendario. `call` e' la prossima call in calendario (anche quella di oggi gia' iniziata). */
export interface LeadPiu extends Lead {
  codice?: string
  cartella?: string
  scheda?: string
  domande?: string
  call?: Call
  /** la data del foglio, quando `data` viene dal calendario */
  dataFoglio?: string
  /** chi e' in uno stato di call: quando Dre si e' segnato di risentirlo, se e' un orario diverso dalla call */
  richiamo?: string
  /** ha prenotato dal sito: con le risposte alle domande veloci (datiPrenotazioni.ts) */
  prenotazione?: Prenotazione
}

const CACHE = 'desk-calendario'
export function calendarioRicordato(): DatiCal | null {
  try { const s = localStorage.getItem(CACHE); return s ? JSON.parse(s) as DatiCal : null } catch { return null }
}

export async function leggiCalendario(): Promise<DatiCal> {
  if (demo) return demoCalendario()
  const { data, error } = await supabase.functions.invoke('desk-call', { body: {} })
  if (error) {
    let perche = ''
    try { perche = (await (error as { context?: Response }).context?.json())?.perche ?? '' } catch { /* niente */ }
    throw new Error(perche || 'Il calendario non risponde. Riprova tra poco.')
  }
  if (!data?.ok) throw new Error(data?.perche || 'Il calendario non risponde.')
  const d: DatiCal = { aggiornato: data.aggiornato, call: data.call ?? [], prospect: data.prospect ?? [] }
  try { localStorage.setItem(CACHE, JSON.stringify(d)) } catch { /* pieno */ }
  return d
}

// ---------- l'aggancio ----------

export const STATI_CALL = ['Call conoscitiva', 'Call offerta'] as const
export const inCall = (l: Lead) => (STATI_CALL as readonly string[]).includes(l.stato)
export const chiaveLead = (l: Pick<Lead, 'email' | 'telefono'>) =>
  (l.email || '').trim().toLowerCase() || ((l.telefono || '').replace(/\D/g, '') ? `tel:${(l.telefono || '').replace(/\D/g, '')}` : '')
const inizioGiorno = (ora: Date) => new Date(ora.getFullYear(), ora.getMonth(), ora.getDate())

/**
 * Aggancia a ogni lead la sua prossima call (da oggi in poi) e il codice PS. Per chi e' in uno stato di call la data
 * della call (`data`) e' quella del calendario: non puo' piu' divergere. La data del foglio resta sempre di Dre: e'
 * quando si e' segnato di risentirlo, e se non e' l'ora della call sta in `richiamo` (22/12: prima il calendario la
 * copriva, e «chiama Marco oggi alle 14 per spostare la call» spariva dalla lista).
 */
export function aggancia(lista: Lead[], cal: DatiCal | null, ora = new Date()): LeadPiu[] {
  if (!cal) return lista
  const oggi = inizioGiorno(ora).getTime()
  const prossime = cal.call.filter((c) => new Date(c.fine).getTime() >= oggi)
  const pros = new Map(cal.prospect.map((p) => [p.chiave, p]))
  return lista.map((l) => {
    const email = (l.email || '').trim().toLowerCase()
    const call = email ? prossime.find((c) => c.ospiti.some((o) => o.email === email)) : undefined
    const p = pros.get(chiaveLead(l))
    const piu: LeadPiu = { ...l, codice: p?.codice, cartella: p?.cartella, scheda: p?.scheda, domande: p?.domande, call }
    if (call && inCall(l)) Object.assign(piu, { data: call.inizio, link: call.link || l.link, calendario: true, dataFoglio: l.data, richiamo: segnatoDaDre(l, call) ? l.data : undefined })
    return piu
  })
}

// non e' un promemoria se e' l'ora della call (la scrive «Imposta call») o quella di arrivo (la mette il foglio da solo)
function segnatoDaDre(l: Lead, call: Call): boolean {
  const t = l.data ? new Date(l.data).getTime() : NaN
  if (isNaN(t)) return false
  const vicino = (iso: string) => !!iso && Math.abs(new Date(iso).getTime() - t) < 60_000
  return !vicino(call.inizio) && !vicino(l.arrivato)
}

/**
 * Il prossimo momento in cui il lead serve a Dre, quello che mette in ordine la lista: il suo promemoria o la call,
 * quello che viene prima. Un promemoria passato resta li' finche' non lo sposta o lo toglie (come per tutti gli altri
 * lead); se la call e' gia' finita vale il promemoria.
 */
export function prossimaData(l: LeadPiu, ora = new Date()): string {
  if (!l.richiamo || !l.call) return l.data
  const finita = new Date(l.call.fine) < ora
  return finita || new Date(l.richiamo) < new Date(l.call.inizio) ? l.richiamo : l.data
}

/** Le call in calendario (con almeno un esterno) di oggi e dei prossimi 7 giorni. */
export function callDellaSettimana(cal: DatiCal | null, ora = new Date()): { oggi: Call[]; settimana: Call[] } {
  if (!cal) return { oggi: [], settimana: [] }
  const g0 = inizioGiorno(ora).getTime()
  const g1 = g0 + 86_400_000
  const g7 = g0 + 8 * 86_400_000
  return {
    oggi: cal.call.filter((c) => { const t = new Date(c.inizio).getTime(); return t >= g0 && t < g1 }),
    settimana: cal.call.filter((c) => { const t = new Date(c.inizio).getTime(); return t >= g1 && t < g7 }),
  }
}

const hhmm = (d: Date) => d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })

/** Il prossimo passo, sempre: una riga breve. `manca` = va sistemato (niente invito, niente data). */
export function prossimoPasso(l: LeadPiu, calPronto: boolean, ora = new Date()): { testo: string; manca: boolean } {
  if (l.stato === 'Vinto') return { testo: 'Cliente', manca: false }
  if (l.stato === 'Perso') return { testo: 'Chiuso', manca: false }
  if (l.call) {
    const d = new Date(l.call.inizio)
    const testo = `Call ${giorno(d, ora)} ${hhmm(d)}`
    // chi e' da richiamare prima della call (per esempio per spostarla): il passo e' la chiamata, la call si vede accanto
    if (!inCall(l) && l.data && new Date(l.data) < d) {
      const prima = new Date(l.data)
      return { testo: `Chiamare ${giorno(prima, ora)} ${hhmm(prima)} · ${testo.charAt(0).toLowerCase()}${testo.slice(1)}`, manca: false }
    }
    return { testo, manca: false }
  }
  if (inCall(l) && calPronto) return { testo: 'Da fissare: nessun invito in calendario', manca: true }
  const d = l.data ? new Date(l.data) : null
  const quando = d ? ` ${giorno(d, ora)} ${hhmm(d)}` : ''
  if (!d) return { testo: 'Manca il prossimo passo', manca: true }
  if (l.stato === 'Offerte da preparare') return { testo: `Offerte entro${quando}`, manca: false }
  if (l.stato === 'Follow-up') return { testo: `Risentire${quando}`, manca: false }
  if (inCall(l)) return { testo: `Call${quando} (dal foglio)`, manca: false }
  return { testo: `Chiamare${quando}`, manca: false }
}

/** Ricerca per codice (PS03, ps3, 3) o per nome, azienda, mail, telefono. */
export function trova(l: LeadPiu, q: string): boolean {
  const t = q.trim().toLowerCase()
  if (!t) return true
  const ps = t.match(/^(?:ps)?\s*0*(\d{1,3})$/)
  if (ps && l.codice) return Number(l.codice.slice(2)) === Number(ps[1])
  return [l.codice, l.nome, l.azienda, l.email, l.telefono].some((x) => (x || '').toLowerCase().includes(t))
}

// ---------- le liste della vista (Squadra.tsx) ----------

const fineOggi = (ora: Date) => new Date(ora.getFullYear(), ora.getMonth(), ora.getDate() + 1).getTime()

export function daChiamareOggi(lista: LeadPiu[], ora = new Date()): LeadPiu[] {
  return lista.filter((l) => ['Da chiamare', 'Non risponde', 'Follow-up'].includes(l.stato) && (!l.data || new Date(l.data).getTime() < fineOggi(ora)))
}

export function daFissare(lista: LeadPiu[], cal: boolean): LeadPiu[] {
  return cal ? lista.filter((l) => (l.stato === 'Call conoscitiva' || l.stato === 'Call offerta') && !l.call) : []
}

export function firmeInSospeso(lista: LeadPiu[]): LeadPiu[] {
  // assunto (21/12): «Follow-up» e' il passo dopo la call offerta per chi non ha ancora firmato; chi ha gia' un
  // motivo di perdita segnato non sta aspettando di firmare
  return lista.filter((l) => l.stato === 'Follow-up' && !l.perso)
}

// ---------- «Fissa call»: Google Calendar gia' compilato ----------

const perGoogle = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}00`
}

/** Titolo e testo dell'invito. Il testo lo legge anche il lead: dentro solo cose per lui, niente note interne. */
export function invito(l: LeadPiu): { titolo: string; testo: string } {
  const chi = l.nome || l.azienda || 'Lead'
  const offerta = l.stato === 'Call offerta' || l.stato === 'Offerte da preparare'
  const titolo = offerta ? `${chi} e Studio Galilei, le proposte` : `${chi} e Studio Galilei, prima ora di analisi`
  const testo = offerta
    ? 'Come d\'accordo, in questa call le presentiamo le due proposte su misura per voi. Se l\'orario non le va bene, risponda pure a questo invito.'
    : 'Come anticipato, fissiamo la call per capire come lavorate oggi e dove il gestionale vi può far risparmiare tempo. Dura un\'ora ed è offerta da Studio Galilei. Se l\'orario non le va bene, risponda pure a questo invito.'
  return { titolo, testo: `${testo}\n\nDramane Yigo, Studio Galilei` }
}

/** Il link che apre Google Calendar (account di Dre) con titolo, il lead invitato, Meet e l'orario proposto. */
export function linkFissaCall(l: LeadPiu, ora = new Date()): string {
  const { titolo, testo } = invito(l)
  const inizio = l.data && new Date(l.data) > ora ? new Date(l.data) : propostaCall(ora)
  const fine = new Date(inizio.getTime() + 3_600_000)
  const q = new URLSearchParams({
    text: titolo,
    details: testo,
    dates: `${perGoogle(inizio)}/${perGoogle(fine)}`,
    ctz: 'Europe/Rome',
    add: l.email || '',
    vcon: 'meet',
    authuser: DRE,
  })
  return `https://calendar.google.com/calendar/u/0/r/eventedit?${q.toString()}`
}

/** Il link di Granola, se qualcuno l'ha incollato nella nota del lead. */
export function linkGranola(l: Lead): string {
  return (l.note || '').match(/https:\/\/[^\s]*granola[^\s]*/i)?.[0] ?? ''
}

// ---------- demo ----------

function demoCalendario(): Promise<DatiCal> {
  const tra = (ms: number) => new Date(Date.now() + ms).toISOString()
  const alle = (g: number, h: number) => { const d = new Date(); d.setDate(d.getDate() + g); d.setHours(h, 0, 0, 0); return d.toISOString() }
  const ev = (id: string, email: string, inizio: string, titolo: string): Call => ({
    id, inizio, fine: new Date(new Date(inizio).getTime() + 3_600_000).toISOString(), titolo, link: 'https://meet.google.com/abc-defg-hij',
    apri: 'https://calendar.google.com/', ospiti: [{ email, risposta: 'accepted' }], calendari: [DRE], squadra: [DRE],
  })
  return new Promise((r) => setTimeout(() => r({
    aggiornato: new Date().toISOString(),
    call: [
      ev('e1', 'c@esempio.it', tra(90 * 60_000), 'Paolo Esempio e Studio Galilei, prima ora di analisi'),
      ev('e2', 'h@esempio.it', alle(2, 15), 'Elena Esempio e Studio Galilei, prima ora di analisi'),
      ev('e3', 'z@esempio.it', alle(3, 11), 'Zeno Esempio e Studio Galilei, prima ora di analisi'),
    ],
    prospect: ['a@esempio.it', 'b@esempio.it', 'c@esempio.it', 'h@esempio.it', 'd@esempio.it', 'e@esempio.it', 'tel:393330000001', 'g@esempio.it']
      .map((chiave, i) => ({ chiave, codice: `PS${String(i + 1).padStart(2, '0')}`, cartella: 'https://drive.google.com/', scheda: 'Esempio Viaggi S.r.l., Paese di Esempio, dal 2012, 6 dipendenti. P.IVA 00000000000.\nTour di gruppo in pullman e gite scolastiche (esempio della demo).\n2024: fatturato 1,2 milioni, utile 40 mila.\nFonte: aziende.it', domande: 'Esempio della demo: come gestite oggi i preventivi?' })),
  }), 300))
}

// ---------- Imposta call (22/12, Dre) ----------
// «Imposta call» nella scheda del lead: scelgo il tipo, il giorno e l'ora, premo, e al lead arriva l'invito Google
// Calendar con il link Meet (lo crea lo script, a nome di Dre). Nomi puliti, da dire anche a un cliente di un anno.

export type TipoCall = 'conoscitiva' | 'proposta' | 'allineamento' | 'firma'
export const TIPI_CALL: Array<{ tipo: TipoCall; nome: string; minuti: number; stato?: Lead['stato'] }> = [
  { tipo: 'conoscitiva', nome: 'Call conoscitiva', minuti: 60, stato: 'Call conoscitiva' },
  { tipo: 'proposta', nome: 'Presentazione proposta', minuti: 60, stato: 'Call offerta' },
  { tipo: 'allineamento', nome: 'Call di allineamento', minuti: 30 },
  { tipo: 'firma', nome: 'Firma contratto', minuti: 30 },
]

/** Il testo dell'invito: lo legge il lead, quindi niente note interne. Del lei, firmato da Dre. */
export function testoInvito(tipo: TipoCall, l: Pick<Lead, 'nome'>): string {
  const nome = (l.nome || '').trim().split(/\s+/)[0]
  const saluto = nome ? `Buongiorno ${nome.charAt(0).toUpperCase()}${nome.slice(1).toLowerCase()},` : 'Buongiorno,'
  const corpo: Record<TipoCall, string> = {
    conoscitiva: 'come anticipato, in questa call capiamo insieme come lavorate oggi e dove possiamo farvi risparmiare tempo. Dura un\'ora ed è offerta da Studio Galilei.',
    proposta: 'come d\'accordo, in questa call le presento la proposta su misura per voi.',
    allineamento: 'ci sentiamo per fare il punto insieme e decidere i prossimi passi.',
    firma: 'ci sentiamo per rivedere insieme il contratto e chiudere gli ultimi dettagli.',
  }
  return `${saluto} ${corpo[tipo]} Il link per collegarsi è in questo invito. Se l'orario non le va bene, risponda pure qui e lo spostiamo.\n\nDramane Yigo, Studio Galilei`
}

export interface CallImpostata { link: string; apri: string; inizio: string }

export async function impostaCall(l: LeadPiu, tipo: TipoCall, inizio: Date): Promise<CallImpostata> {
  const t = TIPI_CALL.find((x) => x.tipo === tipo)!
  if (demo) {
    await new Promise((r) => setTimeout(r, 500))
    return { link: 'https://meet.google.com/esempio', apri: '', inizio: inizio.toISOString() }
  }
  const { data, error } = await supabase.functions.invoke('desk-call', {
    body: { azione: 'imposta', tipo, minuti: t.minuti, email: l.email, nome: l.nome, inizio: inizio.toISOString(), descrizione: testoInvito(tipo, l) },
  })
  if (error) {
    let perche = ''
    try { perche = (await (error as { context?: Response }).context?.json())?.perche ?? '' } catch { /* niente */ }
    throw new Error(perche || 'Non sono riuscito a impostare la call. Controlla su Google Calendar prima di riprovare.')
  }
  if (!data?.ok) throw new Error(data?.perche || 'Non sono riuscito a impostare la call.')
  return { link: data.link ?? '', apri: data.apri ?? '', inizio: data.inizio ?? inizio.toISOString() }
}

// ---------- le call senza lead (22/12) ----------
// Dre: «c'e' una call adesso, ma il lead sul Desk non lo vedo». Una call prenotata fuori dal modulo (Cal.com, a mano,
// da un collega) non crea la riga nel foglio, e il Desk mostrava solo i lead del foglio: la call spariva. Qui si
// trovano le call di oggi (anche finite: il lead serve per il seguito) e dei prossimi 7 giorni con un ospite esterno che nel foglio non c'e'; il Desk le aggiunge.
export interface CallSenzaLead { call: Call; email: string; nome: string; stato: 'Call conoscitiva' | 'Call offerta' }

// 23/12: chi prenota da solo arriva con altri titoli: Cal.com «Prima ora di analisi between Dramane yigo and Mario Rossi»,
// la pagina di Google «StudioGalilei - Chiamata conoscitiva (Mario Rossi)». Nessuno dei due passava.
const DI_LAVORO = /studio\s*galilei|ora di analisi between/i
const E_UNA_CALL = /call|chiamata conoscitiva|ora di analisi|allineamento|demo|offerta/i
// il team che prova una prenotazione dalla mail personale non e' un lead
const TEAM = /^(carlo durigon|lorenzo fornasier|okay s[oö]zen|dramane yigo|giacomo facchin)$/i

/** Il nome dell'ospite dal titolo dell'invito («Mario Rossi e Studio Galilei, call…», «Studio Galilei - Mario Rossi - …»). */
export function nomeDaTitolo(titolo: string, email: string): string {
  const t = titolo.trim()
  const online = t.match(/ora di analisi between .+? and (.+)$/i)?.[1] ?? t.match(/chiamata conoscitiva\s*\((.+)\)\s*$/i)?.[1]
  if (online) return online.trim()
  const a = t.match(/^(.+?)\s+e\s+Studio Galilei\b/i)?.[1] ?? t.match(/^Studio Galilei\s*[-–:]\s*(.+?)\s*[-–:,]/i)?.[1]
  if (a && !DI_LAVORO.test(a)) return a.trim()
  return email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\d+/g, '').trim()
}

export function callSenzaLead(cal: DatiCal | null, lista: Pick<Lead, 'email'>[], ora = new Date()): CallSenzaLead[] {
  if (!cal) return []
  const note = new Set(lista.map((l) => (l.email || '').trim().toLowerCase()).filter(Boolean))
  const da = inizioGiorno(ora).getTime()
  const a = da + 8 * 86_400_000
  const out: CallSenzaLead[] = []
  for (const c of cal.call) {
    const t = new Date(c.inizio).getTime()
    if (t < da || t >= a) continue
    if (!DI_LAVORO.test(c.titolo) || !E_UNA_CALL.test(c.titolo)) continue
    const esterni = c.ospiti.map((o) => o.email.trim().toLowerCase()).filter((e) => e && !e.endsWith('@studiogalilei.com'))
    if (!esterni.length || esterni.some((e) => note.has(e))) continue
    const email = esterni[0]
    const nome = nomeDaTitolo(c.titolo, email)
    if (TEAM.test(nome) || out.some((x) => x.email === email)) continue
    out.push({ call: c, email, nome, stato: /offerta/i.test(c.titolo) ? 'Call offerta' : 'Call conoscitiva' })
  }
  return out
}
