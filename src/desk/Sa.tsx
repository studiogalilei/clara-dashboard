// IL SALES ASSISTANT (10/12/2026). Dre: «una breccia tra me e te nel Desk, il Sales Assistant: da lì scrivo di
// settare le cose in calendario, ti carico i documenti che mi mandano e ti dico di aggiornarmi la preparazione, anche
// in drag and drop dal computer, così non devo tornare su Claude ogni volta».
// Una chat sola: Dre scrive (e allega), la routine di Claude sul suo abbonamento fa e risponde qui (sa_desk.py).
import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { Carico, Errore, Icona } from '../ui/pezzi'
import { useAvviso, useDati } from '../ui/uso'
import { apriAllegato, ascoltaSa, leggiSa, mandaSa, type Allegato, type MessaggioSa } from './datiSa'

const IDEE = [
  'Sposta la call di … a lunedì alle 15',
  'Aggiorna la preparazione di … con questo documento',
  'Cosa ho in calendario domani?',
]
const MAX_MB = 20

const hhmm = (s: string) => new Date(s).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
function giorno(s: string): string {
  const d = new Date(s); const oggi = new Date(); const ieri = new Date(Date.now() - 86_400_000)
  if (d.toDateString() === oggi.toDateString()) return 'Oggi'
  if (d.toDateString() === ieri.toDateString()) return 'Ieri'
  return d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^\w/, (c) => c.toUpperCase())
}

function Chip({ a, mio }: { a: Allegato; mio: boolean }) {
  const apri = async () => { const u = await apriAllegato(a); if (u) window.open(u, '_blank', 'noopener') }
  return (
    <button type="button" onClick={() => { void apri() }}
            className={`inline-flex max-w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13.5px] font-semibold transition-colors duration-150 ${mio ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-white text-inchiostro hover:bg-bordo'}`}>
      <Icona nome="file" className="h-4 w-4 shrink-0" /><span className="truncate">{a.nome}</span>
    </button>
  )
}

function Bolla({ m }: { m: MessaggioSa }) {
  const mio = m.da === 'dre'
  return (
    <li className={`flex ${mio ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${mio ? 'rounded-br-md bg-navy text-white' : 'rounded-bl-md bg-white text-inchiostro shadow-carta'}`}>
        {m.testo && <p className="whitespace-pre-line break-words text-[15px] leading-relaxed">{m.testo}</p>}
        {m.allegati.length > 0 && <div className={`flex flex-wrap gap-1.5 ${m.testo ? 'mt-2' : ''}`}>{m.allegati.map((a) => <Chip key={a.percorso || a.nome} a={a} mio={mio} />)}</div>}
        <p className={`mt-1 text-right text-[11.5px] ${mio ? 'text-white/65' : 'text-spento'}`}>{hhmm(m.creato)}</p>
      </div>
    </li>
  )
}

