// La scheda cliente del lead (22/12): quello che si sa gia' (foglio, ricerca di desk-aziende) messo in ordine, piu' le
// info aggiunte a mano da Dre (schema_v139, desk_lead_info). Nel repository pubblico niente dati veri: solo il codice.
import { demo, supabase } from '../lib/supabase'
import type { Lead } from './datiLead'

export interface Voce { etichetta: string; valore: string }

// ---------- gli altri referenti (23/12, Dre: «la possibilita' di mettere altri referenti, quindi la mail») ----------
// Stanno tra le info del lead come una riga «Nome, mail», cosi' arrivano anche nel progetto condiviso senza altro codice.
export const REFERENTE = 'Altro referente'
export const mailValida = (t: string) => /^[^\s@,<>()]+@[^\s@,<>()]+\.[^\s@,<>().]{2,}$/.test(t.trim())
export const voceReferente = (nome: string, email: string): Voce => ({ etichetta: REFERENTE, valore: [nome.replace(/\s+/g, ' ').trim(), email.trim().toLowerCase()].filter(Boolean).join(', ') })
export function leggiReferente(v: Voce): { nome: string; email: string } {
  const i = v.valore.lastIndexOf(', ')
  const coda = v.valore.slice(i + 1).trim()
  return mailValida(coda) ? { nome: i < 0 ? '' : v.valore.slice(0, i), email: coda } : { nome: v.valore, email: '' }
}

const DEMO = 'desk-lead-info-demo'
const leggiDemo = (): Record<string, Voce[]> => { try { return JSON.parse(localStorage.getItem(DEMO) || '{}') } catch { return {} } }

export async function leggiInfo(lead: string): Promise<Voce[]> {
  if (demo) return leggiDemo()[lead] ?? []
  const { data, error } = await supabase.from('desk_lead_info').select('voci').eq('lead', lead).maybeSingle()
  if (error) throw new Error('Le info in più non si leggono adesso.')
  return (data?.voci ?? []) as Voce[]
}

export async function salvaInfo(lead: string, voci: Voce[]): Promise<void> {
  if (demo) { const t = leggiDemo(); t[lead] = voci; localStorage.setItem(DEMO, JSON.stringify(t)); return }
  const { error } = await supabase.from('desk_lead_info').upsert({ lead, voci, aggiornato_il: new Date().toISOString() })
  if (error) throw new Error('Non ho salvato: riprova tra poco.')
}

// ---------- la ricerca di desk-aziende, riga per riga ----------
// Il testo e' fatto da formatta() in supabase/functions/desk-aziende/aziende.ts:
// «Ragione sociale, Citta', dal 2010, 19 dipendenti. P.IVA 0123.» / cosa fanno / bilancio / «Da confermare…» / «Sito: x» / «Fonte: x»
export interface Azienda {
  trovata: boolean; ragione: string; citta: string; dal: string; dipendenti: string; piva: string
  cosa: string; bilancio: string; dubbio: string; sito: string; fonte: string
}

export function leggiScheda(testo: string): Azienda | null {
  const righe = (testo || '').split('\n').map((r) => r.trim()).filter(Boolean)
  if (!righe.length) return null
  const a: Azienda = { trovata: true, ragione: '', citta: '', dal: '', dipendenti: '', piva: '', cosa: '', bilancio: '', dubbio: '', sito: '', fonte: '' }
  const resto: string[] = []
  for (const r of righe) {
    if (r.startsWith('Fonte:')) a.fonte = r.slice(6).trim()
    else if (r.startsWith('Sito:')) a.sito = r.slice(5).trim()
    else if (r.startsWith('Da confermare')) a.dubbio = r
    else resto.push(r)
  }
  if (/^Non ho trovato/.test(resto[0] ?? '')) {
    a.trovata = false
    a.cosa = resto.slice(1).join(' ')
    return a
  }
  const testa = resto.shift() ?? ''
  const piva = testa.match(/P\.IVA\s*(?:IT-?)?\s*([0-9]{11})/i)
  a.piva = piva?.[1] ?? ''
  const pezzi = testa.replace(/\s*P\.IVA.*$/i, '').replace(/\.$/, '').split(', ')
  a.ragione = pezzi.shift() ?? ''
  for (const p of pezzi) {
    if (/^dal \d{4}$/.test(p)) a.dal = p.slice(4)
    else if (/dipendent/.test(p)) a.dipendenti = p.replace(/\s*dipendenti?/, '')
    else if (!a.citta && p !== 'non disponibile') a.citta = p
  }
  const bil = resto.findIndex((r) => /^(\d{4}:|Bilancio|Ditta individuale)/.test(r))
  if (bil >= 0) a.bilancio = resto.splice(bil, 1)[0]
  a.cosa = resto.join(' ')
  return a
}

