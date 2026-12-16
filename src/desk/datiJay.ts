// JAY NEL DESK, i dati (16/12/2026). Jay e' l'agente che lavora su Muse: scrive qui dalla sua porta (funzione «jay»),
// Dre guarda e ha in mano tre cose sole: Pausa, la chiave (crea o togli), e i post nel calendario.
import { supabase } from '../lib/supabase'

export type Fase = 'connessione' | 'dm' | 'risposta' | 'obiezione' | 'call' | 'cliente' | 'perso'
export interface StatoJay { in_pausa: boolean; pausa_il: string | null; ultimo_contatto: string | null; chiave_creata_il: string | null }
export interface Conversazione { id: string; persona: string; azienda: string; link: string | null; fase: Fase; ultimo_messaggio: string; prossimo_passo: string; aggiornato_il: string }
export interface Voce { id: string; creato_il: string; tipo: 'fatto' | 'imparato' | 'taglio' | 'raddoppio' | 'avviso'; testo: string; link: string | null }
export interface DatiJay { stato: StatoJay | null; conversazioni: Conversazione[]; diario: Voce[] }

export async function leggiJay(): Promise<DatiJay> {
  const [s, c, d] = await Promise.all([
    supabase.from('jay_stato').select('in_pausa, pausa_il, ultimo_contatto, chiave_creata_il').eq('id', 1).maybeSingle(),
    supabase.from('jay_conversazioni').select('id, persona, azienda, link, fase, ultimo_messaggio, prossimo_passo, aggiornato_il').order('aggiornato_il', { ascending: false }).limit(30),
    supabase.from('jay_diario').select('id, creato_il, tipo, testo, link').order('creato_il', { ascending: false }).limit(20),
  ])
  const e = s.error ?? c.error ?? d.error
  if (e) throw new Error(e.message)
  return { stato: (s.data as StatoJay | null) ?? null, conversazioni: (c.data ?? []) as Conversazione[], diario: (d.data ?? []) as Voce[] }
}

export async function pausa(attiva: boolean): Promise<void> {
  const { error } = await supabase.rpc('jay_pausa', { attiva })
  if (error) throw new Error(error.message)
}

/** La chiave nuova si vede una volta sola: nel database resta solo la sua impronta. Quella vecchia smette di valere. */
export async function nuovaChiave(): Promise<string> {
  const { data, error } = await supabase.rpc('jay_nuova_chiave')
  if (error || typeof data !== 'string') throw new Error(error?.message ?? 'Chiave non creata.')
  return data
}

export async function revoca(): Promise<void> {
  const { error } = await supabase.rpc('jay_revoca')
  if (error) throw new Error(error.message)
}
