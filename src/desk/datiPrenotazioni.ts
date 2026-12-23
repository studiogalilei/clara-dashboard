// CHI PRENOTA DAL SITO (23/12/2026). Dre: «le prenotazioni che mi arrivano dal sito web non le vedo dal desk…
// collegamelo in modo che abbia le informazioni li'». La riga la scrive la funzione sito-prenotazione quando Cal.com conferma
// la call, con le risposte alle domande veloci (schema_v141). Qui si legge e si aggancia al lead con la mail.
import { demo, supabase } from '../lib/supabase'
import type { Voce } from './datiInfo'

export interface Prenotazione { email: string; nome: string; azienda: string; telefono: string; call_il: string | null; pagina: string; risposte: Voce[]; creato: string }

export async function leggiPrenotazioni(): Promise<Prenotazione[]> {
  if (demo) return [{
    email: 'c@esempio.it', nome: 'Paolo Esempio', azienda: 'Esempio Bus', telefono: '', call_il: null, pagina: '/', creato: new Date(Date.now() - 3 * 3_600_000).toISOString(),
    risposte: [{ etichetta: 'Ruolo', valore: 'Titolare o socio' }, { etichetta: 'Con cosa lavorano oggi', valore: 'Carta ed Excel' }, { etichetta: 'Quando vuole partire', valore: 'Entro tre mesi' }],
  }]
  const { data, error } = await supabase.from('desk_prenotazioni').select('email, nome, azienda, telefono, call_il, pagina, risposte, creato').order('creato', { ascending: false }).limit(500)
  if (error) throw new Error('Le prenotazioni dal sito non si leggono adesso.')
  return (data ?? []) as Prenotazione[]
}

/** L'ultima prenotazione di quella mail; se ha riprenotato saltando le domande, tiene le risposte della volta prima. */
export function prenotazioneDi(lista: Prenotazione[] | null, email: string): Prenotazione | undefined {
  const e = email.trim().toLowerCase()
  if (!e || !lista) return undefined
  const sue = lista.filter((p) => p.email === e).sort((a, b) => b.creato.localeCompare(a.creato))
  if (!sue.length) return undefined
  return { ...sue[0], risposte: sue.find((p) => p.risposte.length)?.risposte ?? [] }
}
