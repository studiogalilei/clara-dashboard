// LA CHAT (10/12/2026). I messaggi WhatsApp che Dre deve mandare ai lead, gia' scritti (le regole stanno in regoleChat.ts).
// In alto quelli da mandare adesso: un tocco apre WhatsApp con il testo pronto e il messaggio si segna come mandato
// (con «Annulla» se poi non l'ha mandato). Sotto quelli in arrivo, con l'ora in cui toccherà mandarli.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Carico, Errore, Icona, Vuoto } from '../ui/pezzi'
import { useAvviso, useDati } from '../ui/uso'
import { apriWhatsapp, giorno, messaggi, type Messaggio } from './regoleChat'
import { annullaInviato, leggiInviati, segnaInviato } from './datiChat'
import { leggiLead, ricordata } from './datiLead'
import { aggancia, leggiCalendario } from './datiCall'

const hhmm = (d: Date) => d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
const nome = (m: Messaggio) => m.lead.nome || m.lead.azienda || m.lead.telefono
const diChi = (m: Messaggio) => (m.lead.chi && m.lead.chi !== 'Dre' ? `di ${m.lead.chi}` : '')

function Quando({ m, ora }: { m: Messaggio; ora: Date }) {
  if (!m.call) return null
  return <span className="shrink-0 rounded-md bg-noi-fondo px-2 py-0.5 text-[12.5px] font-semibold text-blu-scuro">Call {giorno(m.call, ora)} {hhmm(m.call)}</span>
}

function DaMandare({ m, ora, manda, copia }: { m: Messaggio; ora: Date; manda: (m: Messaggio) => void; copia: (m: Messaggio) => void }) {
  const azienda = m.lead.azienda && m.lead.azienda !== m.lead.nome ? m.lead.azienda : ''
  return (
    <li className="carta px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[16px] font-bold text-inchiostro">{nome(m)}</p>
          <p className="truncate text-[13.5px] text-tenue">{[m.cosa, azienda, diChi(m)].filter(Boolean).join(', ')}</p>
        </div>
        <Quando m={m} ora={ora} />
      </div>
      <p className="mt-3 whitespace-pre-line break-words rounded-2xl rounded-tl-md bg-velo px-4 py-3 text-[14.5px] leading-relaxed text-inchiostro">{m.testo}</p>
      <div className="mt-3 flex gap-2">
        {m.lead.telefono ? (
          <a href={apriWhatsapp(m.lead.telefono, m.testo)} target="_blank" rel="noreferrer" onClick={() => manda(m)}
             className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-ok-segno px-4 text-[15px] font-semibold text-white transition-colors duration-150 hover:bg-ok-testo">
            <Icona nome="whatsapp" className="h-[19px] w-[19px]" /> Apri WhatsApp
          </a>
        ) : (
          <p className="flex min-h-12 flex-1 items-center text-[14px] text-tenue">Manca il numero: copia il testo.</p>
        )}
        <button type="button" onClick={() => copia(m)} aria-label={`Copia il messaggio per ${nome(m)}`}
                className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-bordo bg-white px-4 text-[14px] font-semibold text-inchiostro transition-colors duration-150 hover:border-tenue">
          <Icona nome="copia" className="h-[17px] w-[17px]" /> Copia
        </button>
      </div>
    </li>
  )
}

