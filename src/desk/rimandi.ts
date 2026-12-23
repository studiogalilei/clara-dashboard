// I RIMANDI (23/12/2026, Dre: «la questione dei rimandi»). Chi non risponde torna da solo dopo 3, poi 7, poi 14 giorni;
// dopo il terzo tentativo il Desk chiede se chiuderlo, e non lo chiude da solo. La conta sta in desk_rimandi.
import { demo, supabase } from '../lib/supabase'

export const PASSI = [3, 7, 14] as const

/** Fra tot giorni alle 10; se cade di sabato o domenica, il lunedi' dopo. */
export function traGiorni(giorni: number, ora = new Date()): Date {
  const d = new Date(ora.getFullYear(), ora.getMonth(), ora.getDate() + giorni, 10)
  if (d.getDay() === 6) d.setDate(d.getDate() + 2)
  if (d.getDay() === 0) d.setDate(d.getDate() + 1)
  return d
}

/** «Non risponde» toccato adesso, dopo `volte` tentativi gia' fatti. `data` vuota: i tentativi sono finiti. */
export function nonRisponde(volte: number, ora = new Date()): { volte: number; data: string } {
  return volte >= PASSI.length ? { volte, data: '' } : { volte: volte + 1, data: traGiorni(PASSI[volte], ora).toISOString() }
}

/** La data e' passata (o manca): scegliendo un nuovo stato serve un nuovo giorno. */
export const scaduta = (data: string, ora = new Date()) => !data || new Date(data) <= ora

const DEMO = new Map<string, number>()
export async function leggiVolte(): Promise<Map<string, number>> {
  if (demo) return new Map(DEMO)
  const { data, error } = await supabase.from('desk_rimandi').select('lead, volte')
  if (error) throw error
  return new Map((data ?? []).map((r) => [r.lead as string, r.volte as number]))
}
export async function segnaVolte(lead: string, volte: number): Promise<void> {
  if (demo) { DEMO.set(lead, volte); return }
  const { error } = await supabase.from('desk_rimandi').upsert({ lead, volte, aggiornato_il: new Date().toISOString() })
  if (error) throw error
}

/** I lead da fare visti oggi, segnati da desk-avvisi: servono per «3 di 8 fatti». */
export async function leggiVisti(): Promise<string[]> {
  if (demo) return ['f@esempio.it', 'e@esempio.it']
  const { data, error } = await supabase.from('desk_giornata').select('visti').eq('giorno', new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' })).maybeSingle()
  if (error) throw error
  return (data?.visti ?? []) as string[]
}
