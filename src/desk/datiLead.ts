// I LEAD DELLA LANDING TOURIS (8/12/2026). La fonte e' il foglio Google «Lead Touris», condiviso con Carlo e Giacomo:
// il Desk lo legge e lo scrive passando dalla funzione lead-touris (che controlla l'account e tiene la chiave).
// Ogni risposta del foglio e' la lista intera, gia' in ordine: il Desk la mostra cosi' com'e'.
import { demo, supabase } from '../lib/supabase'
import { numeroWhatsapp } from './regoleChat'

// 9/12, Dre: gli stati sono i passi del funnel Touris (contatto, call conoscitiva, 48 ore per le due offerte, call offerta,
// follow-up per chi non firma). Non risponde e Perso sono le uscite.
export const STATI = ['Da chiamare', 'Call conoscitiva', 'Offerte da preparare', 'Call offerta', 'Follow-up', 'Vinto', 'Non risponde', 'Perso'] as const
export const USCITE = ['Non risponde', 'Perso'] as const
export const CHI = ['Dre', 'Carlo', 'Giacomo'] as const
export const PERSO = ['Prezzo', 'Non è il momento', 'Ha già un gestionale', 'Troppo piccolo', 'Mai risposto', 'Non qualificato', 'Altro'] as const
export const ORIGINI = ['LinkedIn', 'WhatsApp', 'Telefono', 'Passaparola', 'Altro'] as const

export type Stato = typeof STATI[number]

export interface Lead {
  id: string
  arrivato: string
  nome: string
  azienda: string
  sito: string
  email: string
  telefono: string
  stato: Stato | ''
  data: string
  chi: string
  note: string
  perso: string
  da_dove: string
  calendario: boolean
  partenze: string
  problema: string
  /** 10/12: il link per collegarsi alla call fissata (Meet o Cal.com), letto dal calendario; vuoto se non c'e' */
  link?: string
}

export interface Campi { stato?: Stato; data?: string; chi?: string; note?: string; perso?: string }
export interface Nuovo { nome: string; azienda: string; telefono: string; email: string; da_dove: string; note: string }

const CACHE = 'desk-lead-touris'

/** L'ultima lista vista: il Desk si apre subito con quella, poi arriva quella fresca. */
export function ricordata(): Lead[] | null {
  try { const s = localStorage.getItem(CACHE); return s ? JSON.parse(s) as Lead[] : null } catch { return null }
}

async function chiedi(corpo: Record<string, unknown>): Promise<Lead[]> {
  if (demo) return demoChiedi(corpo)
  const { data, error } = await supabase.functions.invoke('lead-touris', { body: corpo })
  if (error) {
    let perche = ''
    try { perche = (await (error as { context?: Response }).context?.json())?.perche ?? '' } catch { /* niente */ }
    throw new Error(perche || 'Il foglio non risponde. Riprova tra poco.')
  }
  if (!data?.ok) throw new Error(data?.perche || 'Il foglio non ha salvato.')
  const lista = (data.lead ?? []) as Lead[]
  try { localStorage.setItem(CACHE, JSON.stringify(lista)) } catch { /* pieno: pazienza */ }
  return lista
}

export const leggiLead = () => chiedi({ azione: 'lista' })
export const aggiornaLead = (id: string, campi: Campi) => chiedi({ azione: 'aggiorna', id, campi })
export const nuovoLead = (n: Nuovo) => chiedi({ azione: 'nuovo', ...n })

// ---------- conti che servono alla vista ----------

export const chiuso = (l: Lead) => l.stato === 'Vinto' || l.stato === 'Perso'
export const cifre = (t: string) => t.replace(/\D/g, '')
export const whatsapp = (t: string) => `https://wa.me/${numeroWhatsapp(t)}`

/** Stesso ordine del foglio: per Data, chi non ce l'ha in fondo. */
export function ordina(lista: Lead[]): Lead[] {
  const t = (l: Lead) => (l.data ? new Date(l.data).getTime() : Infinity)
  return [...lista].sort((a, b) => Number(chiuso(a)) - Number(chiuso(b)) || t(a) - t(b))
}

export type Gruppo = 'Adesso' | 'Oggi' | 'Domani' | 'Più avanti' | 'Senza data'

export function gruppo(l: Lead, ora = new Date()): Gruppo {
  if (!l.data) return 'Senza data'
  const d = new Date(l.data)
  if (d <= ora) return 'Adesso'
  const giorno = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diff = Math.round((giorno(d) - giorno(ora)) / 86_400_000)
  return diff === 0 ? 'Oggi' : diff === 1 ? 'Domani' : 'Più avanti'
}

