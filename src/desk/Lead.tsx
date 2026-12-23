// I LEAD (8/12/2026). Dre: «aggiornami il desk con sta roba in modo clean, cosi' posso avere i lead e tutto
// gestibile li' da telefono in easy». Il foglio «Lead Touris» resta la fonte (lo usano anche Carlo e Giacomo):
// qui si vede chi c'e' da sentire, in ordine di tempo, e si chiama o si scrive con un tocco. La scheda cambia
// stato, data, chi lo segue e la nota, e il foglio si aggiorna e si riordina da solo.
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Carico, Errore, Icona, Vuoto } from '../ui/pezzi'
import { useAvviso, useDati } from '../ui/uso'
import { Foglio } from './Linkedin'
import Notifiche from './Notifiche'
import { LINK_CAL, apriWhatsapp, dalModulo, giorno, messaggi, propostaCall, testoNuovo, type Messaggio } from './regoleChat'
import { leggiInviati, segnaInviato } from './datiChat'
import { TIPI_CALL, aggancia, callSenzaLead, chiaveLead, daFissare, impostaCall, inCall, leggiCalendario, prossimaData, trova, type LeadPiu, type TipoCall } from './datiCall'
import { Codice } from './Squadra'
import { condividi, leggiCondivisi, leggiPersone, mettiScheda } from './datiProgetti'
import { leggiOrdine, ordineLocale, salvaOrdine } from './datiOrdine'
import { doppioniDi, eDoppione, leggiInfo, leggiScheda, linkGranolaTutti, salvaInfo, sitoDi, testoScheda, type Voce } from './datiInfo'
import { leggiPrenotazioni, prenotazioneDi } from './datiPrenotazioni'
import {
  CHI, ORIGINI, PERSO, STATI, USCITE, aggiornaLead, chiuso, gruppo, leggiLead, nuovoLead, perInput, quando, ricordata, whatsapp,
  type Campi, type Lead as LeadT, type Nuovo, type Stato,
} from './datiLead'

// 9/12, Dre: tutti gli stati in verde, in rosso solo «Non risponde» e «Perso» (10/12: «Da chiamare» bianco su giallo).
const VERDE = 'bg-ok-fondo text-ok-testo border border-ok-bordo'
const ROSSO = 'bg-no-fondo text-no-testo border border-no-bordo'
// 10/12, Dre: «Da chiamare» bianco su giallo, che si vede subito chi c'e' da sentire
const GIALLO = 'bg-giallo-segno text-white border border-giallo-segno'
const TONO: Record<Stato, string> = {
  'Da chiamare': GIALLO, 'Call conoscitiva': VERDE, 'Offerte da preparare': VERDE, 'Call offerta': VERDE,
  'Follow-up': VERDE, 'Vinto': VERDE, 'Non risponde': ROSSO, 'Perso': ROSSO,
}
// nella scheda: lo stato scelto e' tinto del suo colore, gli altri grigio chiaro; il pallino dice il colore sempre
const SCELTO_VERDE = 'bg-ok-fondo text-ok-testo ring-1 ring-ok-bordo'
const SCELTO_ROSSO = 'bg-no-fondo text-no-testo ring-1 ring-no-bordo'
const SCELTO_GIALLO = 'bg-giallo-segno text-white ring-1 ring-giallo-segno'
const SCELTO: Record<Stato, string> = {
  'Da chiamare': SCELTO_GIALLO, 'Call conoscitiva': SCELTO_VERDE, 'Offerte da preparare': SCELTO_VERDE, 'Call offerta': SCELTO_VERDE,
  'Follow-up': SCELTO_VERDE, 'Vinto': SCELTO_VERDE, 'Non risponde': SCELTO_ROSSO, 'Perso': SCELTO_ROSSO,
}
const PUNTO: Record<Stato, string> = {
  'Da chiamare': 'bg-giallo-segno', 'Call conoscitiva': 'bg-ok-segno', 'Offerte da preparare': 'bg-ok-segno', 'Call offerta': 'bg-ok-segno',
  'Follow-up': 'bg-ok-segno', 'Vinto': 'bg-ok-segno', 'Non risponde': 'bg-no-segno', 'Perso': 'bg-no-segno',
}

// 9/12, Dre: niente «Adesso», quello rimasto indietro sta in Oggi. Oggi verde, domani blu, i giorni dopo gialli,
// ognuno col suo titolo con la data come su Google Calendar («giovedì 10/12», «martedì 19/01»).
type Fascia = { chiave: string; titolo: string; colore: string; ordine: number }
function fascia(l: LeadT, ora = new Date()): Fascia {
  const g = gruppo(l, ora)
  if (g === 'Adesso' || g === 'Oggi') return { chiave: 'oggi', titolo: `Oggi ${ora.getDate()}/${String(ora.getMonth() + 1).padStart(2, '0')}`, colore: 'bg-[#15803d] !text-white', ordine: 0 }
  if (g === 'Senza data' || !l.data) return { chiave: 'senza', titolo: 'Senza data', colore: 'bg-spento !text-white', ordine: Infinity }
  const d = new Date(l.data)
  const giorno = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const titolo = `${giorno.toLocaleDateString('it-IT', { weekday: 'long' })} ${giorno.getDate()}/${String(giorno.getMonth() + 1).padStart(2, '0')}`
  return { chiave: String(giorno.getTime()), titolo, colore: g === 'Domani' ? 'bg-blu-scuro !text-white' : 'bg-giallo-segno !text-inchiostro', ordine: giorno.getTime() }
}

function Pillola({ stato }: { stato: LeadT['stato'] }) {
  if (!stato) return null
  return <span className={`inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-[12.5px] font-semibold ${TONO[stato]}`}>{stato}</span>
}

/** Il link della call, se e' oggi: dal calendario, o dal foglio finche' il calendario non e' collegato. */
function linkDiOggi(l: LeadPiu, ora: Date): string {
  const link = l.call?.link || (inCall(l) ? l.link : '')
  const inizio = l.call?.inizio || l.data
  if (!link || !inizio) return ''
  const d = new Date(inizio)
  return d.toDateString() === ora.toDateString() ? link : ''
}

/** I gesti da telefono, grandi e rotondi a destra della carta. 22/12, Dre: «mantieni la versione di prima,
 *  pero' con Entra»: se la call e' oggi il primo tasto e' Entra, poi chiama; se no chiama e WhatsApp. */
function Gesti({ l }: { l: LeadPiu }) {
  const ferma = (e: React.MouseEvent) => e.stopPropagation()
  const entra = linkDiOggi(l, new Date())
  const tondo = 'flex h-11 w-11 items-center justify-center rounded-xl'
  const chiama = l.telefono && (
    <a href={`tel:${l.telefono.replace(/\s/g, '')}`} onClick={ferma} aria-label={`Chiama ${l.nome}`}
       className={`${tondo} ${entra ? 'bg-velo text-inchiostro hover:bg-bordo' : 'bg-ok-segno text-white hover:bg-ok-testo'}`}>
      <Icona nome="telefono" className="h-[19px] w-[19px]" />
    </a>
  )
  if (entra) {
    return (
      <div className="flex shrink-0 items-center gap-1.5">
        <a href={entra} target="_blank" rel="noreferrer" onClick={ferma} aria-label={`Entra nella call con ${l.nome}`}
           className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-ok-segno px-3.5 text-[14.5px] font-semibold text-white hover:bg-ok-testo">
          <Icona nome="esterno" className="h-[18px] w-[18px]" /> Entra
        </a>
        {chiama}
      </div>
    )
  }
  if (!l.telefono) return null
  // 10/12, Dre: a chi e' «Da chiamare» WhatsApp si apre con il primo messaggio gia' scritto (regoleChat.ts, testoNuovo)
  const daScrivere = l.stato === 'Da chiamare' && dalModulo(l)
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      {chiama}
      <a href={daScrivere ? apriWhatsapp(l.telefono, testoNuovo(l, new Date())) : whatsapp(l.telefono)} target="_blank" rel="noreferrer"
         onClick={(e) => { ferma(e); if (daScrivere) void segnaInviato(`${l.id}|nuovo`).catch(() => undefined) }}
         aria-label={daScrivere ? `Scrivi a ${l.nome} su WhatsApp, con il messaggio pronto` : `WhatsApp a ${l.nome}`}
         className={`${tondo} bg-velo text-inchiostro hover:bg-bordo`}>
        <Icona nome="whatsapp" className="h-[19px] w-[19px]" />
      </a>
    </div>
  )
}

