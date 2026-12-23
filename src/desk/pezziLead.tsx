// I pezzi che la scheda del lead e il riquadro della call hanno in comune.
import { nomeStato } from './stati'

const SPUNTA = 'M20 6L9 17l-5-5'

/** Una scelta fra poche voci, a griglia: tocchi e basta. Quella scelta ha il suo colore e la spunta. */
export function Griglia<T extends string>({ valori, scelto, cambia, toni, punti, destra }: {
  valori: readonly T[]; scelto: string; cambia: (v: T) => void; toni?: Partial<Record<T, string>>; punti?: Partial<Record<T, string>>
  /** voci da tenere in colonna a destra; le altre scendono a sinistra nel loro ordine (Dre 9/12: la pipeline a sinistra) */
  destra?: readonly T[]
}) {
  if (destra) {
    const sinistra = valori.filter((v) => !destra.includes(v))
    return (
      <div className="grid grid-cols-2 items-start gap-1.5">
        <div className="flex flex-col gap-1.5">{sinistra.map(voce)}</div>
        <div className="flex flex-col gap-1.5">{destra.map(voce)}</div>
      </div>
    )
  }
  return <div className="grid grid-cols-2 gap-1.5">{valori.map(voce)}</div>

  function voce(v: T) {
    const si = v === scelto
    return (
      <button key={v} type="button" aria-pressed={si} onClick={() => cambia(v)}
              className={`flex min-h-11 items-center gap-2 rounded-[10px] px-3 py-2 text-left text-[14.5px] font-semibold leading-tight transition-colors duration-150 ${si ? (toni?.[v] ?? 'bg-noi-fondo text-noi-testo ring-1 ring-noi-bordo') : 'bg-velo text-inchiostro hover:bg-bordo'}`}>
        {punti?.[v] && <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${punti[v]}`} />}
        <span className="min-w-0 flex-1">{nomeStato(v)}</span>
        {si && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0" aria-hidden="true"><path d={SPUNTA} /></svg>}
      </button>
    )
  }
}

export function Sezione({ titolo, children }: { titolo: string; children: React.ReactNode }) {
  return (
    <section className="mt-6 first:mt-0">
      <h3 className="mb-2 text-[13.5px] font-bold text-inchiostro">{titolo}</h3>
      {children}
    </section>
  )
}
