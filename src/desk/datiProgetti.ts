// I PROGETTI CONDIVISI CON OKAY (22/12/2026, schema_v137). Dre vende, Okay fa il progetto: dalla scheda del lead
// Dre preme «Condividi con Okay» e il cliente compare nei Progetti. Li' tutti e due vedono stato, accordo, note
// (con chi e quando) e cose da fare con la spunta. I file restano nella cartella PS su Drive.
import { demo, supabase } from '../lib/supabase'
import { chiaveLead, type LeadPiu } from './datiCall'

export const STATI_PROGETTO = ['In partenza', 'In corso', 'Consegnato'] as const
export type StatoProgetto = typeof STATI_PROGETTO[number]

export interface Voce { id: string; progetto: string; tipo: 'nota' | 'cosa'; testo: string; fatto: boolean; autore: string; creato_il: string }
export interface Progetto {
  id: string; chiave: string; nome: string; azienda: string; email: string; telefono: string; codice: string; cartella: string
  stato: StatoProgetto; accordo: string; accordo_da: string | null; accordo_il: string | null
  condiviso_da: string; condiviso_il: string; aggiornato_il: string; voci: Voce[]
}

/** Chi ha scritto: il nome, non la mail. */
export function chi(email: string | null | undefined): string {
  const e = (email || '').toLowerCase()
  if (e.startsWith('dramane@')) return 'Dre'
  if (e.startsWith('okay@')) return 'Okay'
  const nome = e.split('@')[0]
  return nome ? nome.charAt(0).toUpperCase() + nome.slice(1) : ''
}

export const quandoBreve = (iso: string) =>
  new Date(iso).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

// ---------- demo: tutto nel browser ----------

const DEMO = 'desk-progetti-demo'
const demoLeggi = (): Progetto[] => { try { return JSON.parse(localStorage.getItem(DEMO) || '[]') as Progetto[] } catch { return [] } }
const demoScrivi = (p: Progetto[]) => localStorage.setItem(DEMO, JSON.stringify(p))
const DEMO_IO = typeof location !== 'undefined' && /[?&]demo=okay\b/.test(location.search) ? 'okay@studiogalilei.com' : 'dramane@studiogalilei.com'
const adesso = () => new Date().toISOString()
const nuovoId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2))
function demoCambia(id: string, f: (p: Progetto) => void) {
  const tutti = demoLeggi()
  const p = tutti.find((x) => x.id === id)
  if (p) { f(p); p.aggiornato_il = adesso(); demoScrivi(tutti) }
}

// ---------- lettura ----------

export async function leggiProgetti(): Promise<Progetto[]> {
  if (demo) return demoLeggi().sort((a, b) => b.aggiornato_il.localeCompare(a.aggiornato_il))
  const { data, error } = await supabase.from('progetti').select('*, voci:progetti_voci(*)').order('aggiornato_il', { ascending: false })
  if (error) throw new Error('Non riesco a leggere i progetti.')
  return ((data ?? []) as Progetto[]).map((p) => ({ ...p, voci: [...(p.voci ?? [])].sort((a, b) => a.creato_il.localeCompare(b.creato_il)) }))
}

// ---------- scrittura ----------

/** Dalla scheda del lead: il cliente passa a Okay. Se c'era gia', si aggiornano solo i contatti. */
export async function condividi(l: LeadPiu): Promise<void> {
  const riga = {
    chiave: chiaveLead(l), nome: l.nome || '', azienda: l.azienda || '', email: l.email || '', telefono: l.telefono || '',
    codice: l.codice || '', cartella: l.cartella || '',
  }
  if (!riga.chiave) throw new Error('Al lead manca sia la mail sia il telefono: aggiungine uno nel foglio.')
  if (demo) {
    const tutti = demoLeggi()
    const c = tutti.find((p) => p.chiave === riga.chiave)
    if (c) Object.assign(c, riga, { aggiornato_il: adesso() })
    else tutti.push({ ...riga, id: nuovoId(), stato: 'In partenza', accordo: '', accordo_da: null, accordo_il: null, condiviso_da: DEMO_IO, condiviso_il: adesso(), aggiornato_il: adesso(), voci: [] })
    demoScrivi(tutti)
    return
  }
  const { error } = await supabase.from('progetti').upsert(riga, { onConflict: 'chiave' })
  if (error) throw new Error('Non sono riuscito a condividerlo con Okay.')
}

export async function cambiaStato(id: string, stato: StatoProgetto): Promise<void> {
  if (demo) return demoCambia(id, (p) => { p.stato = stato })
  const { error } = await supabase.from('progetti').update({ stato, aggiornato_il: adesso() }).eq('id', id)
  if (error) throw new Error('Non ho salvato lo stato.')
}

export async function salvaAccordo(id: string, accordo: string, io: string): Promise<void> {
  if (demo) return demoCambia(id, (p) => { p.accordo = accordo; p.accordo_da = io || DEMO_IO; p.accordo_il = adesso() })
  const { error } = await supabase.from('progetti').update({ accordo, accordo_da: io, accordo_il: adesso(), aggiornato_il: adesso() }).eq('id', id)
  if (error) throw new Error('Non ho salvato l’accordo.')
}

export async function aggiungiVoce(progetto: string, tipo: 'nota' | 'cosa', testo: string): Promise<void> {
  const t = testo.trim()
  if (!t) return
  if (demo) return demoCambia(progetto, (p) => { p.voci.push({ id: nuovoId(), progetto, tipo, testo: t, fatto: false, autore: DEMO_IO, creato_il: adesso() }) })
  const { error } = await supabase.from('progetti_voci').insert({ progetto, tipo, testo: t })
  if (error) throw new Error(tipo === 'nota' ? 'Non ho salvato la nota.' : 'Non ho aggiunto la cosa da fare.')
}

export async function spunta(v: Voce, fatto: boolean, io: string): Promise<void> {
  if (demo) return demoCambia(v.progetto, (p) => { const x = p.voci.find((y) => y.id === v.id); if (x) x.fatto = fatto })
  const { error } = await supabase.from('progetti_voci').update({ fatto, fatto_da: fatto ? io : null, fatto_il: fatto ? adesso() : null }).eq('id', v.id)
  if (error) throw new Error('Non ho salvato la spunta.')
}

export async function togliVoce(v: Voce): Promise<void> {
  if (demo) return demoCambia(v.progetto, (p) => { p.voci = p.voci.filter((y) => y.id !== v.id) })
  const { error } = await supabase.from('progetti_voci').delete().eq('id', v.id)
  if (error) throw new Error('Non l’ho tolta.')
}