/** Ha scelto l'orario da solo: lo dice il foglio («Call dal calendario») o la prenotazione arrivata dal sito. */
const haPrenotato = (l: LeadPiu) => l.calendario || !!l.prenotazione

function Carta({ l, cal, apri, azione, nota, promemoria, rif, stile, maniglia, preso }: {
  l: LeadPiu; cal: boolean; apri: () => void; azione?: React.ReactNode; nota?: string
  /** il promemoria da mandare adesso: un tasto viola sotto il nome */
  promemoria?: { tasto: React.ReactNode }
  /** per spostarla nella lista: il posto, lo stile mentre si muove, la maniglia a sinistra */
  rif?: (el: HTMLLIElement | null) => void; stile?: CSSProperties; maniglia?: React.ReactNode; preso?: boolean
}) {
  const ora = new Date()
  const mostrata = prossimaData(l, ora)
  const q = quando({ ...l, data: mostrata }, ora)
  // la call si dice a parte quando l'ora a destra e' un'altra cosa (il promemoria di Dre)
  const altraCall = l.call && new Date(l.call.fine) > ora && l.call.inizio !== mostrata ? new Date(l.call.inizio) : null
  const senzaInvito = daFissare([l], cal).length > 0
  return (
    <li ref={rif} style={stile} className={`carta flex flex-wrap items-center hover:border-tenue ${preso ? 'relative z-10 shadow-lg ring-2 ring-blu-scuro' : ''}`}>
      {maniglia}
      <div role="button" tabIndex={0} onClick={apri} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); apri() } }}
           className={`flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-3.5 pr-4 ${maniglia ? 'pl-1' : 'pl-4'}`}>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate text-[16px] font-bold text-inchiostro">{l.nome || l.telefono}</p>
            {q.testo && <span className={`shrink-0 text-[13.5px] font-semibold ${q.ritardo ? 'text-no-testo' : 'text-inchiostro'}`}>{q.testo}</span>}
          </div>
          {l.azienda && <p className="truncate text-[14px] text-tenue">{l.azienda}</p>}
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <Pillola stato={l.stato} />
            <Codice codice={l.codice} />
            {haPrenotato(l) && inCall(l) && <span className="inline-flex shrink-0 items-center rounded-md bg-blu-scuro px-2 py-0.5 text-[12.5px] font-semibold text-white">Prenotata online</span>}
            {l.chi && <span className="text-[13px] font-semibold text-inchiostro">{l.chi}</span>}
            {senzaInvito && <span className="text-[13px] font-semibold text-no-testo">Nessun invito in calendario</span>}
          </div>
          {l.richiamo === mostrata && l.richiamo && <p className="mt-1 text-[13.5px] font-semibold text-inchiostro">Da risentire</p>}
          {altraCall && <p className="mt-1 text-[13.5px] font-semibold text-blu-scuro">Call {giorno(altraCall, ora)} alle {altraCall.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</p>}
          {nota && <p className="mt-1 text-[13.5px] font-semibold text-blu-scuro">{nota}</p>}
        </div>
        {azione ?? <Gesti l={l} />}
      </div>
      {promemoria && <div className={`-mt-1 mb-3 basis-full pr-4 ${maniglia ? 'pl-10' : 'pl-4'}`}>{promemoria.tasto}</div>}
    </li>
  )
}

/** 22/12, Dre: «spostare in alto e in basso i lead, come su Trello». Solo l'ordine nel suo gruppo: data e stato non
 *  cambiano. Si trascina dalla maniglia a sinistra (il resto della carta scorre e apre come prima). */
function CartaSpostabile(p: React.ComponentProps<typeof Carta>) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: p.l.id })
  return (
    <Carta {...p} rif={setNodeRef} preso={isDragging}
           stile={{ transform: CSS.Transform.toString(transform), transition }}
           maniglia={
             <button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners}
                     aria-label={`Sposta ${p.l.nome || 'il lead'} in alto o in basso`}
                     className="ml-1 flex h-11 w-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-inchiostro hover:bg-velo active:cursor-grabbing">
               <Icona nome="maniglia" className="h-5 w-5" />
             </button>} />
  )
}

const SPUNTA = 'M20 6L9 17l-5-5'

/** Una scelta fra poche voci, a griglia: tocchi e basta. Quella scelta ha il suo colore e la spunta. */
function Griglia<T extends string>({ valori, scelto, cambia, toni, punti, destra }: {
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
        <span className="min-w-0 flex-1">{v}</span>
        {si && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0" aria-hidden="true"><path d={SPUNTA} /></svg>}
      </button>
    )
  }
}

/** Tre voci in fila, come un interruttore: per chi lo segue. Toccare quella scelta la toglie. */
function Segmenti<T extends string>({ valori, scelto, cambia }: { valori: readonly T[]; scelto: string; cambia: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {valori.map((v) => (
        <button key={v} type="button" aria-pressed={v === scelto} onClick={() => cambia(v)}
                className={`min-h-10 rounded-full px-4 text-[14.5px] font-semibold transition-colors duration-150 ${v === scelto ? 'bg-navy text-white' : 'bg-velo text-inchiostro hover:bg-bordo'}`}>
          {v}
        </button>
      ))}
    </div>
  )
}

function Sezione({ titolo, children }: { titolo: string; children: React.ReactNode }) {
  return (
    <section className="mt-6 first:mt-0">
      <h3 className="mb-2 text-[13.5px] font-bold text-inchiostro">{titolo}</h3>
      {children}
    </section>
  )
}

const giornoOra = (iso: string) => {
  const d = new Date(iso)
  const g = d.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'long' })
  return `${g.charAt(0).toUpperCase()}${g.slice(1)}, ${d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}`
}

/** Scorciatoie per la data: un tocco invece del calendario. */
function scorciatoie(): Array<{ nome: string; d: Date }> {
  const tra = (giorni: number, h: number, m = 0) => { const d = new Date(); d.setDate(d.getDate() + giorni); d.setHours(h, m, 0, 0); return d }
  const fraUnOra = new Date(Date.now() + 3_600_000); fraUnOra.setMinutes(fraUnOra.getMinutes() < 30 ? 30 : 60, 0, 0)
  const lunedi = tra((8 - new Date().getDay()) % 7 || 7, 10)
  return [
    { nome: 'Tra un’ora', d: fraUnOra },
    { nome: 'Domani 10:00', d: tra(1, 10) },
    { nome: 'Domani 15:00', d: tra(1, 15) },
    { nome: 'Tra 3 giorni', d: tra(3, 10) },
    { nome: 'Lunedì', d: lunedi },
  ]
}

/** 22/12, Dre: «Imposta call». Tipo, giorno e ora; premi e al lead arriva l'invito con il Meet, senza aprire il calendario.
 *  L'invito parte solo dal tasto: e' il clic di Dre a decidere. */
