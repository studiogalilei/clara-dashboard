// Il Sales Assistant (tabella desk_sa, schema_v135; file nel bucket «sa»). Solo il ceo legge e scrive.
import { demo, supabase } from '../lib/supabase'

export interface Allegato { nome: string; percorso: string; tipo: string }
export interface MessaggioSa {
  id: string; creato: string; da: 'dre' | 'sa'; testo: string; allegati: Allegato[]
  stato: 'nuovo' | 'in_corso' | 'fatto' | 'errore'
}

const DEMO = 'desk-sa-demo'
const demoLeggi = (): MessaggioSa[] => { try { return JSON.parse(localStorage.getItem(DEMO) || '[]') as MessaggioSa[] } catch { return [] } }

/** Gli ultimi 60 messaggi, dal più vecchio al più nuovo. */
export async function leggiSa(): Promise<MessaggioSa[]> {
  if (demo) return demoLeggi()
  const { data, error } = await supabase.from('desk_sa').select('id, creato, da, testo, allegati, stato')
    .order('creato', { ascending: false }).limit(60)
  if (error) throw new Error('Non riesco a leggere i messaggi.')
  return ((data ?? []) as MessaggioSa[]).reverse()
}

// nel nome del file restano lettere, numeri, punto, trattino: lo storage non vuole altro
const pulito = (n: string) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.-]+/g, '-').slice(-80) || 'file'

/** Manda il messaggio; torna true se la routine è partita subito (altrimenti aspetta il giro orario). */
export async function mandaSa(testo: string, file: File[]): Promise<boolean> {
  if (demo) {
    const m: MessaggioSa = { id: crypto.randomUUID(), creato: new Date().toISOString(), da: 'dre', testo, stato: 'nuovo',
      allegati: file.map((f) => ({ nome: f.name, percorso: '', tipo: f.type })) }
    localStorage.setItem(DEMO, JSON.stringify([...demoLeggi(), m]))
    return true
  }
  const allegati: Allegato[] = []
  for (const f of file) {
    const percorso = `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID().slice(0, 8)}-${pulito(f.name)}`
    const { error } = await supabase.storage.from('sa').upload(percorso, f, { contentType: f.type || 'application/octet-stream' })
    if (error) throw new Error(`Non ho caricato ${f.name}.`)
    allegati.push({ nome: f.name, percorso, tipo: f.type })
  }
  const { error } = await supabase.from('desk_sa').insert({ da: 'dre', testo, allegati })
  if (error) throw new Error('Non ho mandato il messaggio.')
  // sveglia subito la routine; se non risponde, il messaggio aspetta il giro orario
  try {
    const { data } = await supabase.functions.invoke('desk-sa', { body: {} })
    return !!(data as { subito?: boolean } | null)?.subito
  } catch { return false }
}

export async function apriAllegato(a: Allegato): Promise<string | null> {
  if (demo || !a.percorso) return null
  const { data } = await supabase.storage.from('sa').createSignedUrl(a.percorso, 600)
  return data?.signedUrl ?? null
}

/** Si rilegge appena arriva una risposta o cambia lo stato di un messaggio. */
export function ascoltaSa(cambiato: () => void): () => void {
  if (demo) return () => {}
  const canale = supabase.channel('desk-sa').on('postgres_changes', { event: '*', schema: 'public', table: 'desk_sa' }, cambiato).subscribe()
  return () => { void supabase.removeChannel(canale) }
}
