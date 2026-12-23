// I COLORI DEGLI STATI (23/12/2026). Dre: «follow up e call conoscitiva sono dello stesso colore, a me confonde: fai che i
// colori siano diversi, smooth, belli e non scontati». Un colore per stato e nessun colore usato per altro: chi guarda la
// lista riconosce il punto senza leggere. «Da chiamare» e' l'unico pieno: e' l'unico che chiede qualcosa adesso.
import type { Stato } from './datiLead'

export const TONO: Record<Stato, string> = {
  'Da chiamare': 'bg-s-chiamare text-inchiostro',
  'Non risponde': 'bg-s-norisposta text-s-norisposta-t',
  'Call conoscitiva': 'bg-s-conoscitiva text-s-conoscitiva-t',
  'Offerte da preparare': 'bg-s-offerte text-s-offerte-t',
  'Call offerta': 'bg-s-offerta text-s-offerta-t',
  'Follow-up': 'bg-s-seguito text-s-seguito-t',
  'Vinto': 'bg-s-vinto text-s-vinto-t',
  'Perso': 'bg-s-perso text-s-perso-t',
}
export const PUNTO: Record<Stato, string> = {
  'Da chiamare': 'bg-s-chiamare',
  'Non risponde': 'bg-s-norisposta-p',
  'Call conoscitiva': 'bg-s-conoscitiva-p',
  'Offerte da preparare': 'bg-s-offerte-p',
  'Call offerta': 'bg-s-offerta-p',
  'Follow-up': 'bg-s-seguito-p',
  'Vinto': 'bg-s-vinto-p',
  'Perso': 'bg-s-perso-p',
}

// 23/12, Dre: «Da chiamare chiamalo Nuovo da chiamare, ed e' diverso da follow-up». Cambia il nome a schermo; nel foglio
// la voce resta «Da chiamare», perche' la scrivono anche il modulo della landing e il menu del foglio.
export const nomeStato = (s: string) => (s === 'Da chiamare' ? 'Nuovo da chiamare' : s)