function ImpostaCall({ l, salva, fatto }: { l: LeadPiu; salva: (c: Campi) => void; fatto: () => void }) {
  const [aperto, setAperto] = useState(false)
  const [tipo, setTipo] = useState<TipoCall>(l.stato === 'Call offerta' || l.stato === 'Offerte da preparare' ? 'proposta' : l.stato === 'Follow-up' ? 'allineamento' : 'conoscitiva')
  const [quando, setQuando] = useState(() => perInput((l.data && new Date(l.data) > new Date() ? new Date(l.data) : propostaCall(new Date())).toISOString()))
  const [stato, setStato] = useState<'pronto' | 'invio' | 'ok' | 'errore'>('pronto')
  const [messaggio, setMessaggio] = useState('')
  const t = TIPI_CALL.find((x) => x.tipo === tipo)!
  const nomi = Object.fromEntries(TIPI_CALL.map((x) => [x.nome, x.tipo])) as Record<string, TipoCall>
  const imposta = async () => {
    if (stato === 'invio') return
    setStato('invio')
    try {
      const r = await impostaCall(l, tipo, new Date(quando))
      salva({ ...(t.stato ? { stato: t.stato } : {}), data: r.inizio })
      setStato('ok')
      setMessaggio(`Invito mandato a ${l.email}: ${t.nome}, ${giornoOra(r.inizio)}.`)
      fatto()
    } catch (e) {
      setStato('errore')
      setMessaggio(e instanceof Error ? e.message : 'Non sono riuscito a impostare la call.')
    }
  }
  if (!aperto) {
    return (
      <button type="button" onClick={() => { setAperto(true); setStato('pronto') }}
              className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-[10px] text-[14px] font-semibold text-blu-scuro hover:underline">
        <Icona nome="piu" className="h-4 w-4" /> Imposta call con invito
      </button>
    )
  }
  return (
    <Sezione titolo="Imposta call">
      <div className="rounded-xl border border-bordo p-3">
        <Griglia valori={TIPI_CALL.map((x) => x.nome)} scelto={t.nome} cambia={(n) => setTipo(nomi[n])} />
        <label className="mt-3 block text-[14px] font-semibold text-inchiostro">Giorno e ora
          <input type="datetime-local" value={quando} onChange={(e) => setQuando(e.target.value)}
                 className="mt-1 block min-h-11 w-full rounded-[10px] border border-bordo bg-white px-3 text-[16px] text-inchiostro focus:border-blu-scuro focus:outline-none" />
        </label>
        <p className="mt-2 text-[13.5px] text-inchiostro">
          {l.email ? <>Dura {t.minuti} minuti. A <b>{l.email}</b> arriva l’invito «{t.nome} · Studio Galilei» con il link Meet.</> : <b className="text-no-testo">Manca la mail del lead: aggiungila nel foglio prima di impostare la call.</b>}
        </p>
        {stato === 'ok' && <p role="status" className="mt-2 rounded-[10px] bg-ok-fondo px-3 py-2 text-[14px] font-semibold text-ok-testo">{messaggio}</p>}
        {stato === 'errore' && <p role="alert" className="mt-2 rounded-[10px] bg-no-fondo px-3 py-2 text-[14px] font-semibold text-no-testo">{messaggio}</p>}
        <div className="mt-3 flex gap-2">
          {stato !== 'ok' && (
            <button type="button" onClick={() => { void imposta() }} disabled={!l.email || !quando || stato === 'invio'}
                    className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-ok-segno px-4 text-[15px] font-semibold text-white hover:bg-ok-testo disabled:opacity-50">
              {stato === 'invio' ? 'Mando l’invito…' : 'Imposta e manda l’invito'}
            </button>
          )}
          <button type="button" onClick={() => setAperto(false)} className="inline-flex min-h-11 items-center rounded-[10px] bg-velo px-4 text-[15px] font-semibold text-inchiostro hover:bg-bordo">
            {stato === 'ok' ? 'Chiudi' : 'Annulla'}
          </button>
        </div>
      </div>
    </Sezione>
  )
}

/** 22/12, Dre: «un pulsante condividi: arriva alla sua parte, cosi' vede questi contatti e scrive le note». Le persone
 *  a cui passarlo stanno nel database (desk_collaboratori). */
function Condividi({ l }: { l: LeadPiu }) {
  const gente = useDati(leggiPersone)
  const fatti = useDati(leggiCondivisi)
  const [invio, setInvio] = useState<string | null>(null)
  const [esito, setEsito] = useState<{ ok: boolean; testo: string } | null>(null)
  const gia = fatti.dati?.get(chiaveLead(l)) ?? []
  const vai = async (email: string, nome: string) => {
    if (invio) return
    setInvio(email); setEsito(null)
    try { const voci = await leggiInfo(l.id).catch(() => []); await condividi(l, email, testoScheda(l, leggiScheda(l.scheda ?? ''), voci)); await fatti.rifai(); setEsito({ ok: true, testo: `Condiviso con ${nome}: lo trova in Progetti.` }) } catch (e) { setEsito({ ok: false, testo: e instanceof Error ? e.message : 'Non sono riuscito.' }) }
    setInvio(null)
  }
  if (!gente.dati?.length) return null
  return (
    <div className="mt-2">
      <div className="flex flex-wrap gap-2">
        {gente.dati.map((x) => gia.includes(x.email)
          ? <span key={x.email} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-ok-fondo px-3 text-[15px] font-semibold text-ok-testo"><Icona nome="ok" className="h-5 w-5" /> Condiviso con {x.nome}</span>
          : <button key={x.email} type="button" onClick={() => { void vai(x.email, x.nome) }} disabled={!!invio}
                    className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-velo px-3 text-[15px] font-semibold text-inchiostro hover:bg-bordo disabled:opacity-50">
              <Icona nome="cartella" className="h-5 w-5" /> {invio === x.email ? 'Condivido…' : `Condividi con ${x.nome}`}
            </button>)}
      </div>
      {esito && <p role={esito.ok ? 'status' : 'alert'} className={`mt-2 rounded-[10px] px-3 py-2.5 text-[14.5px] font-semibold ${esito.ok ? 'bg-ok-fondo text-ok-testo' : 'bg-no-fondo text-no-testo'}`}>{esito.testo}</p>}
    </div>
  )
}

// 22/12, Dre: «sotto il nome del lead, tutto in ordine, tipo il client ID: il codice, il sito, il referente… e la
// possibilita' di inserire altre info, non tutto aperto». In cima: quello che si sa (foglio e ricerca di desk-aziende,
// che parte da sola su ogni lead nuovo), poi le info aggiunte a mano e il tasto «Aggiungi info».
const ETICHETTE = ['Altro referente', 'Altro numero', 'Altra email', 'Call Granola', 'Altro'] as const