export default function Sa() {
  const msg = useDati(leggiSa)
  const { mostra, vista } = useAvviso()
  const [testo, setTesto] = useState('')
  const [file, setFile] = useState<File[]>([])
  const [invio, setInvio] = useState(false)
  const [sopra, setSopra] = useState(false)
  const [subito, setSubito] = useState<boolean | null>(null)
  const scelta = useRef<HTMLInputElement>(null)
  const campo = useRef<HTMLTextAreaElement>(null)
  const fondo = useRef<HTMLDivElement>(null)
  const { rifai } = msg

  useEffect(() => ascoltaSa(() => { void rifai() }), [rifai])
  const lista = msg.dati ?? []
  useEffect(() => { fondo.current?.scrollIntoView({ block: 'end' }) }, [lista.length])
  // il campo cresce con il testo, fino a sei righe
  useEffect(() => { const c = campo.current; if (c) { c.style.height = 'auto'; c.style.height = `${Math.min(c.scrollHeight, 160)}px` } }, [testo])

  const aggiungi = useCallback((nuovi: FileList | File[] | null) => {
    const tutti = Array.from(nuovi ?? [])
    const grandi = tutti.filter((f) => f.size > MAX_MB * 1_048_576)
    if (grandi.length) mostra({ testo: `${grandi[0].name} supera ${MAX_MB} MB.` })
    setFile((f) => [...f, ...tutti.filter((x) => x.size <= MAX_MB * 1_048_576)].slice(0, 8))
  }, [mostra])

  const manda = async () => {
    const t = testo.trim()
    if ((!t && !file.length) || invio) return
    setInvio(true)
    try {
      setSubito(await mandaSa(t, file))
      setTesto(''); setFile([])
      await rifai()
    } catch (e) {
      mostra({ testo: e instanceof Error ? e.message : 'Non ho mandato il messaggio.' })
    } finally { setInvio(false) }
  }

  const ultimo = [...lista].reverse().find((m) => m.da === 'dre')
  const aspetta = ultimo && (ultimo.stato === 'nuovo' || ultimo.stato === 'in_corso')

  return (
    <div className="relative mx-auto flex min-h-[calc(100dvh-120px)] max-w-2xl flex-col lg:min-h-[calc(100dvh-64px)]"
         onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setSopra(true) } }}
         onDragLeave={(e) => { if (e.currentTarget === e.target || !e.currentTarget.contains(e.relatedTarget as Node)) setSopra(false) }}
         onDrop={(e) => { e.preventDefault(); setSopra(false); aggiungi(e.dataTransfer.files) }}>
      <h1 className="mb-4 font-titolo text-[28px] font-extrabold text-navy">S.A.</h1>

      <div className="flex-1">
        {msg.errore && !lista.length ? <Errore testo={msg.errore} riprova={() => { void rifai() }} />
          : msg.caricando ? <Carico righe={3} />
            : !lista.length ? (
              <div className="pt-6">
                <p className="mb-3 text-[15px] text-tenue">Chiedimi qualcosa o trascina qui un documento.</p>
                <div className="flex flex-col items-start gap-2">
                  {IDEE.map((i) => (
                    <button key={i} type="button" onClick={() => { setTesto(i); campo.current?.focus() }}
                            className="min-h-11 rounded-full border border-bordo bg-white px-4 text-[14px] font-semibold text-inchiostro transition-colors duration-150 hover:border-tenue">{i}</button>
                  ))}
                </div>
              </div>
            ) : (
              <ul className="space-y-2.5 pb-4">
                {lista.map((m, i) => (
                  <Fragment key={m.id}>
                    {(i === 0 || giorno(lista[i - 1].creato) !== giorno(m.creato)) && (
                      <li className="my-3 text-center text-[12.5px] font-semibold text-spento">{giorno(m.creato)}</li>
                    )}
                    <Bolla m={m} />
                  </Fragment>
                ))}
                {aspetta && (
                  <li className="flex items-center gap-2 pl-1 text-[13.5px] text-tenue" aria-live="polite">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-blu motion-reduce:animate-none" />
                    {ultimo.stato === 'in_corso' ? 'Ci sto lavorando.' : subito ? 'Ricevuto. Ti rispondo qui tra pochi minuti.' : subito === false ? 'Ricevuto. Ti rispondo qui entro l\'ora.' : 'Ricevuto. Ti rispondo qui appena lo prendo.'}
                  </li>
                )}
              </ul>
            )}
        <div ref={fondo} />
      </div>

      <div className="sticky bottom-[calc(68px+env(safe-area-inset-bottom))] z-10 -mx-1 bg-fondo px-1 pb-2 pt-2 lg:bottom-0 lg:pb-4">
        {file.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {file.map((f, i) => (
              <span key={`${f.name}-${i}`} className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-bordo bg-white py-1 pl-2.5 pr-1 text-[13.5px] font-semibold">
                <Icona nome="file" className="h-4 w-4 shrink-0 text-tenue" /><span className="truncate">{f.name}</span>
                <button type="button" aria-label={`Togli ${f.name}`} onClick={() => setFile((x) => x.filter((_, j) => j !== i))}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-tenue hover:bg-velo hover:text-inchiostro">
                  <Icona nome="chiudi" className="h-4 w-4" />
                </button>
              </span>
            ))}
          </div>
        )}
        <div className="flex items-end gap-2 rounded-2xl border border-bordo bg-white p-1.5 shadow-carta focus-within:border-blu">
          <button type="button" aria-label="Allega un file" onClick={() => scelta.current?.click()}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-tenue transition-colors duration-150 hover:bg-velo hover:text-inchiostro">
            <Icona nome="graffetta" className="h-5 w-5" />
          </button>
          <input ref={scelta} type="file" multiple className="hidden" onChange={(e) => { aggiungi(e.target.files); e.target.value = '' }} />
          <label htmlFor="sa-testo" className="sr-only">Scrivi al Sales Assistant</label>
          <textarea id="sa-testo" ref={campo} rows={1} value={testo} onChange={(e) => setTesto(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(pointer: fine)').matches) { e.preventDefault(); void manda() } }}
                    placeholder="Scrivi un messaggio"
                    className="max-h-40 min-h-11 flex-1 resize-none bg-transparent px-1 py-2.5 text-[15.5px] leading-snug text-inchiostro outline-none placeholder:text-spento" />
          <button type="button" aria-label="Manda" onClick={() => { void manda() }} disabled={invio || (!testo.trim() && !file.length)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy text-white transition-colors duration-150 hover:bg-navy-scuro disabled:bg-bordo disabled:text-spento">
            <Icona nome="invia" className="h-[18px] w-[18px]" />
          </button>
        </div>
      </div>

      {sopra && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-3xl border-2 border-dashed border-blu bg-noi-fondo/90">
          <p className="flex items-center gap-2 text-[16px] font-bold text-blu-scuro"><Icona nome="file" className="h-5 w-5" /> Lascia qui il file</p>
        </div>
      )}
      {vista}
    </div>
  )
}