export default function Chat() {
  const prima = useMemo(() => ricordata(), [])
  const lead = useDati(leggiLead)
  const inviati = useDati(leggiInviati)
  // 21/12, strada A: le date delle call vengono dal calendario
  const calendario = useDati(leggiCalendario)
  const { mostra, vista } = useAvviso()
  const [fatti, setFatti] = useState<Record<string, boolean>>({})
  const [, ridisegna] = useState(0)
  useEffect(() => { const t = window.setInterval(() => ridisegna((x) => x + 1), 60_000); return () => window.clearInterval(t) }, [])

  const ora = new Date()
  const tutti = aggancia(lead.dati ?? prima ?? [], calendario.dati, ora)
  const mandato = (c: string) => fatti[c] ?? inviati.dati?.has(c) ?? false
  const { adesso, dopo } = messaggi(tutti, ora)
  const daMandare = adesso.filter((m) => !mandato(m.chiave))
  const mandati = [...adesso, ...dopo].filter((m) => mandato(m.chiave))
  const inArrivo = dopo.filter((m) => !mandato(m.chiave))

  const segna = useCallback((m: Messaggio, si: boolean) => {
    setFatti((f) => ({ ...f, [m.chiave]: si }))
    void (si ? segnaInviato(m.chiave) : annullaInviato(m.chiave)).catch((e: unknown) => {
      setFatti((f) => ({ ...f, [m.chiave]: !si }))
      mostra({ testo: e instanceof Error ? e.message : 'Non ho salvato.' })
    })
  }, [mostra])

  const manda = useCallback((m: Messaggio) => {
    // si apre WhatsApp: il messaggio passa tra i mandati, con «Annulla» se poi non parte
    window.setTimeout(() => {
      segna(m, true)
      mostra({ testo: `Segnato come mandato a ${nome(m)}.`, annulla: () => segna(m, false) })
    }, 400)
  }, [segna, mostra])

  const copia = useCallback(async (m: Messaggio) => {
    try { await navigator.clipboard.writeText(m.testo) } catch { mostra({ testo: 'Non riesco a copiare. Tieni premuto sul testo.' }); return }
    mostra({ testo: 'Messaggio copiato.', annulla: undefined })
    if (!m.lead.telefono) segna(m, true)
  }, [mostra, segna])

  const errore = lead.errore && !tutti.length ? lead.errore : null

  return (
    <div className="mx-auto max-w-2xl pb-10">
      <h1 className="mb-4 font-titolo text-[28px] font-extrabold text-navy">Promemoria</h1>

      {errore ? <Errore testo={errore} riprova={() => { void lead.rifai() }} />
        : (lead.caricando && !tutti.length) || (inviati.caricando && !inviati.dati) ? <Carico righe={3} />
          : (
            <>
              <section className="mb-7">
                <h2 className="mb-2.5 flex items-center gap-2 font-titolo text-[16px] font-bold">
                  <span className="rounded-full bg-[#15803d] px-3 py-1 text-white">Da mandare</span>
                  <span className="font-sans text-[14px] font-semibold text-tenue">{daMandare.length}</span>
                </h2>
                {daMandare.length
                  ? <ul className="space-y-3">{daMandare.map((m) => <DaMandare key={m.chiave} m={m} ora={ora} manda={manda} copia={(x) => { void copia(x) }} />)}</ul>
                  : <Vuoto>Niente da mandare adesso. Quando è il momento ti arriva la notifica.</Vuoto>}
              </section>

              {inArrivo.length > 0 && (
                <section className="mb-7">
                  <h2 className="mb-2.5 flex items-center gap-2 font-titolo text-[16px] font-bold">
                    <span className="rounded-full bg-blu-scuro px-3 py-1 text-white">In arrivo</span>
                    <span className="font-sans text-[14px] font-semibold text-tenue">{inArrivo.length}</span>
                  </h2>
                  <ul className="carta divide-y divide-bordo">
                    {inArrivo.map((m) => (
                      <li key={m.chiave} className="flex items-center justify-between gap-3 px-4 py-3">
                        <div className="min-w-0">
                          <p className="truncate text-[15px] font-bold text-inchiostro">{nome(m)}</p>
                          <p className="truncate text-[13.5px] text-tenue">{[m.cosa, diChi(m)].filter(Boolean).join(', ')}</p>
                        </div>
                        <span className="shrink-0 text-right text-[13.5px] font-semibold text-inchiostro">
                          {giorno(m.da, ora) === 'oggi' ? 'Oggi' : giorno(m.da, ora) === 'domani' ? 'Domani' : giorno(m.da, ora)} {hhmm(m.da)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {mandati.length > 0 && (
                <section>
                  <h2 className="mb-2.5 flex items-center gap-2 font-titolo text-[16px] font-bold">
                    <span className="rounded-full bg-spento px-3 py-1 text-white">Mandati</span>
                    <span className="font-sans text-[14px] font-semibold text-tenue">{mandati.length}</span>
                  </h2>
                  <ul className="carta divide-y divide-bordo">
                    {mandati.map((m) => (
                      <li key={m.chiave} className="flex items-center justify-between gap-3 px-4 py-2.5">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Icona nome="ok" className="h-[18px] w-[18px] shrink-0 text-ok-segno" />
                          <p className="truncate text-[14.5px] text-inchiostro"><span className="font-semibold">{nome(m)}</span><span className="text-tenue">, {m.cosa.toLowerCase()}</span></p>
                        </div>
                        <button type="button" onClick={() => segna(m, false)}
                                className="min-h-11 shrink-0 rounded-lg px-2 text-[13.5px] font-semibold text-blu-scuro hover:underline">Rimetti</button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
      {vista}
    </div>
  )
}