function SchedaCliente({ l }: { l: LeadPiu }) {
  const a = useMemo(() => leggiScheda(l.scheda ?? ''), [l.scheda])
  const sito = sitoDi(l, a)
  const [voci, setVoci] = useState<Voce[]>([])
  const [errore, setErrore] = useState('')
  const [apri, setApri] = useState(false)
  const [etichetta, setEtichetta] = useState<string>(ETICHETTE[0])
  const [altra, setAltra] = useState('')
  const [valore, setValore] = useState('')
  const [letto, setLetto] = useState(false)
  useEffect(() => { leggiInfo(l.id).then((v) => { setVoci(v); setLetto(true) }, (e: Error) => setErrore(e.message)) }, [l.id])
  // se il cliente e' condiviso, il progetto di Okay e Andrea ha sempre la scheda aggiornata
  useEffect(() => { if (letto) void mettiScheda(l, testoScheda(l, a, voci)).catch(() => undefined) }, [letto, l, a, voci])
  const granola = linkGranolaTutti(l.note, voci)
  const scrivi = (v: Voce[]) => { const prima = voci; setVoci(v); setErrore(''); salvaInfo(l.id, v).catch((e: Error) => { setVoci(prima); setErrore(e.message) }) }
  const aggiungi = () => {
    const nome = etichetta === 'Altro' ? (altra.trim() || 'Info') : etichetta
    if (!valore.trim()) return
    scrivi([...voci, { etichetta: nome, valore: valore.trim() }])
    setValore(''); setAltra(''); setApri(false)
  }
  const dove = a ? [a.citta, a.dal && `dal ${a.dal}`, a.dipendenti && `${a.dipendenti} dipendenti`].filter(Boolean).join(', ') : ''
  const righe: Array<[string, React.ReactNode]> = [
    ['Referente', l.nome],
    ['Azienda', (a?.trovata && a.ragione) || l.azienda],
    ['Sito', sito && <a key="sito" href={`https://${sito}`} target="_blank" rel="noreferrer" className="font-semibold text-blu-scuro underline underline-offset-2">{sito}</a>],
    ['Dove', dove],
    ['P.IVA', a?.piva],
    ['Cosa fanno', a?.cosa],
    ['Bilancio', a?.bilancio],
    ...granola.map((g, i): [string, React.ReactNode] => [granola.length > 1 ? `Granola ${i + 1}` : 'Granola', (
      <a key={g} href={g} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-blu-scuro underline underline-offset-2"><Icona nome="file" className="h-4 w-4" />Apri la call</a>
    )]),
    ...voci.filter((v) => !/granola/i.test(v.valore)).map((v): [string, React.ReactNode] => [v.etichetta, (
      <span key={v.etichetta + v.valore} className="flex items-start justify-between gap-2">
        <span className="select-all break-words">{v.valore}</span>
        <button type="button" onClick={() => scrivi(voci.filter((x) => x !== v))} aria-label={`Togli ${v.etichetta}`}
                className="-my-1 shrink-0 rounded-md px-2 py-1 text-[13px] font-semibold text-no-testo hover:bg-no-fondo">Togli</button>
      </span>
    )]),
  ]
  return (
    <section aria-label="Scheda cliente" className="mb-4 rounded-[12px] border border-bordo">
      <div className="flex items-center justify-between gap-2 border-b border-bordo px-3 py-2">
        <h3 className="text-[13.5px] font-bold text-inchiostro">Scheda cliente</h3>
        <Codice codice={l.codice} />
      </div>
      <dl className="divide-y divide-bordo text-[14.5px]">
        {righe.filter(([, v]) => v).map(([k, v], i) => (
          <div key={`${k}-${i}`} className="grid grid-cols-[92px_1fr] gap-2 px-3 py-2">
            <dt className="text-[13px] text-tenue">{k}</dt>
            <dd className="min-w-0 break-words font-semibold text-inchiostro">{v}</dd>
          </div>
        ))}
      </dl>
      {a?.dubbio && <p className="border-t border-bordo bg-attesa-fondo px-3 py-2 text-[13.5px] text-attesa-testo">{a.dubbio}</p>}
      {!a && !chiuso(l) && <p className="border-t border-bordo px-3 py-2 text-[13.5px] text-inchiostro">La ricerca sull’azienda parte da sola: arriva qui entro pochi minuti.</p>}
      {a && !a.trovata && <p className="border-t border-bordo px-3 py-2 text-[13.5px] text-inchiostro">Azienda non trovata con certezza nei registri pubblici.</p>}
      {errore && <p className="border-t border-bordo px-3 py-2 text-[13.5px] font-semibold text-no-testo">{errore}</p>}
      {apri ? (
        <div className="space-y-2 border-t border-bordo px-3 py-3">
          <div className="flex flex-wrap gap-1.5">
            {ETICHETTE.map((e) => (
              <button key={e} type="button" onClick={() => setEtichetta(e)} aria-pressed={etichetta === e}
                      className={`min-h-9 rounded-[10px] border px-3 text-[13.5px] font-semibold ${etichetta === e ? 'border-navy bg-navy text-white' : 'border-bordo bg-white text-inchiostro hover:border-tenue'}`}>{e}</button>
            ))}
          </div>
          {etichetta === 'Altro' && <input value={altra} onChange={(e) => setAltra(e.target.value)} placeholder="Che cos’è (es. Commercialista)" aria-label="Che cos’è" className={campo} />}
          <input value={valore} onChange={(e) => setValore(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') aggiungi() }} autoFocus
                 placeholder={etichetta === 'Altro numero' ? '+39 …' : etichetta === 'Altra email' ? 'nome@azienda.it' : etichetta === 'Call Granola' ? 'Incolla il link della call' : 'Scrivi qui'} aria-label={etichetta} className={campo} />
          <div className="flex gap-2">
            <button type="button" onClick={aggiungi} disabled={!valore.trim()} className="min-h-11 flex-1 rounded-[10px] bg-navy px-3 text-[14.5px] font-semibold text-white hover:bg-navy-scuro disabled:opacity-50">Salva</button>
            <button type="button" onClick={() => setApri(false)} className="min-h-11 rounded-[10px] bg-velo px-4 text-[14.5px] font-semibold text-inchiostro hover:bg-bordo">Annulla</button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setApri(true)} className="flex min-h-11 w-full items-center justify-center gap-1.5 border-t border-bordo text-[14px] font-semibold text-blu-scuro hover:bg-velo">
          <Icona nome="piu" className="h-4 w-4" />Aggiungi info
        </button>
      )}
    </section>
  )
}

// 22/12, Dre: «eliminare selezionando che e' un doppione». Il Desk lo vede da solo (stesso numero o stessa email) e
// chiede quale tenere: quello tolto diventa Perso con la nota «Doppione di …» e sparisce dal Desk (nel foglio resta).
function Doppioni({ l, altri, togli, apri }: { l: LeadPiu; altri: LeadPiu[]; togli: (c: Campi) => void; apri: (id: string) => void }) {
  if (!altri.length) return null
  const o = altri[0]
  const info = (x: LeadPiu) => [x.arrivato && `arrivato ${giornoOra(x.arrivato)}`, x.stato].filter(Boolean).join(', ')
  return (
    <div className="mb-4 rounded-[12px] border border-attesa-bordo bg-attesa-fondo px-3 py-3">
      <p className="text-[14.5px] font-semibold text-attesa-testo">Sembra un doppione</p>
      <p className="mt-0.5 text-[14px] text-inchiostro">
        Stesso {o.telefono && o.telefono.replace(/\D/g, '').slice(-9) === l.telefono.replace(/\D/g, '').slice(-9) ? 'numero' : 'indirizzo email'} di <b>{o.nome || o.telefono}</b> ({info(o)}).
        Questo: {info(l)}.
      </p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        <button type="button" onClick={() => togli({ stato: 'Perso', perso: 'Altro', note: `Doppione di ${o.nome || o.telefono}.${l.note ? ' ' + l.note : ''}` })}
                className="min-h-10 rounded-[10px] bg-no-segno px-3 text-[14px] font-semibold text-white hover:bg-no-testo">È un doppione: togli questo</button>
        <button type="button" onClick={() => apri(o.id)} className="min-h-10 rounded-[10px] bg-white px-3 text-[14px] font-semibold text-inchiostro ring-1 ring-bordo hover:ring-tenue">Apri l’altro</button>
      </div>
    </div>
  )
}

// 23/12, Dre: «ha prenotato una call dal sito lasciando le info e tutto: collegamelo in modo che abbia le informazioni li'».
// Subito sotto la scheda cliente: che ha prenotato lui, e quello che ha scritto e toccato sul sito.
function DalSito({ l }: { l: LeadPiu }) {
  if (!haPrenotato(l)) return null
  const p = l.prenotazione
  const righe: Array<[string, string]> = [
    ...(l.problema ? [['Dal modulo', l.problema] as [string, string]] : []),
    ...(l.partenze ? [['Partenze in alta stagione', l.partenze] as [string, string]] : []),
    ...(p?.risposte ?? []).map((v): [string, string] => [v.etichetta, v.valore]),
  ]
  return (
    <section aria-label="Prenotata online" className="mb-4 overflow-hidden rounded-[12px] border border-blu-scuro">
      <div className="bg-blu-scuro px-3 py-2 text-white">
        <h3 className="text-[14px] font-bold">Call prenotata online</h3>
        {l.call && <p className="text-[13.5px]">{giornoOra(l.call.inizio)}</p>}
      </div>
      {righe.length > 0 && (
        <dl className="divide-y divide-bordo text-[14.5px]">
          {righe.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[130px_1fr] gap-2 px-3 py-2">
              <dt className="text-[13px] text-tenue">{k}</dt>
              <dd className="min-w-0 break-words font-semibold text-inchiostro">{v}</dd>
            </div>
          ))}
        </dl>
      )}
      {!p?.risposte.length && <p className={`px-3 py-2 text-[13.5px] text-inchiostro ${righe.length ? 'border-t border-bordo' : ''}`}>Nessuna risposta alle domande veloci: chiedile in call.</p>}
    </section>
  )
}

