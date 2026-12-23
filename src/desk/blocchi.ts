// LA LISTA DEL DESK (23/12/2026, Dre: «se servono regole mega complesse ogni volta e' sbagliato, bisogna ragionare
// l'ordine delle cose»). Prima call, promemoria e ordine a mano stavano nella stessa lista: la call delle 17 finiva
// ottava e quella delle 15 mostrava il promemoria di ieri. Adesso ogni lead sta in un posto solo, e le regole sono queste:
//   1. ha una call in calendario: sta con le call, all'ora del calendario, e non si trascina;
//   2. «Nuovo da chiamare» e' chi non e' mai stato sentito; tutti gli altri sono «Follow-up». Qui l'ordine e' di Dre;
//   3. quello che non e' per oggi sta sotto, giorno per giorno.
import { inCall, type LeadPiu } from './datiCall'

export type Dove = 'call' | 'nuovo' | 'seguito'
export interface Giorno { chiave: number; data: Date; righe: LeadPiu[] }
export interface Blocchi { call: LeadPiu[]; nuovo: LeadPiu[]; seguito: LeadPiu[]; dopo: Giorno[] }

const inizioGiorno = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

/** Quando tocca a questo lead: l'ora della call se c'e', se no la data che ha scelto Dre. */
export const momento = (l: LeadPiu): string => l.call?.inizio || l.data

/** `cal` falso = calendario mai letto: per le call vale l'ora del foglio. */
export function dove(l: LeadPiu, cal: boolean, ora: Date): Dove {
  if (l.call || (!cal && inCall(l) && !!l.data && new Date(l.data) >= inizioGiorno(ora))) return 'call'
  return l.stato === 'Da chiamare' ? 'nuovo' : 'seguito'
}

export function blocchi(lista: LeadPiu[], ordine: string[], cal: boolean, ora: Date): Blocchi {
  const domani = new Date(ora.getFullYear(), ora.getMonth(), ora.getDate() + 1).getTime()
  const tempo = (l: LeadPiu) => new Date(momento(l) || 0).getTime()
  const inFila = [...lista].sort((a, b) => tempo(a) - tempo(b))
  const oggi = inFila.filter((l) => tempo(l) < domani)
  // chi Dre non ha ancora messo in ordine sta sopra: un arrivo nuovo non puo' finire in fondo senza che lo veda
  const posto = new Map(ordine.map((id, n) => [id, n]))
  const aMano = (d: Dove) => oggi.filter((l) => dove(l, cal, ora) === d).map((l, n) => ({ l, n }))
    .sort((a, b) => (posto.get(a.l.id) ?? -1) - (posto.get(b.l.id) ?? -1) || a.n - b.n).map((x) => x.l)
  const dopo = new Map<number, Giorno>()
  for (const l of inFila.filter((x) => tempo(x) >= domani)) {
    const data = inizioGiorno(new Date(momento(l))), chiave = data.getTime()
    dopo.set(chiave, { chiave, data, righe: [...(dopo.get(chiave)?.righe ?? []), l] })
  }
  return { call: oggi.filter((l) => dove(l, cal, ora) === 'call'), nuovo: aMano('nuovo'), seguito: aMano('seguito'), dopo: [...dopo.values()] }
}

/** L'ordine da salvare dopo un trascinamento: quello nuovo del blocco, piu' quello che c'era per l'altro blocco di oggi. */
export function nuovoOrdine(ordine: string[], blocco: string[], altro: string[]): string[] {
  return [...ordine.filter((id) => altro.includes(id) && !blocco.includes(id)), ...blocco]
}
