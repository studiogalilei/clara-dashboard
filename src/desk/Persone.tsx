// LE PERSONE DEL FUNNEL LINKEDIN (29/11/2026). Expandi manda richieste e messaggi da solo (oggi ai tour operator);
// qui Dre vede chi ha risposto, chi ha aperto il documento e a che punto e' ognuno, e scarica il documento
// «Gestionale Operativo AI» che il sistema prepara per ogni persona in campagna.
// Le conversazioni le fa Dre: il Desk non manda niente.
import { useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { Bottone, Carico, Errore, Icona, Vuoto } from '../ui/pezzi'
import { useAvviso, useDati } from '../ui/uso'

export interface Lead {
  id: string
  profilo: string
  nome: string | null
  cognome: string | null
  titolo: string | null
  azienda: string | null
  stato: 'in_campagna' | 'accettato' | 'risposto' | 'finito' | 'errore'
  accettato_il: string | null
  risposto_il: string | null
  ultima_risposta: string | null
  documento: string | null
  documento_nome: string | null
  doc_stato: 'in_corso' | 'pronto' | 'errore' | null
  doc_errore: string | null
  documento_aperto_il: string | null
  aperture: number
  taglia: 'piccolo' | 'medio' | 'strutturale' | null
  taglia_perche: string | null
}

const CAMPI = 'id,profilo,nome,cognome,titolo,azienda,stato,accettato_il,risposto_il,ultima_risposta,documento,documento_nome,doc_stato,doc_errore,documento_aperto_il,aperture,taglia,taglia_perche'

async function leggi(): Promise<Lead[]> {
  const { data, error } = await supabase.from('linkedin_lead').select(CAMPI)
    .in('stato', ['in_campagna', 'accettato', 'risposto', 'finito'])
    .order('risposto_il', { ascending: false, nullsFirst: false })
    .order('accettato_il', { ascending: false, nullsFirst: false })
    .limit(300)
  if (error) throw new Error(error.message)
  return (data ?? []) as Lead[]
}

async function scarica(l: Lead) {
  const finestra = window.open('', '_blank')
  const { data } = await supabase.storage.from('linkedin').createSignedUrl(l.documento!, 3600, { download: l.documento_nome || true })
  if (data?.signedUrl && finestra) finestra.location.href = data.signedUrl
  else finestra?.close()
}

const nomeDi = (l: Lead) => [l.nome, l.cognome].filter(Boolean).join(' ') || 'Senza nome'
const quando = (d: string) => new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })

function Documento({ l }: { l: Lead }) {
  if (l.documento) return <Bottone onClick={() => void scarica(l)}><Icona nome="scarica" className="h-4 w-4" /> Documento</Bottone>
  if (l.doc_stato === 'errore') return <span className="text-[13px] text-tenue" title={l.doc_errore ?? ''}>Documento non riuscito</span>
  return <span className="text-[13px] text-tenue">Documento in preparazione</span>
}