function Scheda({ l, salva, chiudi, cal, ricaricaCal, altri, apri }: { l: LeadPiu; salva: (c: Campi) => void; chiudi: () => void; cal: boolean; ricaricaCal: () => void; altri: LeadPiu[]; apri: (id: string) => void }) {
  const [nota, setNota] = useState(l.note)
  const t = useRef(0)
  const scriviNota = (v: string) => { setNota(v); window.clearTimeout(t.current); t.current = window.setTimeout(() => salva({ note: v }), 900) }
  const esci = () => { window.clearTimeout(t.current); if (nota !== l.note) salva({ note: nota }); chiudi() }
  const call = inCall(l)
  // sempre in vista, anche con una call in calendario (Dre, 22/12): e' il suo promemoria, la call e' un'altra cosa
  const segnata = call && l.call ? l.richiamo ?? '' : l.data
  const titoloData = call && !cal ? 'Quando è la call' : l.stato === 'Offerte da preparare' ? 'Entro quando' : l.stato === 'Follow-up' ? 'Quando lo ricontatti' : chiuso(l) ? 'Data' : 'Quando lo senti'
  // le due offerte si preparano in 48 ore (funnel, passo 05): scegliendo lo stato la scadenza si mette da sola
  const scegli = (s: Stato) => salva(s === 'Offerte da preparare' && l.stato !== s ? { stato: s, data: new Date(Date.now() + 48 * 3600000).toISOString() } : { stato: s })
  const sotto = l.azienda || undefined
  const tasto = 'flex h-[58px] flex-col items-center justify-center gap-1 rounded-xl text-[13px] font-semibold transition-colors duration-150'
  return (
    <Foglio titolo={l.nome || l.telefono} sotto={sotto} chiudi={esci}>
      <Doppioni l={l} altri={altri} togli={(c) => { salva(c); chiudi() }} apri={apri} />
      <SchedaCliente l={l} />
      <DalSito l={l} />
      <div className="grid grid-cols-3 gap-2">
        {l.telefono && <a href={`tel:${l.telefono.replace(/\s/g, '')}`} className={`${tasto} bg-ok-segno text-white hover:bg-ok-testo`}><Icona nome="telefono" className="h-5 w-5" />Chiama</a>}
        {l.telefono && <a href={whatsapp(l.telefono)} target="_blank" rel="noreferrer" className={`${tasto} bg-velo text-inchiostro hover:bg-bordo`}><Icona nome="whatsapp" className="h-5 w-5" />WhatsApp</a>}
        {l.email && <a href={`mailto:${l.email}`} className={`${tasto} bg-velo text-inchiostro hover:bg-bordo`}><Icona nome="mail" className="h-5 w-5" />Email</a>}
      </div>

      <Sezione titolo="Stato">
        <Griglia valori={STATI} destra={USCITE} scelto={l.stato} toni={SCELTO} punti={PUNTO} cambia={scegli} />
      </Sezione>

      {l.stato === 'Perso' && (
        <Sezione titolo="Perché si è perso">
          <Griglia valori={PERSO} scelto={l.perso} cambia={(p) => salva({ perso: p })} />
        </Sezione>
      )}

      <Sezione titolo={titoloData}>
        {/* la riga si tocca e si apre il calendario del telefono: niente campo che esce dai bordi */}
        <label className="relative flex min-h-12 cursor-pointer items-center gap-3 rounded-[10px] bg-velo px-3 hover:bg-bordo">
          <Icona nome="oggi" className="h-5 w-5 shrink-0 text-inchiostro" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15.5px] font-semibold text-inchiostro">{segnata ? giornoOra(segnata) : 'Nessun promemoria'}</span>
          </span>
          <span className="shrink-0 text-[13.5px] font-semibold text-blu-scuro">{segnata ? 'Cambia' : 'Scegli'}</span>
          <input type="datetime-local" value={perInput(segnata)} aria-label={titoloData}
                 onClick={(e) => { try { e.currentTarget.showPicker() } catch { /* il telefono lo apre da solo */ } }}
                 onChange={(e) => { if (e.target.value) salva({ data: new Date(e.target.value).toISOString() }) }}
                 className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        </label>
        {!chiuso(l) && (
          <div className="-mx-5 mt-2 flex gap-1.5 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
            {scorciatoie().map((s) => (
              <button key={s.nome} type="button" onClick={() => salva({ data: s.d.toISOString() })}
                      className="min-h-9 shrink-0 rounded-[10px] border border-bordo bg-white px-3 text-[13.5px] font-semibold text-inchiostro transition-colors duration-150 hover:border-tenue">{s.nome}</button>
            ))}
          </div>
        )}
        {/* la data del foglio uguale alla call = nessun promemoria */}
        {l.richiamo && l.call && (
          <button type="button" onClick={() => salva({ data: l.call!.inizio })}
                  className="mt-1 inline-flex min-h-11 items-center text-[14px] font-semibold text-blu-scuro hover:underline">Fatto, togli il promemoria</button>
        )}
      </Sezione>

      {!chiuso(l) && <ImpostaCall key={l.id} l={l} salva={salva} fatto={ricaricaCal} />}
      <Condividi l={l} />

      {l.cartella && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {l.cartella && <a href={l.cartella} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] bg-velo px-3 text-[14px] font-semibold text-inchiostro hover:bg-bordo"><Icona nome="cartella" className="h-4 w-4" />Cartella</a>}
        </div>
      )}

      {l.call && (
        <Sezione titolo="In calendario">
          <div className="rounded-[10px] border border-ok-bordo bg-ok-fondo px-3 py-2.5">
            <p className="text-[15.5px] font-semibold text-ok-testo">{giornoOra(l.call.inizio)}</p>
            <p className="text-[14px] text-inchiostro">{l.call.titolo}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {l.call.link && <a href={l.call.link} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center rounded-[10px] bg-ok-segno px-3 text-[14px] font-semibold text-white hover:bg-ok-testo">Entra nella call</a>}
              {l.call.apri && <a href={l.call.apri} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center rounded-[10px] bg-white px-3 text-[14px] font-semibold text-inchiostro ring-1 ring-bordo hover:ring-tenue">Apri l’invito</a>}
            </div>
            <p className="mt-2 text-[13.5px] text-inchiostro">Per spostarla, sposta l’invito in Google Calendar: il Desk si aggiorna da solo.</p>
          </div>
        </Sezione>
      )}

      {call && cal && !l.call && (
        <Sezione titolo="In calendario">
          <div className="rounded-[10px] border border-no-bordo bg-no-fondo px-3 py-2.5">
            <p className="text-[15px] font-semibold text-no-testo">Nessun invito in calendario per {l.email || 'questo lead'}.</p>
            <p className="mt-1 text-[14px] text-inchiostro">Usa «Imposta call con invito» qui sopra: l’invito parte da solo.</p>
          </div>
        </Sezione>
      )}

      <Sezione titolo="Chi lo segue">
        <Segmenti valori={CHI} scelto={l.chi} cambia={(c) => salva({ chi: c === l.chi ? '' : c })} />
      </Sezione>

      <Sezione titolo="Nota">
        <textarea value={nota} onChange={(e) => scriviNota(e.target.value)} rows={3} aria-label="Nota"
                  placeholder="Si salva da sola"
                  className="w-full resize-y rounded-[10px] border border-giallo-bordo bg-giallo-fondo px-3 py-2.5 text-[16px] leading-relaxed text-inchiostro placeholder:text-spento focus:border-giallo-segno focus:outline-none" />
      </Sezione>

      {l.domande && (
        <Sezione titolo="La scheda di Clara">
          <dl className="divide-y divide-bordo rounded-[10px] border border-bordo text-[14.5px]">
            {[['Domande su misura', l.domande]].filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="px-3 py-2.5">
                <dt className="text-[13px] text-tenue">{k}</dt>
                <dd className="whitespace-pre-line break-words text-inchiostro">{v}</dd>
              </div>
            ))}
          </dl>
        </Sezione>
      )}

      {(l.problema || l.partenze || l.telefono || l.email || l.da_dove) && (
        <Sezione titolo="Dal modulo">
          <dl className="divide-y divide-bordo rounded-[10px] border border-bordo text-[14.5px]">
            {[
              // chi ha prenotato da solo li ha gia' in alto (DalSito)
              ['Cosa gli fa perdere tempo', haPrenotato(l) ? '' : l.problema],
              ['Partenze in alta stagione', haPrenotato(l) ? '' : l.partenze],
              ['Telefono', l.telefono],
              ['Email', l.email],
              ['Da dove', l.da_dove],
              ['Arrivato', l.arrivato ? giornoOra(l.arrivato) : ''],
            ].filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="px-3 py-2.5">
                <dt className="text-[13px] text-tenue">{k}</dt>
                <dd className="select-all break-words font-semibold text-inchiostro">{v}</dd>
              </div>
            ))}
          </dl>
        </Sezione>
      )}
    </Foglio>
  )
}

