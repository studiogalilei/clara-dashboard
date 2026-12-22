// L'ordine dei lead scelto da Dre trascinandoli (schema_v138): uguale su telefono e Mac. Se il database non risponde
// (o la tabella non c'e' ancora) vale l'ordine salvato su questo dispositivo.
import { demo, supabase } from '../lib/supabase'

const LOCALE = 'desk-ordine-lead'
const leggiLocale = (): string[] => { try { return JSON.parse(localStorage.getItem(LOCALE) || '[]') as string[] } catch { return [] } }
const scriviLocale = (ids: string[]) => { try { localStorage.setItem(LOCALE, JSON.stringify(ids)) } catch { /* resta per questa visita */ } }

export const ordineLocale = leggiLocale

export async function leggiOrdine(): Promise<string[]> {
  if (demo) return leggiLocale()
  const { data, error } = await supabase.from('desk_ordine').select('lead').eq('id', 1).maybeSingle()
  if (error || !data) return leggiLocale()
  const ids = (data.lead ?? []) as string[]
  scriviLocale(ids)
  return ids
}

export async function salvaOrdine(ids: string[]): Promise<void> {
  scriviLocale(ids)
  if (demo) return
  await supabase.from('desk_ordine').upsert({ id: 1, lead: ids, aggiornato_il: new Date().toISOString() })
}
