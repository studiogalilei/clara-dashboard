// IL CALENDARIO COMANDA (21/12/2026, Dre: strada A). La data delle call non la scrive piu' nessuno a mano nel Desk:
// la leggiamo dal calendario di Dre (funzione desk-call, script scripts/apps-script/desk-call.gs)
// 22/12, Dre: «non c'e' piu' Andrei, solo io e chi fa i progetti; io faccio le call e i progetti». Una vista sola, la sua.
// e la agganciamo al lead tramite la mail dell'invitato. Dallo stesso giro arrivano il codice PS e la cartella su Drive.
// Il Desk crea, sposta e annulla le call solo dai tasti della scheda (LaCall.tsx): e' il clic di Dre a decidere.
import { demo, supabase } from '../lib/supabase'
import type { Lead } from './datiLead'
import { propostaCall } from './regoleChat'
import { titoli } from './nomi'
import type { Prenotazione } from './datiPrenotazioni'
import { inArrivo } from '../../supabase/functions/desk-avvisi/giornata.ts'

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

/** Il lead con quello che sa il calendario. `call` e' la prossima call in calendario (fino a mezz'ora dopo la fine). */
export interface LeadPiu extends Lead {
  codice?: string
  cartella?: string
  scheda?: string
  domande?: string
  call?: Call
  /** le altre call in arrivo dello stesso lead: di solito nessuna */
  altre?: Call[]
  /** l'ultima call gia' passata (il calendario si legge fino a 7 giorni indietro) */
  fatta?: string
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

/**
 * Aggancia a ogni lead la sua prossima call e il codice PS. Per chi e' in uno stato di call la data
 * della call (`data`) e' quella del calendario: non puo' piu' divergere. La data del foglio resta sempre di Dre: e'
 * quando si e' segnato di risentirlo, e se non e' l'ora della call sta in `richiamo` (22/12: prima il calendario la
 * copriva, e «chiama Marco oggi alle 14 per spostare la call» spariva dalla lista).
 */
export function aggancia(lista: Lead[], cal: DatiCal | null, ora = new Date()): LeadPiu[] {
  if (!cal) return lista
  const prossime = cal.call.filter((c) => inArrivo(c, ora))
  const pros = new Map(cal.prospect.map((p) => [p.chiave, p]))
  return lista.map((l) => {
    const email = (l.email || '').trim().toLowerCase()
    const [call, ...altre] = email ? prossime.filter((c) => c.ospiti.some((o) => o.email === email)) : []
    const p = pros.get(chiaveLead(l))
    const piu: LeadPiu = { ...l, codice: p?.codice, cartella: p?.cartella, scheda: p?.scheda, domande: p?.domande, call, altre,
      fatta: email ? cal.call.filter((c) => !inArrivo(c, ora) && c.ospiti.some((o) => o.email === email)).at(-1)?.inizio : undefined }
    if (call && inCall(l)) Object.assign(piu, { data: call.inizio, link: call.link || l.link, dataFoglio: l.data, richiamo: segnatoDaDre(l, call) ? l.data : undefined })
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

/** Ricerca per nome, azienda, mail, telefono. */
export function trova(l: LeadPiu, q: string): boolean {
  const t = q.trim().toLowerCase()
  if (!t) return true
  return [titoli(l).grande, l.nome, l.azienda, l.email, l.telefono].some((x) => (x || '').toLowerCase().includes(t))
}

/** L'ha prenotata lui, dal sito o dal link del calendario: l'invito lo scrive Cal.com con questo titolo. */
export const daSolo = (c: Call) => /ora di analisi between|chiamata conoscitiva\s*\(/i.test(c.titolo)
/** Come si chiama la call nel Desk, qualunque titolo abbia l'invito. */
export const nomeCall = (c: Call) => /propost|offert/i.test(c.titolo) ? 'Presentazione proposta' : /allineamento/i.test(c.titolo) ? 'Call di allineamento' : /firma|contratto/i.test(c.titolo) ? 'Firma contratto' : 'Call conoscitiva'

export function daFissare(lista: LeadPiu[], cal: boolean): LeadPiu[] {
  return cal ? lista.filter((l) => (l.stato === 'Call conoscitiva' || l.stato === 'Call offerta') && !l.call) : []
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

let DEMO_CALL: Call[] | undefined
function demoCalendario(): Promise<DatiCal> {
  const tra = (ms: number) => new Date(Date.now() + ms).toISOString()
  const alle = (g: number, h: number) => { const d = new Date(); d.setDate(d.getDate() + g); d.setHours(h, 0, 0, 0); return d.toISOString() }
  const ev = (id: string, email: string, inizio: string, titolo: string): Call => ({
    id, inizio, fine: new Date(new Date(inizio).getTime() + 3_600_000).toISOString(), titolo, link: 'https://meet.google.com/abc-defg-hij',
    apri: 'https://calendar.google.com/', ospiti: [{ email, risposta: 'accepted' }], calendari: [DRE], squadra: [DRE],
  })
  return new Promise((r) => setTimeout(() => r({
    aggiornato: new Date().toISOString(),
    call: [...(DEMO_CALL ??= [
      ev('e1', 'c@esempio.it', tra(90 * 60_000), 'Prima ora di analisi between Dramane yigo and Paolo Esempio'),
      ev('e2', 'h@esempio.it', alle(2, 15), 'Elena Esempio e Studio Galilei, prima ora di analisi'),
      ev('e3', 'z@esempio.it', alle(3, 11), 'Zeno Esempio e Studio Galilei, prima ora di analisi'),
      // due call per lo stesso lead: il caso del 23/12
      ev('e4', 'h@esempio.it', alle(3, 11), 'Call conoscitiva · Studio Galilei'),
    ])].sort((x, y) => x.inizio.localeCompare(y.inizio)),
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

async function chiediCall(corpo: Record<string, unknown>): Promise<{ id?: string; link?: string; apri?: string; inizio?: string; come?: string; resta?: boolean }> {
  const { data, error } = await supabase.functions.invoke('desk-call', { body: corpo })
  if (error) {
    let perche = ''
    try { perche = (await (error as { context?: Response }).context?.json())?.perche ?? '' } catch { /* niente */ }
    throw new Error(perche || 'Il calendario non ha risposto. Guarda su Google Calendar com’è rimasta la call prima di riprovare.')
  }
  if (!data?.ok) throw new Error(data?.perche || 'Il calendario non ha accettato.')
  return data
}

export interface CallImpostata { id: string; link: string; apri: string; inizio: string }

export async function impostaCall(l: LeadPiu, tipo: TipoCall, inizio: Date): Promise<CallImpostata> {
  const t = TIPI_CALL.find((x) => x.tipo === tipo)!
  if (demo) {
    await new Promise((r) => setTimeout(r, 500))
    const c: Call = { id: `demo-${Date.now()}`, inizio: inizio.toISOString(), fine: new Date(inizio.getTime() + t.minuti * 60_000).toISOString(), titolo: `${t.nome} · Studio Galilei`, link: 'https://meet.google.com/esempio', apri: 'https://calendar.google.com/', ospiti: [{ email: l.email, risposta: '' }], calendari: [DRE], squadra: [] }
    DEMO_CALL = [...(DEMO_CALL ?? []), c]
    return { id: c.id, link: c.link, apri: c.apri, inizio: c.inizio }
  }
  const data = await chiediCall({ azione: 'imposta', tipo, minuti: t.minuti, email: l.email, nome: l.nome, inizio: inizio.toISOString(), descrizione: testoInvito(tipo, l) })
  return { id: data.id ?? `nuova-${inizio.toISOString()}`, link: data.link ?? '', apri: data.apri ?? '', inizio: data.inizio ?? inizio.toISOString() }
}

// ---------- Sposta e Annulla (23/12, Dre: «permettimi di riprogrammare le call») ----------

export interface CallSpostata { inizio: string; /** Cal.com non aveva quell'orario: e' partito un invito nuovo */ nuova: boolean; /** quella vecchia e' ancora in calendario */ resta: boolean }

export async function spostaCall(l: LeadPiu, c: Call, inizio: Date): Promise<CallSpostata> {
  if (demo) {
    await new Promise((r) => setTimeout(r, 500))
    DEMO_CALL = DEMO_CALL?.map((x) => (x.id === c.id ? { ...x, inizio: inizio.toISOString(), fine: new Date(inizio.getTime() + 3_600_000).toISOString() } : x))
    return { inizio: inizio.toISOString(), nuova: false, resta: false }
  }
  const tipo = TIPI_CALL.find((x) => x.nome === nomeCall(c))?.tipo ?? 'conoscitiva'
  const minuti = Math.round((new Date(c.fine).getTime() - new Date(c.inizio).getTime()) / 60_000)
  const d = await chiediCall({ azione: 'sposta', id: c.id, email: l.email, nome: l.nome, inizio: inizio.toISOString(), tipo, minuti, descrizione: testoInvito(tipo, l) })
  return { inizio: d.inizio ?? inizio.toISOString(), nuova: d.come === 'nuova', resta: !!d.resta }
}

/** `adesso` e' la data che va nel foglio, se il lead resta senza call: serve a non far partire notifiche su quell'ora. */
export async function annullaCall(l: LeadPiu, c: Call, adesso?: string): Promise<void> {
  if (demo) { await new Promise((r) => setTimeout(r, 500)); DEMO_CALL = DEMO_CALL?.filter((x) => x.id !== c.id); return }
  await chiediCall({ azione: 'annulla', id: c.id, email: l.email, ...(adesso ? { lead: l.id, adesso } : {}) })
}
