// AZIENDA IN GRANDE, REFERENTE SOTTO (23/12/2026). Dre: «in alto nome dell'azienda e sotto il nome del referente, cosi' io
// so sempre qual e' il nome dell'azienda». Nel modulo pero' tanti scrivono come azienda il proprio nome («Marco», «Luigi»):
// quella non e' un'azienda. Allora vale quella trovata nei registri (solo se certa), poi il sito, se no si dice che manca.
import { ePersona, parole } from '../../supabase/functions/desk-avvisi/avvisi.ts'
import { leggiScheda, sitoDi } from './datiInfo'
import type { Lead } from './datiLead'

type Chi = Pick<Lead, 'nome' | 'azienda' | 'email' | 'sito'> & { telefono?: string; scheda?: string }
/** Il nome vero dell'azienda, o vuoto se non si sa. */
export function aziendaVera(l: Chi): string {
  const a = (l.azienda || '').trim()
  if (a && !ePersona(l)) return a
  const s = leggiScheda(l.scheda ?? '')
  return s?.trovata && !s.dubbio ? s.ragione : ''
}

export function titoli(l: Chi): { grande: string; sotto: string; manca: boolean } {
  const nome = (l.nome || '').trim()
  const persona = ePersona(l) && !parole(nome).includes(parole(l.azienda)[0]) ? `${nome} ${l.azienda.trim()}` : nome
  const azienda = aziendaVera(l) || sitoDi(l, null)
  if (!azienda) return { grande: persona || l.telefono || l.email || 'Senza nome', sotto: '', manca: true }
  return { grande: azienda, sotto: persona.toLowerCase() === azienda.toLowerCase() ? '' : persona, manca: false }
}
