// I PROGETTI CONDIVISI (22/12/2026, schema_v137). Dre vende, altri fanno il progetto: dalla scheda del lead Dre
// condivide il cliente con una persona (desk_collaboratori) e lei lo trova nei Progetti, con stato, accordo, note (chi e
// quando) e cose da fare con la spunta. I file restano nella cartella PS su Drive. Nomi e mail delle persone stanno
// nel database, mai qui: il repository e' pubblico.
import { aziendaVera } from './nomi'
import { demo, supabase } from '../lib/supabase'
import { chiaveLead, type LeadPiu } from './datiCall'

export const STATI_PROGETTO = ['In partenza', 'In corso', 'Consegnato'] as const
export type StatoProgetto = typeof STATI_PROGETTO[number]

export interface Voce { id: string; progetto: string; tipo: 'nota' | 'cosa'; testo: string; fatto: boolean; autore: string; creato_il: string }
export interface Progetto {
  id: string; chiave: string; nome: string; azienda: string; email: string; telefono: string; codice: string; cartella: string
  stato: StatoProgetto; accordo: string; accordo_da: string | null; accordo_il: string | null
  persone: string[]; condiviso_da: string; condiviso_il: string; aggiornato_il: string; voci: Voce[]
  /** la scheda cliente scritta dal Desk (schema_v139); vuota finche' non c'e' */
  scheda?: string
}
export interface Persona { email: string; nome: string; esterno: boolean }

/** Chi ha scritto: il nome, non la mail. */
export function chi(email: string | null | undefined, persone: Persona[] = []): string {
  const e = (email || '').toLowerCase()
  const p = persone.find((x) => x.email === e)
  if (p) return p.nome
  if (e.startsWith('dramane@')) return 'Dre'
  const nome = e.split('@')[0]
  return nome ? nome.charAt(0).toUpperCase() + nome.slice(1) : ''
}

export const quandoBreve = (iso: string) =>
  new Date(iso).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

// ---------- demo: tutto nel browser ----------

const DEMO = 'desk-progetti-demo'
const demoLeggi = (): Progetto[] => { try { return JSON.parse(localStorage.getItem(DEMO) || '[]') as Progetto[] } catch { return [] } }
const demoScrivi = (p: Progetto[]) => localStorage.setItem(DEMO, JSON.stringify(p))
// in demo: Dre, oppure (con ?demo=persona) la persona a cui passa i clienti
const DEMO_LEI = 'collaboratore@esempio.it'
const DEMO_IO = typeof location !== 'undefined' && /[?&]demo=persona\b/.test(location.search) ? DEMO_LEI : 'demo@studiogalilei.com'
const DEMO_PERSONE: Persona[] = [{ email: DEMO_LEI, nome: 'Collaboratore', esterno: true }, { email: 'seconda@esempio.it', nome: 'Seconda persona', esterno: true }]
const adesso = () => new Date().toISOString()
const nuovoId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2))
function demoCambia(id: string, f: (p: Progetto) => void) {
  const tutti = demoLeggi()
  const p = tutti.find((x) => x.id === id)
  if (p) { f(p); p.aggiornato_il = adesso(); demoScrivi(tutti) }
}

// ---------- lettura ----------

/** Le persone a cui si possono passare i clienti (al team tutte; a ognuna, se stessa). */
export async function leggiPersone(): Promise<Persona[]> {
  if (demo) return DEMO_PERSONE
  const { data, error } = await supabase.from('desk_collaboratori').select('email,nome,esterno').order('nome')
  if (error) throw new Error('Non riesco a leggere le persone.')
  return (data ?? []) as Persona[]
}

export async function leggiProgetti(): Promise<Progetto[]> {
  if (demo) {
    const io = DEMO_IO
    return demoLeggi().filter((p) => io.endsWith('@studiogalilei.com') || p.persone.includes(io))
      .sort((a, b) => b.aggiornato_il.localeCompare(a.aggiornato_il))
  }
  const { data, error } = await supabase.from('desk_progetti').select('*, voci:desk_progetti_voci(*)').order('aggiornato_il', { ascending: false })
  if (error) throw new Error('Non riesco a leggere i progetti.')
  return ((data ?? []) as Progetto[]).map((p) => ({ ...p, voci: [...(p.voci ?? [])].sort((a, b) => a.creato_il.localeCompare(b.creato_il)) }))
}

// ---------- scrittura ----------

/** Dalla scheda del lead: il cliente passa a una persona. Se il progetto c'era gia', si aggiungono la persona e i
 *  contatti freschi; stato, accordo e note restano. */
