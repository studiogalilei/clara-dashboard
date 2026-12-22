// IL CODICE DEL PROSPECT (21/12/2026): PS01, PS02... e' anche il nome della sua cartella su Drive (datiCall.ts).
// 22/12, Dre: la lista torna quella di prima (carte per giorno, Lead.tsx); di qui resta solo il codice.
export function Codice({ codice }: { codice?: string }) {
  if (!codice) return null
  return <span className="shrink-0 rounded-md bg-noi-fondo px-1.5 py-px font-mono text-[12px] font-bold text-blu-scuro">{codice}</span>
}