/** «15:00», o «7/12, 15:00» per quello rimasto indietro da un altro giorno. */
export function quando(l: Lead, ora = new Date()): { testo: string; ritardo: boolean } {
  if (!l.data) return { testo: '', ritardo: false }
  const d = new Date(l.data)
  const hhmm = d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
  const g = gruppo(l, ora)
  // rimasto indietro: sta in Oggi, con l'ora (e il giorno, se non e' di oggi), senza allarmi
  if (g === 'Adesso' && d.toDateString() !== ora.toDateString()) return { testo: `${d.getDate()}/${String(d.getMonth() + 1).padStart(2, '0')}, ${hhmm}`, ritardo: false }
  // il giorno sta gia' nel titolo del gruppo («giovedì 10/12»): sulla carta basta l'ora
  return { testo: hhmm, ritardo: false }
}

/** «Gio 24 dicembre, 11:00». */
export const giornoOra = (iso: string) => {
  const d = new Date(iso)
  const g = d.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'long' })
  return `${g.charAt(0).toUpperCase()}${g.slice(1)}, ${d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}`
}

/** Per l'input type=datetime-local: «2026-12-10T16:00» nell'ora di chi guarda. */
export function perInput(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

// ---------- demo ----------

const alle = (giorni: number, h: number, m = 0) => { const d = new Date(); d.setDate(d.getDate() + giorni); d.setHours(h, m, 0, 0); return d.toISOString() }
const finto = (id: string, nome: string, azienda: string, stato: Stato, data: string, extra: Partial<Lead> = {}): Lead => ({
  id, arrivato: alle(-1, 9), nome, azienda, sito: '', email: id, telefono: `+39 333 ${String(1000000 + [...id].reduce((t, c) => t * 7 + c.charCodeAt(0), 0) % 9000000)}`, stato, data, chi: '', note: '',
  perso: '', da_dove: 'Lookalike, esempio', calendario: false, partenze: '20-50', problema: 'Esempio della demo: preventivi a mano su Excel.', ...extra,
})
let DEMO: Lead[] = [
  finto('a@esempio.it', 'Mario Esempio', 'Esempio Viaggi', 'Da chiamare', alle(0, -3 + new Date().getHours()), { arrivato: alle(0, -3 + new Date().getHours()), telefono: '+39 333 111 2222' }),
  finto('b@esempio.it', 'Laura Esempio con un nome molto lungo', 'Tour Operator Esempio Srl con ragione sociale lunga', 'Non risponde', alle(-2, 10), { note: 'Richiamare dopo le 17.' }),
  finto('c@esempio.it', 'Paolo Esempio', 'Esempio Bus', 'Call conoscitiva', new Date(Date.now() + 90 * 60_000).toISOString(), { calendario: true, chi: 'Dre', link: 'https://meet.google.com/abc-defg-hij' }),
  finto('h@esempio.it', 'Elena Esempio', 'Esempio Escursioni', 'Call conoscitiva', alle(3, 10), { chi: 'Dre', link: 'https://meet.google.com/klm-nopq-rst' }),
  finto('d@esempio.it', 'Anna Esempio', 'Esempio Travel', 'Call offerta', alle(1, 11), { chi: 'Carlo' }),
  finto('e@esempio.it', 'Luca Esempio', 'Esempio Gite', 'Follow-up', alle(4, 9, 30), { chi: 'Giacomo' }),
  finto('tel:393330000001', 'Giorgio Esempio', '', 'Da chiamare', '', { email: '', da_dove: 'WhatsApp' }),
  finto('f@esempio.it', 'Sara Esempio', 'Esempio Tour', 'Vinto', alle(-5, 10)),
  finto('g@esempio.it', 'Marta Esempio', 'Esempio Viaggi 2', 'Perso', alle(-6, 10), { perso: 'Prezzo' }),
  // un doppione: lo stesso Mario, arrivato di nuovo dal modulo con un'altra mail (22/12, il tasto «È un doppione»)
  finto('mario.esempio@gmail.com', 'Esempio', 'Mario', 'Da chiamare', alle(1, 16), { telefono: '+39 333 111 2222', arrivato: alle(-3, 23) }),
]

async function demoChiedi(c: Record<string, unknown>): Promise<Lead[]> {
  await new Promise((r) => setTimeout(r, 350))
  if (c.azione === 'aggiorna') DEMO = DEMO.map((l) => (l.id === c.id ? { ...l, ...(c.campi as Campi) } : l))
  if (c.azione === 'nuovo') {
    const n = c as unknown as Nuovo
    DEMO.push(finto(n.email || `tel:${cifre(n.telefono)}`, n.nome, n.azienda, 'Da chiamare', new Date().toISOString(),
      { email: n.email, telefono: n.telefono, da_dove: n.da_dove, note: n.note, partenze: '', problema: '' }))
  }
  DEMO = ordina(DEMO)
  return DEMO
}
