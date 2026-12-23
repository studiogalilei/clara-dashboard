// LA CALL (23/12/2026). Dre: «dammi la possibilita' di riprogrammare le call, e metti ordine in quella parte». Prima la call
// stava in quattro punti della scheda (prenotata online, imposta, in calendario, quando lo senti) e per cambiarla si finiva a
// farne un'altra: un lead si e' trovato con due inviti. Adesso c'e' un riquadro solo. Se la call c'e' si entra, si sposta o si
// annulla; se non c'e' si imposta. «Imposta» non compare finche' ce n'e' una in arrivo: e' quello che faceva nascere il doppione.
// Ogni invito, spostamento o disdetta parte solo dal clic di Dre, e prima del clic la scheda dice a chi arriva cosa.
import { useState } from 'react'
import { Icona } from '../ui/pezzi'
import { giornoOra, perInput, type Campi } from './datiLead'
import { TIPI_CALL, annullaCall, daSolo, impostaCall, inCall, nomeCall, spostaCall, type Call, type LeadPiu, type TipoCall } from './datiCall'
import { Griglia, Sezione } from './pezziLead'
import { propostaCall } from './regoleChat'

const CAMPO = 'mt-1 block min-h-11 w-full rounded-[10px] border border-bordo bg-white px-3 text-[16px] text-inchiostro focus:border-blu-scuro focus:outline-none'
const PRIMO = 'inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-navy px-3 text-[15px] font-semibold text-white hover:bg-navy-scuro disabled:opacity-50'
const SECONDO = 'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[10px] bg-velo px-4 text-[15px] font-semibold text-inchiostro hover:bg-bordo disabled:opacity-50'
/** Il calendario a schermo cambia subito; quello vero si rilegge dopo e ci mette qualche secondo. */
export type Cambia = (come: (call: Call[]) => Call[]) => void
const minuscola = (t: string) => t.charAt(0).toLowerCase() + t.slice(1)

/** 22/12, Dre: «Imposta call». Tipo, giorno e ora; premi e al lead arriva l'invito con il Meet, senza aprire il calendario.
 *  L'invito parte solo dal tasto: e' il clic di Dre a decidere. */
function ImpostaCall({ l, salva, fatto, chiudi }: { l: LeadPiu; salva: (c: Campi) => void; fatto: (m: string, c: Call) => void; chiudi: () => void }) {
  const [tipo, setTipo] = useState<TipoCall>(l.stato === 'Call offerta' || l.stato === 'Offerte da preparare' ? 'proposta' : l.stato === 'Follow-up' ? 'allineamento' : 'conoscitiva')
  const [quando, setQuando] = useState(() => perInput((l.data && new Date(l.data) > new Date() ? new Date(l.data) : propostaCall(new Date())).toISOString()))
  const [stato, setStato] = useState<'pronto' | 'invio' | 'errore'>('pronto')
  const [messaggio, setMessaggio] = useState('')
  const t = TIPI_CALL.find((x) => x.tipo === tipo)!
  const nomi = Object.fromEntries(TIPI_CALL.map((x) => [x.nome, x.tipo])) as Record<string, TipoCall>
  const imposta = async () => {
    if (stato === 'invio') return
    setStato('invio')
    try {
      const r = await impostaCall(l, tipo, new Date(quando))
      salva({ ...(t.stato ? { stato: t.stato } : {}), data: r.inizio })
      fatto(`Invito mandato a ${l.email}: ${t.nome}, ${giornoOra(r.inizio).toLowerCase()}.`, {
        id: r.id, inizio: r.inizio, fine: new Date(new Date(r.inizio).getTime() + t.minuti * 60_000).toISOString(), titolo: `${t.nome} · Studio Galilei`,
        link: r.link, apri: r.apri, ospiti: [{ email: l.email.trim().toLowerCase(), risposta: '' }], calendari: [], squadra: [],
      })
    } catch (e) {
      setStato('errore')
      setMessaggio(e instanceof Error ? e.message : 'Non sono riuscito a impostare la call.')
    }
  }
  return (
      <div className="border-t border-bordo p-3">
        <Griglia valori={TIPI_CALL.map((x) => x.nome)} scelto={t.nome} cambia={(n) => setTipo(nomi[n])} />
        <label className="mt-3 block text-[14px] font-semibold text-inchiostro">Giorno e ora
          <input type="datetime-local" value={quando} onChange={(e) => setQuando(e.target.value)}
                 className="mt-1 block min-h-11 w-full rounded-[10px] border border-bordo bg-white px-3 text-[16px] text-inchiostro focus:border-blu-scuro focus:outline-none" />
        </label>
        <p className="mt-2 text-[13.5px] text-inchiostro">
          {l.email ? <>Dura {t.minuti} minuti. A <b>{l.email}</b> arriva l’invito «{t.nome} · Studio Galilei» con il link Meet.</> : <b className="text-no-testo">Manca la mail del lead: aggiungila nel foglio prima di impostare la call.</b>}
        </p>
        {stato === 'errore' && <p role="alert" className="mt-2 rounded-[10px] bg-no-fondo px-3 py-2 text-[14px] font-semibold text-no-testo">{messaggio}</p>}
        <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => { void imposta() }} disabled={!l.email || !quando || stato === 'invio'}
                    className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-navy px-4 text-[15px] font-semibold text-white hover:bg-navy-scuro disabled:opacity-50">
              {stato === 'invio' ? 'Mando l’invito…' : 'Imposta e manda l’invito'}
            </button>
          <button type="button" onClick={chiudi} disabled={stato === 'invio'} className="inline-flex min-h-11 items-center rounded-[10px] bg-velo px-4 text-[15px] font-semibold text-inchiostro hover:bg-bordo">
            Annulla
          </button>
        </div>
      </div>
  )
}