export async function condividi(l: LeadPiu, persona: string, scheda = ''): Promise<void> {
  const riga = {
    chiave: chiaveLead(l), nome: l.nome || '', azienda: aziendaVera(l), email: l.email || '', telefono: l.telefono || '',
    codice: '', cartella: l.cartella || '',
  }
  if (!riga.chiave) throw new Error('Al lead manca sia la mail sia il telefono: aggiungine uno nel foglio.')
  if (demo) {
    const tutti = demoLeggi()
    const c = tutti.find((p) => p.chiave === riga.chiave)
    if (c) Object.assign(c, riga, { persone: [...new Set([...c.persone, persona])], aggiornato_il: adesso() })
    else tutti.push({ ...riga, id: nuovoId(), persone: [persona], stato: 'In partenza', accordo: '', accordo_da: null, accordo_il: null, condiviso_da: DEMO_IO, condiviso_il: adesso(), aggiornato_il: adesso(), voci: [] })
    demoScrivi(tutti)
    if (scheda) await mettiScheda(l, scheda)
    return
  }
  const { data: c, error: e1 } = await supabase.from('desk_progetti').select('id,persone').eq('chiave', riga.chiave).maybeSingle()
  if (e1) throw new Error('Non sono riuscito a condividerlo.')
  const { error } = c
    ? await supabase.from('desk_progetti').update({ ...riga, persone: [...new Set([...(c.persone as string[]), persona])], aggiornato_il: adesso() }).eq('id', c.id)
    : await supabase.from('desk_progetti').insert({ ...riga, persone: [persona] })
  if (error) throw new Error('Non sono riuscito a condividerlo.')
  if (scheda) await mettiScheda(l, scheda)
}

/** La scheda cliente nel progetto condiviso, se il cliente e' condiviso; senza la colonna (v139 non incollata) non fa niente. */
export async function mettiScheda(l: Pick<LeadPiu, 'email' | 'telefono'>, scheda: string): Promise<void> {
  const chiave = chiaveLead(l)
  if (!chiave) return
  if (demo) { const t = demoLeggi(); const c = t.find((p) => p.chiave === chiave); if (c && c.scheda !== scheda) { c.scheda = scheda; demoScrivi(t) } return }
  await supabase.from('desk_progetti').update({ scheda }).eq('chiave', chiave).neq('scheda', scheda)
}

/** Le chiavi dei lead gia' condivisi, con chi: per la scheda del lead. */
export async function leggiCondivisi(): Promise<Map<string, string[]>> {
  if (demo) return new Map(demoLeggi().map((p) => [p.chiave, p.persone]))
  const { data, error } = await supabase.from('desk_progetti').select('chiave,persone')
  if (error) throw new Error('Non riesco a leggere i progetti.')
  return new Map((data ?? []).map((r: { chiave: string; persone: string[] }) => [r.chiave, r.persone]))
}

export async function cambiaStato(id: string, stato: StatoProgetto): Promise<void> {
  if (demo) return demoCambia(id, (p) => { p.stato = stato })
  const { error } = await supabase.from('desk_progetti').update({ stato, aggiornato_il: adesso() }).eq('id', id)
  if (error) throw new Error('Non ho salvato lo stato.')
}

export async function salvaAccordo(id: string, accordo: string, io: string): Promise<void> {
  if (demo) return demoCambia(id, (p) => { p.accordo = accordo; p.accordo_da = io || DEMO_IO; p.accordo_il = adesso() })
  const { error } = await supabase.from('desk_progetti').update({ accordo, accordo_da: io, accordo_il: adesso(), aggiornato_il: adesso() }).eq('id', id)
  if (error) throw new Error('Non ho salvato l’accordo.')
}

export async function aggiungiVoce(progetto: string, tipo: 'nota' | 'cosa', testo: string): Promise<void> {
  const t = testo.trim()
  if (!t) return
  if (demo) return demoCambia(progetto, (p) => { p.voci.push({ id: nuovoId(), progetto, tipo, testo: t, fatto: false, autore: DEMO_IO, creato_il: adesso() }) })
  const { error } = await supabase.from('desk_progetti_voci').insert({ progetto, tipo, testo: t })
  if (error) throw new Error(tipo === 'nota' ? 'Non ho salvato la nota.' : 'Non ho aggiunto la cosa da fare.')
}

export async function spunta(v: Voce, fatto: boolean, io: string): Promise<void> {
  if (demo) return demoCambia(v.progetto, (p) => { const x = p.voci.find((y) => y.id === v.id); if (x) x.fatto = fatto })
  const { error } = await supabase.from('desk_progetti_voci').update({ fatto, fatto_da: fatto ? io : null, fatto_il: fatto ? adesso() : null }).eq('id', v.id)
  if (error) throw new Error('Non ho salvato la spunta.')
}

export async function togliVoce(v: Voce): Promise<void> {
  if (demo) return demoCambia(v.progetto, (p) => { p.voci = p.voci.filter((y) => y.id !== v.id) })
  const { error } = await supabase.from('desk_progetti_voci').delete().eq('id', v.id)
  if (error) throw new Error('Non l’ho tolta.')
}
