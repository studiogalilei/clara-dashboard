// Quali messaggi della Chat sono gia' partiti (tabella desk_chat, schema_v133): li vede tutto il team.
import { demo, supabase } from '../lib/supabase'

const DEMO = 'desk-chat-demo'
const demoLeggi = (): string[] => { try { return JSON.parse(localStorage.getItem(DEMO) || '[]') as string[] } catch { return [] } }

/** Le chiavi dei messaggi mandati negli ultimi 60 giorni. */
export async function leggiInviati(): Promise<Set<string>> {
  if (demo) return new Set(demoLeggi())
  const da = new Date(Date.now() - 60 * 86_400_000).toISOString()
  const { data, error } = await supabase.from('desk_chat').select('chiave').gte('inviato_il', da)
  if (error) throw new Error('Non riesco a leggere i messaggi mandati.')
  return new Set((data ?? []).map((r: { chiave: string }) => r.chiave))
}

export async function segnaInviato(chiave: string): Promise<void> {
  if (demo) { localStorage.setItem(DEMO, JSON.stringify([...new Set([...demoLeggi(), chiave])])); return }
  const { error } = await supabase.from('desk_chat').upsert({ chiave }, { onConflict: 'chiave', ignoreDuplicates: true })
  if (error) throw new Error('Non ho segnato il messaggio come mandato.')
}

export async function annullaInviato(chiave: string): Promise<void> {
  if (demo) { localStorage.setItem(DEMO, JSON.stringify(demoLeggi().filter((c) => c !== chiave))); return }
  const { error } = await supabase.from('desk_chat').delete().eq('chiave', chiave)
  if (error) throw new Error('Non ho annullato.')
}