const campo = 'mt-1 min-h-12 w-full rounded-[10px] border border-bordo bg-white px-3 text-[16px] text-inchiostro focus:border-blu-scuro focus:outline-none'

/** Chi scrive su WhatsApp o chiama senza passare dal modulo: lo metti tu, finisce nel foglio come gli altri. */
function NuovoLead({ crea, chiudi }: { crea: (n: Nuovo) => Promise<void>; chiudi: () => void }) {
  const [n, setN] = useState<Nuovo>({ nome: '', azienda: '', telefono: '', email: '', da_dove: 'WhatsApp', note: '' })
  const [invio, setInvio] = useState(false)
  const [errore, setErrore] = useState<string | null>(null)
  const metti = (k: keyof Nuovo) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setN({ ...n, [k]: e.target.value })
  const pronto = n.nome.trim() && (n.telefono.replace(/\D/g, '').length >= 6 || n.email.includes('@'))
  const vai = async () => {
    setInvio(true); setErrore(null)
    try { await crea(n); chiudi() } catch (e) { setErrore(e instanceof Error ? e.message : 'Non l’ho salvato.'); setInvio(false) }
  }
  return (
    <Foglio titolo="Nuovo lead" chiudi={chiudi}>
      <form onSubmit={(e) => { e.preventDefault(); if (pronto) void vai() }} className="space-y-3">
        <label className="block"><span className="text-[14px] font-semibold text-inchiostro">Nome</span>
          <input value={n.nome} onChange={metti('nome')} autoComplete="off" className={campo} /></label>
        <label className="block"><span className="text-[14px] font-semibold text-inchiostro">Azienda</span>
          <input value={n.azienda} onChange={metti('azienda')} autoComplete="off" className={campo} /></label>
        <label className="block"><span className="text-[14px] font-semibold text-inchiostro">Telefono</span>
          <input value={n.telefono} onChange={metti('telefono')} type="tel" inputMode="tel" autoComplete="off" className={campo} /></label>
        <label className="block"><span className="text-[14px] font-semibold text-inchiostro">Email</span>
          <input value={n.email} onChange={metti('email')} type="email" inputMode="email" autoComplete="off" className={campo} /></label>
        <div>
          <span className="text-[14px] font-semibold text-inchiostro">Da dove</span>
          <div className="mt-1"><Segmenti valori={ORIGINI} scelto={n.da_dove} cambia={(v) => setN({ ...n, da_dove: v })} /></div>
        </div>
        <label className="block"><span className="text-[14px] font-semibold text-inchiostro">Nota</span>
          <textarea value={n.note} onChange={metti('note')} rows={2} className={`${campo} py-2.5`} /></label>
        {errore && <p role="alert" className="text-[14px] font-semibold text-no-testo">{errore}</p>}
        <button type="submit" disabled={!pronto || invio}
                className="min-h-12 w-full rounded-[10px] bg-blu-scuro text-[16px] font-semibold text-white hover:bg-navy disabled:opacity-50">
          {invio ? 'Lo metto nel foglio…' : 'Aggiungi'}
        </button>
      </form>
    </Foglio>
  )
}

// 10/12, Dre: la presentazione di Touris scaricabile; 22/12: il link del suo calendario (non piu' Matteo).
// Due tasti piccoli in una riga, invece di due riquadri: la pagina resta pulita.
const PRESENTAZIONE = `${import.meta.env.BASE_URL}touris-presentazione.pdf`

function Strumenti({ avvisa }: { avvisa: (t: string) => void }) {
  const copia = async (testo: string, detto: string) => {
    try { await navigator.clipboard.writeText(testo) } catch {
      const t = document.createElement('textarea'); t.value = testo; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove()
    }
    avvisa(detto)
  }
  const manda = async () => {
    const link = new URL(PRESENTAZIONE, window.location.origin).href
    if (navigator.share) { try { await navigator.share({ title: 'Touris, il gestionale su misura per tour operator', url: link }) } catch { /* annullato */ } return }
    await copia(link, 'Link della presentazione copiato.')
  }
  const chip = 'inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-bordo bg-white px-3 text-[13.5px] font-semibold text-inchiostro transition-colors duration-150 hover:border-tenue'
  return (
    <div className="-mx-[max(0.875rem,env(safe-area-inset-left))] mb-2 flex gap-2 overflow-x-auto px-[max(0.875rem,env(safe-area-inset-left))] pb-1 [scrollbar-width:none] lg:mx-0 lg:px-0">
      <button type="button" onClick={() => { void copia(LINK_CAL, 'Link del tuo calendario copiato. Incollalo nel messaggio.') }} className={chip}>
        <Icona nome="copia" className="h-4 w-4" /> Link calendario
      </button>
      <a href={PRESENTAZIONE} download="Touris - Presentazione.pdf" className={chip}><Icona nome="scarica" className="h-4 w-4" /> Presentazione</a>
      <button type="button" onClick={() => { void manda() }} className={chip}><Icona nome="esterno" className="h-4 w-4" /> Manda presentazione</button>
    </div>
  )
}

// 22/12, Dre: «un bottone solo, Filtri: si apre un riquadro con la lista, deseleziono quelli che non mi interessano».
// Poi: «al massimo cinque, in fila, ognuno un'azione». Quattro: Oggi, Da chiamare (anche chi e' rimasto indietro e le
// call senza invito), Prossimi giorni, Promemoria da inviare. Un lead si vede se sta in almeno un filtro spuntato;
// con tutto spuntato si vede la lista intera. La scelta resta anche riaprendo il Desk.
type Filtro = 'oggi' | 'chiamare' | 'prossimi' | 'promemoria'
const FILTRI: Array<[Filtro, string]> = [['oggi', 'Oggi'], ['chiamare', 'Da chiamare'], ['prossimi', 'Prossimi giorni'], ['promemoria', 'Promemoria da inviare']]
const FILTRO_SALVATO = 'desk-filtri-4'

function Spunta({ nome, si, quanti, cambia }: { nome: string; si: boolean; quanti: number; cambia: () => void }) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-[10px] px-2 hover:bg-velo">
      <input type="checkbox" checked={si} onChange={cambia} className="h-5 w-5 shrink-0 accent-[var(--color-blu-scuro)]" />
      <span className="flex-1 text-[15.5px] font-semibold text-inchiostro">{nome}</span>
      <span className="text-[14px] text-inchiostro">{quanti}</span>
    </label>
  )
}

const CAMPO_CERCA = 'min-h-11 w-full rounded-xl border border-bordo bg-white pl-10 pr-3 text-[16px] text-inchiostro placeholder:text-tenue focus:border-blu-scuro focus:outline-none'