// La taglia del progetto immaginato nel documento (Dre, 1/12): «strutturale» vuol dire sopra circa 20.000 euro,
// l'unico caso in cui il documento parla di bandi. Serve a sapere con chi si parla prima della call.
function Taglia({ l }: { l: Lead }) {
  if (!l.taglia) return null
  const testo = l.taglia === 'strutturale' ? 'Progetto strutturale' : l.taglia === 'medio' ? 'Progetto medio' : 'Progetto piccolo'
  const stile = l.taglia === 'strutturale' ? 'bg-velo text-blu-scuro font-semibold' : 'bg-white text-tenue border border-bordo'
  return <span title={l.taglia_perche ?? ''} className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[12px] ${stile}`}>{testo}</span>
}

function Risposta({ l }: { l: Lead }) {
  return (
    <li className="rounded-2xl border border-bordo bg-white p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-titolo text-[18px] font-bold text-navy">{nomeDi(l)}</h3>
        {l.risposto_il && <span className="shrink-0 text-[13px] text-tenue">{quando(l.risposto_il)}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[14px] text-tenue">{l.azienda || l.titolo}</p>
        <Taglia l={l} />
      </div>
      {l.ultima_risposta && <p className="mt-3 rounded-xl bg-velo px-3 py-2 text-[15px] leading-relaxed text-inchiostro">«{l.ultima_risposta}»</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <a href="https://www.linkedin.com/messaging/" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-blu-scuro px-4 text-[14px] font-semibold text-white hover:bg-navy">
          Rispondi su LinkedIn <Icona nome="esterno" className="h-4 w-4" />
        </a>
        <Documento l={l} />
      </div>
    </li>
  )
}

function Riga({ l }: { l: Lead }) {
  const dove = l.documento_aperto_il ? `Ha aperto il documento il ${quando(l.documento_aperto_il)}`
    : l.accettato_il ? `Ha accettato il ${quando(l.accettato_il)}`
      : 'Richiesta in corso'
  return (
    <li className="flex min-h-16 items-center justify-between gap-3 border-b border-bordo py-3 last:border-b-0">
      <div className="min-w-0">
        <div className="flex min-w-0 items-center gap-2">
          <a href={l.profilo} target="_blank" rel="noreferrer" className="block truncate text-[15px] font-semibold text-navy hover:underline">{nomeDi(l)}</a>
          <Taglia l={l} />
        </div>
        <p className="truncate text-[13px] text-tenue">{[l.azienda, dove].filter(Boolean).join(', ')}</p>
      </div>
      <div className="shrink-0"><Documento l={l} /></div>
    </li>
  )
}

export default function Persone() {
  const { dati, errore, caricando, rifai } = useDati(leggi)
  const ricarica = useCallback(() => { void rifai() }, [rifai])
  const { vista } = useAvviso()
  const tutti = dati ?? []
  const risposte = tutti.filter((l) => l.stato === 'risposto')
  const aperti = tutti.filter((l) => l.stato !== 'risposto' && l.documento_aperto_il)
  const altri = tutti.filter((l) => l.stato !== 'risposto' && !l.documento_aperto_il)
  const numeri = [
    { n: tutti.length, d: 'in campagna' },
    { n: tutti.filter((l) => l.accettato_il).length, d: 'hanno accettato' },
    { n: risposte.length, d: 'hanno risposto' },
    { n: tutti.filter((l) => l.documento_aperto_il).length, d: 'hanno aperto il documento' },
  ]

  return (
    <div className="mx-auto max-w-2xl pb-10">
      <h1 className="mb-4 font-titolo text-[28px] font-extrabold text-navy">Persone</h1>
      {errore ? <Errore testo={errore} riprova={ricarica} />
        : caricando && !dati ? <Carico righe={3} />
          : !tutti.length ? <Vuoto>Nessuna persona in campagna per ora.</Vuoto>
            : (
              <>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {numeri.map((x) => (
                    <div key={x.d} className="rounded-2xl border border-bordo bg-white px-4 py-3">
                      <p className="font-titolo text-[24px] font-extrabold text-navy">{x.n}</p>
                      <p className="text-[13px] text-tenue">{x.d}</p>
                    </div>
                  ))}
                </div>
                {!!risposte.length && (
                  <section className="mt-8">
                    <h2 className="font-titolo text-[20px] font-bold text-navy">Ti hanno risposto</h2>
                    <ul className="mt-3 space-y-3">{risposte.map((l) => <Risposta key={l.id} l={l} />)}</ul>
                  </section>
                )}
                {!!aperti.length && (
                  <section className="mt-8">
                    <h2 className="font-titolo text-[20px] font-bold text-navy">Hanno aperto il documento</h2>
                    <ul className="mt-3 rounded-2xl border border-bordo bg-white px-4">{aperti.map((l) => <Riga key={l.id} l={l} />)}</ul>
                  </section>
                )}
                <section className="mt-8">
                  <h2 className="font-titolo text-[20px] font-bold text-navy">In campagna</h2>
                  <ul className="mt-3 rounded-2xl border border-bordo bg-white px-4">{altri.map((l) => <Riga key={l.id} l={l} />)}</ul>
                </section>
              </>
            )}
      {vista}
    </div>
  )
}
