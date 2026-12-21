// DRE FISSA, ANDREI CHIUDE (21/12/2026). Dal 21/12 la vendita Touris e' divisa: Dre chiama i lead, li qualifica e fissa
// l'ora di analisi sul calendario di Andrei; Andrei fa l'analisi, la call di proposta e chiude. Due viste dello stesso
// Desk, sugli stessi dati: la data delle call la decide Google Calendar (datiCall.ts).
// Ogni riga: codice PS, nome, il prossimo passo sempre in vista, al massimo tre azioni.
import { Icona, Vuoto, type NomeIcona } from '../ui/pezzi'
import { apriWhatsapp, giorno, type Messaggio } from './regoleChat'
import { whatsapp } from './datiLead'
import { daChiamareOggi, daFissare, firmeInSospeso, linkFissaCall, linkGranola, prossimoPasso, type Call, type LeadPiu } from './datiCall'

const hhmm = (d: Date) => d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })

interface Azione { nome: string; icona: NomeIcona; href: string; verde?: boolean; dopo?: () => void }

function Azioni({ azioni }: { azioni: Azione[] }) {
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      {azioni.slice(0, 3).map((a) => (
        <a key={a.nome} href={a.href} target={a.href.startsWith('tel:') ? undefined : '_blank'} rel="noreferrer" aria-label={a.nome} title={a.nome}
           onClick={(e) => { e.stopPropagation(); a.dopo?.() }}
           className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors duration-150 ${a.verde ? 'bg-ok-segno text-white hover:bg-ok-testo' : 'bg-velo text-inchiostro hover:bg-bordo'}`}>
          <Icona nome={a.icona} className="h-[19px] w-[19px]" />
        </a>
      ))}
    </div>
  )
}

export function Codice({ codice }: { codice?: string }) {
  if (!codice) return null
  return <span className="shrink-0 rounded-md bg-noi-fondo px-1.5 py-0.5 font-mono text-[12.5px] font-bold text-blu-scuro">{codice}</span>
}

/** Una riga: codice, nome, azienda, prossimo passo, azioni. Un tocco apre la scheda. */
export function Riga({ l, cal, azioni, apri, sopra, passo }: { l: LeadPiu; cal: boolean; azioni: Azione[]; apri: () => void; sopra?: string; passo?: string }) {
  const p = passo ? { testo: passo, manca: false } : prossimoPasso(l, cal)
  return (
    <li>
      <div role="button" tabIndex={0} onClick={apri} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); apri() } }}
           className="carta flex cursor-pointer items-center gap-3 px-4 py-3 hover:border-tenue">
        <div className="min-w-0 flex-1">
          {sopra && <p className="text-[13.5px] font-bold text-blu-scuro">{sopra}</p>}
          <div className="flex min-w-0 items-center gap-2">
            <Codice codice={l.codice} />
            <p className="truncate text-[16px] font-bold text-inchiostro">{l.nome || l.telefono || l.email}</p>
          </div>
          {l.azienda && l.azienda !== l.nome && <p className="truncate text-[14px] text-tenue">{l.azienda}</p>}
          <p className={`mt-1 text-[14px] font-semibold ${p.manca ? 'text-no-testo' : 'text-inchiostro'}`}>{p.testo}</p>
        </div>
        <Azioni azioni={azioni} />
      </div>
    </li>
  )
}

function Blocco({ titolo, quanti, children, vuoto }: { titolo: string; quanti: number; children: React.ReactNode; vuoto: string }) {
  return (
    <section className="mb-6">
      <h2 className="mb-2.5 flex items-center gap-2 font-titolo text-[17px] font-bold text-navy">
        {titolo} <span className="font-sans text-[14px] font-semibold text-tenue">{quanti}</span>
      </h2>
      {quanti ? <ul className="space-y-2.5">{children}</ul> : <p className="text-[14.5px] text-inchiostro">{vuoto}</p>}
    </section>
  )
}

// ---------- le azioni ----------

const chiama = (l: LeadPiu): Azione[] => (l.telefono ? [{ nome: `Chiama ${l.nome}`, icona: 'telefono', href: `tel:${l.telefono.replace(/\s/g, '')}`, verde: true }] : [])
const scrivi = (l: LeadPiu): Azione[] => (l.telefono ? [{ nome: `WhatsApp a ${l.nome}`, icona: 'whatsapp', href: whatsapp(l.telefono) }] : [])
const fissa = (l: LeadPiu): Azione[] => [{ nome: `Fissa la call con ${l.nome} in Google Calendar`, icona: 'oggi', href: linkFissaCall(l) }]
const entra = (c?: Call): Azione[] => (c?.link ? [{ nome: 'Entra nella call', icona: 'esterno', href: c.link, verde: true }] : c?.apri ? [{ nome: 'Apri l’invito', icona: 'oggi', href: c.apri }] : [])
const cartella = (l?: LeadPiu): Azione[] => (l?.cartella ? [{ nome: `Cartella ${l.codice ?? ''} su Drive`, icona: 'cartella', href: l.cartella }] : [])
const granola = (l?: LeadPiu): Azione[] => { const g = l ? linkGranola(l) : ''; return g ? [{ nome: 'Note di Granola', icona: 'file', href: g }] : [] }

// ---------- vista di Dre ----------



export function VistaDre({ aperti, cal, promemoria, apri, manda }: {
  aperti: LeadPiu[]; cal: boolean; promemoria: Messaggio[]; apri: (id: string) => void; manda: (m: Messaggio) => void
}) {
  const ora = new Date()
  const chiamare = daChiamareOggi(aperti, ora)
  const fissare = daFissare(aperti, cal)
  return (
    <>
      <Blocco titolo="Da chiamare oggi" quanti={chiamare.length} vuoto="Nessuno da chiamare oggi.">
        {chiamare.map((l) => <Riga key={l.id} l={l} cal={cal} apri={() => apri(l.id)} azioni={[...chiama(l), ...scrivi(l), ...(l.call ? [] : fissa(l))]} />)}
      </Blocco>
      {cal && (
        <Blocco titolo="Da fissare" quanti={fissare.length} vuoto="Ogni call ha il suo invito in calendario.">
          {fissare.map((l) => <Riga key={l.id} l={l} cal={cal} apri={() => apri(l.id)} azioni={[...fissa(l), ...chiama(l), ...scrivi(l)]} />)}
        </Blocco>
      )}
      <Blocco titolo="Promemoria WhatsApp da mandare" quanti={promemoria.length} vuoto="Nessun promemoria da mandare adesso.">
        {promemoria.map((m) => {
          const l = m.lead as LeadPiu
          const call = m.call ? ` · call ${giorno(m.call, ora)} ${hhmm(m.call)}` : ''
          return (
            <Riga key={m.chiave} l={l} cal={cal} apri={() => apri(l.id)} sopra={`${m.cosa}${call}`}
                  azioni={l.telefono ? [{ nome: `Manda il promemoria a ${l.nome} su WhatsApp`, icona: 'whatsapp', href: apriWhatsapp(l.telefono, m.testo), verde: true, dopo: () => manda(m) }] : []} />
          )
        })}
      </Blocco>
    </>
  )
}

// ---------- vista di Andrei ----------

/** Una call del calendario di Andrei: con il lead se e' nel foglio, altrimenti con l'invitato. */
function RigaCall({ c, l, cal, apri, ora }: { c: Call; l?: LeadPiu; cal: boolean; apri: (id: string) => void; ora: Date }) {
  const d = new Date(c.inizio)
  const quando = `${giorno(d, ora).replace(/^./, (x) => x.toUpperCase())} ${hhmm(d)}`
  const azioni = [...entra(c), ...cartella(l), ...granola(l)]
  const cosa = l?.stato === 'Call offerta' ? 'Call di proposta' : l?.stato === 'Call conoscitiva' ? 'Prima ora di analisi' : l?.stato || ''
  if (l) return <Riga l={l} cal={cal} apri={() => apri(l.id)} sopra={quando} passo={cosa || undefined} azioni={azioni} />
  return (
    <li className="carta flex items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] font-bold text-blu-scuro">{quando}</p>
        <p className="truncate text-[16px] font-bold text-inchiostro">{c.titolo || c.ospiti[0]?.email}</p>
        <p className="truncate text-[14px] font-semibold text-inchiostro">Non è nel foglio: {c.ospiti.map((o) => o.email).join(', ')}</p>
      </div>
      <Azioni azioni={azioni} />
    </li>
  )
}


export function VistaAndrei({ aperti, oggi, settimana, cal, apri }: {
  aperti: LeadPiu[]; oggi: Call[]; settimana: Call[]; cal: boolean; apri: (id: string) => void
}) {
  const ora = new Date()
  const perEmail = (c: Call) => aperti.find((l) => l.email && c.ospiti.some((o) => o.email === l.email.trim().toLowerCase()))
  const offerte = aperti.filter((l) => l.stato === 'Offerte da preparare')
  const firme = firmeInSospeso(aperti)
  if (!cal) return <Vuoto>Il calendario non è ancora collegato al Desk: qui compariranno le tue call, lette da Google Calendar.</Vuoto>
  return (
    <>
      <Blocco titolo="Le tue call di oggi" quanti={oggi.length} vuoto="Nessuna call oggi.">
        {oggi.map((c) => <RigaCall key={c.id} c={c} l={perEmail(c)} cal={cal} apri={apri} ora={ora} />)}
      </Blocco>
      <Blocco titolo="Questa settimana" quanti={settimana.length} vuoto="Nessuna call nei prossimi sette giorni.">
        {settimana.map((c) => <RigaCall key={c.id} c={c} l={perEmail(c)} cal={cal} apri={apri} ora={ora} />)}
      </Blocco>
      <Blocco titolo="Offerte da preparare" quanti={offerte.length} vuoto="Nessuna offerta da preparare.">
        {offerte.map((l) => <Riga key={l.id} l={l} cal={cal} apri={() => apri(l.id)} azioni={[...cartella(l), ...granola(l), ...entra(l.call)]} />)}
      </Blocco>
      <Blocco titolo="Firme in sospeso" quanti={firme.length} vuoto="Nessuna firma in sospeso.">
        {firme.map((l) => <Riga key={l.id} l={l} cal={cal} apri={() => apri(l.id)} azioni={[...chiama(l), ...cartella(l), ...granola(l)]} />)}
      </Blocco>
    </>
  )
}