export default function Lead({ chiusi }: { chiusi: boolean; email?: string }) {
  const prima = useMemo(() => ricordata(), [])
  const { dati, setDati, errore, caricando, rifai } = useDati(leggiLead)
  const calendario = useDati(leggiCalendario)
  const prenotazioni = useDati(leggiPrenotazioni)
  const { mostra, vista: avviso } = useAvviso()
  const [aperto, setAperto] = useState<string | null>(null)
  const [nuovo, setNuovo] = useState(false)
  const [cerca, setCerca] = useState('')
  const [tolti, setToltiStato] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(FILTRO_SALVATO) || '[]') } catch { return [] } })
  const setTolti = useCallback((t: string[]) => { setToltiStato(t); try { localStorage.setItem(FILTRO_SALVATO, JSON.stringify(t)) } catch { /* niente */ } }, [])
  const [filtriAperti, setFiltriAperti] = useState(false)
  const inviati = useDati(leggiInviati)
  // l'ordine scelto trascinando: subito quello del dispositivo, poi quello condiviso (uguale su telefono e Mac)
  const [ordine, setOrdine] = useState<string[]>(ordineLocale)
  // 22/12, Dre: «lo sposto e sull'altro devo ricaricare». Si rilegge ogni 4 secondi mentre il Desk e' aperto e
  // subito quando ci si torna sopra; non mentre si sta trascinando, e solo se e' cambiato davvero
  const trascino = useRef(false)
  useEffect(() => {
    const rileggi = () => {
      if (document.visibilityState !== 'visible' || trascino.current) return
      void leggiOrdine().then((ids) => { if (!trascino.current) setOrdine((v) => (v.join('|') === ids.join('|') ? v : ids)) })
    }
    rileggi()
    const t = window.setInterval(rileggi, 4000)
    window.addEventListener('focus', rileggi)
    document.addEventListener('visibilitychange', rileggi)
    return () => { window.clearInterval(t); window.removeEventListener('focus', rileggi); document.removeEventListener('visibilitychange', rileggi) }
  }, [])
  const sensori = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))
  const [fatti, setFatti] = useState<Record<string, boolean>>({})
  const [, ridisegna] = useState(0)
  const ricarica = useCallback(() => { void rifai() }, [rifai])

  // l'ora passa: «da 2 ore» e i gruppi si aggiornano da soli
  useEffect(() => { const t = window.setInterval(() => ridisegna((x) => x + 1), 60_000); return () => window.clearInterval(t) }, [])

  const cal = calendario.dati
  const calPronto = !!cal
  const ora = new Date()
  // 21/12, strada A: le date delle call vengono dal calendario (datiCall.ts, aggancia)
  // i doppioni tolti (Perso, nota «Doppione di …») non si vedono piu'
  const tutti: LeadPiu[] = aggancia((dati ?? prima ?? []).filter((l) => !eDoppione(l)), cal, ora)
    .map((l) => ({ ...l, prenotazione: prenotazioneDi(prenotazioni.dati, l.email) }))
  const lead = tutti.find((l) => l.id === aperto) ?? null

  // si cambia subito sullo schermo, il foglio arriva dopo con la lista vera
  const salva = useCallback((id: string, c: Campi) => {
    setDati((d) => (d ?? prima ?? []).map((l) => (l.id === id ? { ...l, ...c } : l)))
    aggiornaLead(id, c)
      .then((lista) => {
        setDati(lista)
        if (c.stato === 'Vinto') mostra({ testo: 'Vinto. Bravo.' })
        else if (c.stato || c.data) mostra({ testo: 'Salvato nel foglio.' })
      })
      .catch((e: unknown) => { mostra({ testo: e instanceof Error ? e.message : 'Non ho salvato.' }); void rifai() })
  }, [setDati, prima, mostra, rifai])

  const crea = useCallback(async (n: Nuovo) => {
    const lista = await nuovoLead(n)
    setDati(lista)
    mostra({ testo: `${n.nome} è nel foglio.` })
  }, [setDati, mostra])

  // 22/12, Dre: «desk, calendario e foglio in sintonia». Una call in calendario con un ospite che nel foglio non c'e'
  // (prenotata da Cal.com, a mano o da un collega) diventa un lead da sola: si riconferma sul foglio fresco prima di
  // scrivere, e ogni call si prova una volta sola per dispositivo; se due dispositivi la aggiungono insieme, il Desk
  // segnala il doppione.
  const senzaLead = callSenzaLead(cal ?? null, dati ?? [], ora)
  const chiaviSenza = senzaLead.map((x) => x.call.id).join('|')
  useEffect(() => {
    if (!dati || !senzaLead.length) return
    const PROVATE = 'desk-call-aggiunte-2' // -2: la prima versione segnava come provate anche le call fallite
    let provate: string[] = []
    try { provate = JSON.parse(localStorage.getItem(PROVATE) || '[]') } catch { /* niente */ }
    const da = senzaLead.filter((x) => !provate.includes(x.call.id))
    if (!da.length) return
    try { localStorage.setItem(PROVATE, JSON.stringify([...provate, ...da.map((x) => x.call.id)].slice(-200))) } catch { /* niente */ }
    void (async () => {
      for (const x of da) {
        try {
          const fresco = await leggiLead()
          if (fresco.some((l) => l.email.trim().toLowerCase() === x.email)) { setDati(fresco); continue }
          // se ha prenotato dal sito, azienda e telefono li ha gia' lasciati
          const p = prenotazioneDi(await leggiPrenotazioni().catch(() => []), x.email)
          const dopo = await nuovoLead({ nome: x.nome, azienda: p?.azienda ?? '', telefono: p?.telefono ?? '', email: x.email, da_dove: 'Altro', note: `Arrivato dal calendario: ${x.call.titolo}` })
          const nuovo = dopo.find((l) => l.email.trim().toLowerCase() === x.email)
          if (!nuovo) throw new Error('il foglio non l’ha preso')
          setDati(await aggiornaLead(nuovo.id, { stato: x.stato, chi: 'Dre' }))
          mostra({ testo: `${x.nome} aveva una call in calendario: l’ho messo nel foglio.` })
        } catch (e) {
          // mai in silenzio: si dice, e alla prossima apertura si riprova
          try { localStorage.setItem(PROVATE, JSON.stringify((JSON.parse(localStorage.getItem(PROVATE) || '[]') as string[]).filter((id) => id !== x.call.id))) } catch { /* niente */ }
          mostra({ testo: `${x.nome} ha una call in calendario ma non sono riuscito a metterlo nel foglio: ${e instanceof Error ? e.message : 'errore'}.` })
        }
      }
    })()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chiaviSenza, !!dati])

  const aperti = tutti.filter((l) => !chiuso(l))
  const finiti = tutti.filter(chiuso)
  const fineOggi = new Date(ora.getFullYear(), ora.getMonth(), ora.getDate() + 1).getTime()
  const tempo = (l: LeadPiu) => { const d = prossimaData(l, ora); return d ? new Date(d).getTime() : NaN }
  const indietro = (l: LeadPiu) => tempo(l) < ora.getTime() - 3_600_000
  // i promemoria prima delle call, con le date del calendario; una call senza invito non si ricorda: prima si fissa
  const daMandare = new Map<string, Messaggio>()
  for (const m of messaggi(aperti, ora).adesso) {
    if (m.tipo !== 'video' && m.tipo !== 'promemoria' && m.tipo !== 'unora') continue
    if (fatti[m.chiave] || inviati.dati?.has(m.chiave)) continue
    if (calPronto && !(m.lead as LeadPiu).call) continue
    if (!daMandare.has(m.lead.id)) daMandare.set(m.lead.id, m)
  }
  const dentro: Record<Filtro, (l: LeadPiu) => boolean> = {
    oggi: (l) => !indietro(l) && tempo(l) < fineOggi,
    chiamare: (l) => l.stato === 'Da chiamare' || l.stato === 'Non risponde' || !!l.richiamo || indietro(l) || daFissare([l], calPronto).length > 0,
    prossimi: (l) => tempo(l) >= fineOggi,
    promemoria: (l) => daMandare.has(l.id),
  }
  const accesi = FILTRI.map(([k]) => k).filter((k) => !tolti.includes(k))
  const scelti = tolti.length ? aperti.filter((l) => accesi.some((k) => dentro[k](l))) : aperti
  const conta = (k: Filtro) => aperti.filter(dentro[k]).length
  const giraSpunta = (k: string) => setTolti(tolti.includes(k) ? tolti.filter((x) => x !== k) : [...tolti, k])
  const manda = (m: Messaggio) => { setFatti((f) => ({ ...f, [m.chiave]: true })); void segnaInviato(m.chiave).catch(() => undefined) }
  // sulla carta di chi ha un promemoria da mandare (con il filtro acceso) il tasto e' Manda, con il messaggio pronto
  // 22/12, Dre: «il pulsante per i promemoria accanto agli altri, di un colore riconoscibile». Viola, su ogni lead che
  // ne ha uno da mandare adesso (24 ore prima e un'ora prima della call), con il messaggio WhatsApp gia' pronto
  const cartaDi = (l: LeadPiu) => {
    const m = daMandare.get(l.id)
    const quando = m?.call ? `${giorno(m.call, ora)} ${m.call.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}` : ''
    const promemoria = m && l.telefono ? {
      tasto: (
        <a href={apriWhatsapp(l.telefono, m.testo)} target="_blank" rel="noreferrer" onClick={(e) => { e.stopPropagation(); manda(m) }}
           aria-label={`Manda il promemoria a ${l.nome} su WhatsApp`}
           className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-opp-segno px-3 text-[14.5px] font-semibold text-white hover:bg-opp-testo">
          <Icona nome="campana" className="h-[18px] w-[18px] shrink-0" />
          <span className="truncate">Manda promemoria{m.tipo === 'unora' ? " dell'ultima ora" : ''} · call {quando}</span>
        </a>
      ),
    } : undefined
    return <CartaSpostabile key={l.id} l={l} cal={calPronto} apri={() => setAperto(l.id)} promemoria={promemoria} />
  }
  const inFila = [...scelti].sort((a, b) => (tempo(a) || Infinity) - (tempo(b) || Infinity) || 0)
  const gruppi = [...inFila.reduce((m, l) => {
    const f = fascia({ ...l, data: prossimaData(l, ora) }, ora)
    const x = m.get(f.chiave) ?? { f, righe: [] as LeadPiu[] }
    x.righe.push(l)
    return m.set(f.chiave, x)
  }, new Map<string, { f: Fascia; righe: LeadPiu[] }>()).values()].sort((a, b) => a.f.ordine - b.f.ordine)
  // dentro ogni gruppo prima quelli che Dre ha messo in ordine (nel suo ordine), poi gli altri come venivano
  const posto = new Map(ordine.map((id, n) => [id, n]))
  for (const g of gruppi) {
    g.righe = g.righe.map((l, n) => ({ l, n })).sort((a, b) => (posto.get(a.l.id) ?? Infinity) - (posto.get(b.l.id) ?? Infinity) || a.n - b.n).map((x) => x.l)
  }
  const sposta = (righe: LeadPiu[]) => (e: DragEndEvent) => {
    trascino.current = false
    if (!e.over || e.active.id === e.over.id) return
    const ids = righe.map((l) => l.id)
    const nuovi = arrayMove(ids, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id)))
    const resto = ordine.filter((id) => !nuovi.includes(id))
    const tutto = [...resto, ...nuovi]
    setOrdine(tutto)
    void salvaOrdine(tutto).catch(() => undefined)
  }
  const trovati = cerca.trim() ? tutti.filter((l) => trova(l, cerca)) : null
  const oggiTesto = ora.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })

  // una riga sola sul calendario: collegato (con l'ora della lettura) o no, detto senza allarmi
  const statoCal = cal
    ? <p className="mb-3 flex items-center gap-1.5 px-1 text-[13px] text-inchiostro"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-ok-segno" />Call dal tuo Google Calendar, lette alle {new Date(cal.aggiornato).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</p>
    : calendario.errore
      ? <p className="mb-3 flex items-center gap-1.5 px-1 text-[13px] text-inchiostro"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-giallo-segno" />Calendario non ancora collegato: le date delle call vengono dal foglio</p>
      : <p className="mb-3 px-1 text-[13px] text-inchiostro">Leggo il calendario…</p>

  return (
    <div className="mx-auto max-w-2xl pb-10">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <h1 className="font-titolo text-[26px] font-extrabold leading-tight text-navy">{chiusi ? 'Vinti e persi' : 'Da seguire'}</h1>
          {!chiusi && <p className="text-[14px] capitalize text-inchiostro">{oggiTesto}</p>}
        </div>
        {!chiusi && <button type="button" onClick={() => setNuovo(true)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-blu-scuro px-4 text-[14px] font-semibold text-white transition-colors duration-150 hover:bg-navy">
          <Icona nome="piu" className="h-[18px] w-[18px]" /> Nuovo
        </button>}
      </div>

      {!chiusi && (
        <>
          <label className="relative mb-2 block">
            <span className="sr-only">Cerca per codice o nome</span>
            <Icona nome="cerca" className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-inchiostro" />
            <input type="search" value={cerca} onChange={(e) => setCerca(e.target.value)} placeholder="Cerca: PS03, nome, azienda" className={CAMPO_CERCA} />
          </label>
          {!trovati && <Notifiche avvisa={(testo) => mostra({ testo })} />}
          {!trovati && <Strumenti avvisa={(testo) => mostra({ testo })} />}
          {statoCal}
          {!trovati && (
            <button type="button" onClick={() => setFiltriAperti(true)}
                    className={`mb-3 inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold transition-colors duration-150 ${tolti.length ? 'bg-navy text-white' : 'border border-bordo bg-white text-inchiostro hover:border-tenue'}`}>
              <Icona nome="filtro" className="h-4 w-4" /> Filtri{tolti.length ? `: ${scelti.length} di ${aperti.length}` : ''}
            </button>
          )}
        </>
      )}

      {errore && !tutti.length ? <Errore testo={errore} riprova={ricarica} />
        : caricando && !tutti.length ? <Carico righe={4} />
          : chiusi
            ? (finiti.length ? <ul className="space-y-2.5">{finiti.map((l) => <Carta key={l.id} l={l} cal={calPronto} apri={() => setAperto(l.id)} />)}</ul>
              : <Vuoto>Nessun lead chiuso, per ora.</Vuoto>)
            : trovati
              ? (trovati.length ? <ul className="space-y-2.5">{trovati.map((l) => <Carta key={l.id} l={l} cal={calPronto} apri={() => setAperto(l.id)} />)}</ul> : <Vuoto>Nessun lead con «{cerca.trim()}».</Vuoto>)
              : !gruppi.length ? <Vuoto>{tolti.length ? 'Nessuno con questi filtri. Apri Filtri e rimetti le spunte.' : 'Nessuno da sentire. Quando arriva un lead dalla landing lo trovi qui.'}</Vuoto>
                : gruppi.map(({ f, righe }) => (
                  <section key={f.chiave} className="mb-6">
                    <h2 className="mb-2.5 flex items-center gap-2 font-titolo text-[16px] font-bold">
                      <span className={`rounded-full px-3 py-1 ${f.colore}`}>{f.titolo}</span>
                      <span className="font-sans text-[14px] font-semibold text-tenue">{righe.length}</span>
                    </h2>
                    <DndContext sensors={sensori} collisionDetection={closestCenter} onDragStart={() => { trascino.current = true }} onDragCancel={() => { trascino.current = false }} onDragEnd={sposta(righe)}>
                      <SortableContext items={righe.map((l) => l.id)} strategy={verticalListSortingStrategy}>
                        <ul className="space-y-2.5">{righe.map(cartaDi)}</ul>
                      </SortableContext>
                    </DndContext>
                  </section>
                ))}

      {errore && !!tutti.length && <p className="mt-3 text-[13.5px] text-tenue">Non riesco a leggere il foglio adesso: vedi l’ultima lista.</p>}

      {lead && <Scheda key={lead.id} l={lead} altri={doppioniDi(lead, tutti)} apri={setAperto} cal={calPronto} ricaricaCal={() => { void calendario.rifai() }} salva={(c) => salva(lead.id, c)} chiudi={() => setAperto(null)} />}
      {filtriAperti && (
        <Foglio titolo="Filtri" sotto="Togli la spunta a quello che non ti serve" chiudi={() => setFiltriAperti(false)}>
          {FILTRI.map(([k, nome]) => <Spunta key={k} nome={nome} si={!tolti.includes(k)} quanti={conta(k)} cambia={() => giraSpunta(k)} />)}
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={() => setTolti([])} className="min-h-11 flex-1 rounded-[10px] bg-velo text-[15px] font-semibold text-inchiostro hover:bg-bordo">Rimetti tutto</button>
            <button type="button" onClick={() => setFiltriAperti(false)} className="min-h-11 flex-1 rounded-[10px] bg-blu-scuro text-[15px] font-semibold text-white hover:bg-navy">Mostra {scelti.length}</button>
          </div>
        </Foglio>
      )}
      {nuovo && <NuovoLead crea={crea} chiudi={() => setNuovo(false)} />}
      {avviso}
    </div>
  )
}