const aOra = (c: Call, inizio: string): Call => ({ ...c, inizio, fine: new Date(new Date(inizio).getTime() + new Date(c.fine).getTime() - new Date(c.inizio).getTime()).toISOString() })

/** Una call: quando, come collegarsi, e i due modi di cambiarla. */
function UnaCall({ l, c, sola, salva, cambia, detto }: {
  l: LeadPiu; c: Call; sola: boolean; salva: (c: Campi) => void
  cambia: Cambia; detto: (m: string, ok: boolean) => void
}) {
  const [apre, setApre] = useState<'' | 'sposta' | 'annulla'>('')
  const [quando, setQuando] = useState('')
  const [invio, setInvio] = useState(false)
  const [errore, setErrore] = useState('')
  const passata = new Date(c.inizio) < new Date()
  const scelta = quando ? new Date(quando) : null
  const uguale = !!scelta && Math.abs(scelta.getTime() - new Date(c.inizio).getTime()) < 60_000
  const pronta = !!scelta && scelta > new Date() && !uguale
  // il foglio segue la call, ma il promemoria che si e' segnato Dre non si tocca
  const segue = sola && !l.richiamo && inCall(l)
  const apri = (a: 'sposta' | 'annulla') => { setApre(apre === a ? '' : a); setErrore(''); if (a === 'sposta') setQuando(passata ? '' : perInput(c.inizio)) }
  const fai = async (cosa: () => Promise<void>) => {
    if (invio) return
    setInvio(true); setErrore('')
    try { await cosa(); setApre('') } catch (e) { setErrore(e instanceof Error ? e.message : 'Non ci sono riuscito.') }
    setInvio(false)
  }
  const sposta = () => fai(async () => {
    const r = await spostaCall(l, c, scelta!)
    if (segue) salva({ data: r.inizio })
    cambia((tutte) => tutte.map((x) => (x.id === c.id ? aOra(x, r.inizio) : x)))
    const ora = minuscola(giornoOra(r.inizio))
    if (r.resta) detto(`Invito nuovo mandato per ${ora}, ma la call vecchia è ancora in calendario: annullala.`, false)
    else detto(r.nuova ? `Spostata a ${ora}. A ${l.email} arrivano la disdetta della vecchia e l’invito nuovo.` : `Spostata a ${ora}. A ${l.email} arriva l’invito aggiornato.`, true)
  })
  const annulla = () => fai(async () => {
    const d = new Date(); d.setSeconds(0, 0)
    const adesso = segue ? d.toISOString() : undefined
    await annullaCall(l, c, adesso)
    if (adesso) salva({ data: adesso })
    cambia((tutte) => tutte.filter((x) => x.id !== c.id))
    detto(`Call di ${minuscola(giornoOra(c.inizio))} annullata. A ${l.email} arriva la disdetta.`, true)
  })
  return (
    <div className="border-t border-bordo first:border-t-0">
      <div className="p-3">
        <p className="text-[17px] font-bold leading-snug text-navy">{giornoOra(c.inizio)}</p>
        <p className="text-[14px] text-inchiostro">{nomeCall(c)}{daSolo(c) ? ', prenotata da lui online' : ''}{passata ? ', già cominciata' : ''}</p>
        <div className="mt-2.5 flex gap-2">
          {c.link && <a href={c.link} target="_blank" rel="noreferrer" className={PRIMO}><Icona nome="esterno" className="h-[18px] w-[18px]" />Entra</a>}
          <button type="button" onClick={() => apri('sposta')} aria-expanded={apre === 'sposta'} className={`${SECONDO} flex-1`}><Icona nome="oggi" className="h-[18px] w-[18px]" />Sposta</button>
        </div>
        <div className="mt-1 flex flex-wrap justify-between gap-x-4">
          {c.apri && <a href={c.apri} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center text-[14px] font-semibold text-blu-scuro hover:underline">Apri in Google Calendar</a>}
          {!passata && <button type="button" onClick={() => apri('annulla')} aria-expanded={apre === 'annulla'} className="inline-flex min-h-10 items-center text-[14px] font-semibold text-no-testo hover:underline">Annulla la call</button>}
        </div>
      </div>
      {apre === 'sposta' && (
        <div className="border-t border-bordo bg-velo/60 p-3">
          <label className="block text-[14px] font-semibold text-inchiostro">Nuovo giorno e ora
            <input type="datetime-local" value={quando} onChange={(e) => { setQuando(e.target.value); setErrore('') }} className={CAMPO} />
          </label>
          <p className="mt-2 text-[13.5px] text-inchiostro">
            {!scelta ? 'Scegli quando.' : uguale ? 'Scegli un orario diverso da quello di adesso.' : !pronta ? 'Quest’ora è già passata.' : <>A <b className="break-all">{l.email}</b> arriva l’invito aggiornato a {minuscola(giornoOra(scelta.toISOString()))}.</>}
          </p>
          {errore && <p role="alert" className="mt-2 rounded-[10px] bg-no-fondo px-3 py-2 text-[14px] font-semibold text-no-testo">{errore}</p>}
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => { void sposta() }} disabled={!pronta || invio} className={PRIMO}>{invio ? 'La sposto…' : 'Sposta e avvisa'}</button>
            <button type="button" onClick={() => setApre('')} disabled={invio} className={`${SECONDO} bg-white ring-1 ring-bordo`}>Lascia così</button>
          </div>
        </div>
      )}
      {apre === 'annulla' && (
        <div className="border-t border-bordo bg-no-fondo p-3">
          <p className="text-[14.5px] font-semibold text-inchiostro">Annulli la call di {minuscola(giornoOra(c.inizio))}?</p>
          <p className="mt-0.5 text-[13.5px] text-inchiostro">A <b className="break-all">{l.email}</b> arriva la disdetta.{sola ? ' Il lead torna in Da seguire.' : ''}</p>
          {errore && <p role="alert" className="mt-2 rounded-[10px] bg-white px-3 py-2 text-[14px] font-semibold text-no-testo">{errore}</p>}
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => { void annulla() }} disabled={invio} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-[10px] bg-no-segno px-3 text-[15px] font-semibold text-white hover:bg-no-testo disabled:opacity-50">{invio ? 'La annullo…' : 'Annulla e avvisa'}</button>
            <button type="button" onClick={() => setApre('')} disabled={invio} className={`${SECONDO} bg-white ring-1 ring-bordo`}>Tienila</button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function LaCall({ l, cal, salva, cambia }: { l: LeadPiu; cal: boolean; salva: (c: Campi) => void; cambia: Cambia }) {
  const [nuova, setNuova] = useState(false)
  const [esito, setEsito] = useState<{ testo: string; ok: boolean } | null>(null)
  const call = l.call ? [l.call, ...(l.altre ?? [])] : []
  const inArrivo = call.filter((c) => new Date(c.inizio) > new Date())
  const manca = cal && inCall(l) && !call.length
  return (
    <Sezione titolo={inArrivo.length > 1 ? 'Le call' : 'La call'}>
      <div className={`overflow-hidden rounded-[12px] border ${manca ? 'border-no-bordo' : 'border-bordo'}`}>
        {inArrivo.length > 1 && <p className="border-b border-attesa-bordo bg-attesa-fondo px-3 py-2 text-[14px] font-semibold text-attesa-testo">Ha {inArrivo.length} call in calendario. Annulla quella che non vale più.</p>}
        {call.map((c) => (
          <UnaCall key={c.id} l={l} c={c} sola={call.length === 1} salva={salva} cambia={cambia} detto={(testo, ok) => setEsito({ testo, ok })} />
        ))}
        {!inArrivo.length && !nuova && (
          <div className={`p-3 ${call.length ? 'border-t border-bordo' : ''}`}>
            {!call.length && <p className={`mb-2.5 text-[14.5px] ${manca ? 'font-semibold text-no-testo' : 'text-inchiostro'}`}>{!cal ? 'Il calendario non si legge adesso.' : manca ? 'Nessun invito in calendario.' : 'Nessuna call fissata.'}</p>}
            <button type="button" onClick={() => { setNuova(true); setEsito(null) }} className={`${call.length ? SECONDO : PRIMO} w-full`}><Icona nome="oggi" className="h-[18px] w-[18px]" />{call.length ? 'Imposta la prossima call' : 'Imposta una call'}</button>
          </div>
        )}
        {!inArrivo.length && nuova && <ImpostaCall l={l} salva={salva} chiudi={() => setNuova(false)} fatto={(m, c) => { setNuova(false); setEsito({ testo: m, ok: true }); cambia((tutte) => [...tutte, c]) }} />}
      </div>
      {esito && <p role={esito.ok ? 'status' : 'alert'} className={`mt-2 rounded-[10px] px-3 py-2.5 text-[14px] font-semibold ${esito.ok ? 'bg-ok-fondo text-ok-testo' : 'bg-no-fondo text-no-testo'}`}>{esito.testo}</p>}
    </Sezione>
  )
}