const POSTA_PERSONALE = /@(gmail|googlemail|hotmail|outlook|live|libero|yahoo|icloud|me|virgilio|alice|tin|tiscali|fastwebnet|email|msn|aol|proton|protonmail)\./i
const pulito = (s: string) => s.trim().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '')

/** Il sito: quello del modulo, se no quello trovato dalla ricerca, se no il dominio di una mail aziendale. */
export function sitoDi(l: Pick<Lead, 'sito' | 'email'>, a: Azienda | null): string {
  if (l.sito.trim()) return pulito(l.sito)
  if (a?.sito) return pulito(a.sito)
  const m = l.email.toLowerCase().match(/@([a-z0-9.-]+\.[a-z]{2,})$/)
  return m && !POSTA_PERSONALE.test(l.email) && !/studiogalilei/.test(m[1]) ? m[1] : ''
}

/** La ricerca di desk-aziende parte solo se c'e' un nome o un dominio (23/12: per chi scrive da Gmail senza azienda la
 *  scheda prometteva una ricerca che non partiva mai). Stessa regola di supabase/functions/desk-aziende. */
export const siPuoCercare = (l: Pick<Lead, 'azienda' | 'sito' | 'email'>) => !!l.azienda.trim() || !!sitoDi(l, null)

/** Gli altri lead con lo stesso numero (ultime 9 cifre) o la stessa email: i doppioni possibili. */
export function doppioniDi<T extends Lead>(l: T, tutti: T[]): T[] {
  const tel = l.telefono.replace(/\D/g, '').slice(-9)
  const mail = l.email.trim().toLowerCase()
  return tutti.filter((x) => x !== l && x.id !== l.id && (
    (tel.length === 9 && x.telefono.replace(/\D/g, '').slice(-9) === tel) ||
    (!!mail && !mail.startsWith('da-completare') && x.email.trim().toLowerCase() === mail)))
}

/** Un lead tolto come doppione: Perso, con la nota che comincia per «Doppione». Non si mostra piu' da nessuna parte. */
export const eDoppione = (l: Pick<Lead, 'stato' | 'note'>) => l.stato === 'Perso' && /^Doppione/i.test(l.note)

// ---------- le call di Granola ----------
const GRANOLA = /https:\/\/[^\s]*granola[^\s]*/gi
/** Tutti i link di Granola del lead: quelli nella nota del foglio e quelli aggiunti nella scheda, senza ripetizioni. */
export function linkGranolaTutti(note: string, voci: Voce[]): string[] {
  return [...new Set([...(note.match(GRANOLA) ?? []), ...voci.flatMap((v) => v.valore.match(GRANOLA) ?? [])])]
}

/** La scheda in testo semplice, per il progetto condiviso con chi lavora al cliente. */
export function testoScheda(l: Pick<Lead, 'nome' | 'azienda' | 'telefono' | 'email' | 'sito' | 'note'>, a: Azienda | null, voci: Voce[]): string {
  const dove = a ? [a.citta, a.dal && `dal ${a.dal}`, a.dipendenti && `${a.dipendenti} dipendenti`].filter(Boolean).join(', ') : ''
  const granola = linkGranolaTutti(l.note, voci)
  const righe: Array<[string, string | undefined]> = [
    ['Referente', l.nome], ['Azienda', (a?.trovata && a.ragione) || l.azienda], ['Sito', sitoDi(l, a)], ['Dove', dove],
    ['P.IVA', a?.piva], ['Cosa fanno', a?.cosa], ['Bilancio', a?.bilancio],
    ...voci.filter((v) => !/granola/i.test(v.valore)).map((v): [string, string] => [v.etichetta, v.valore]),
    ...granola.map((g, i): [string, string] => [granola.length > 1 ? `Call Granola ${i + 1}` : 'Call Granola', g]),
  ]
  return righe.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n')
}
