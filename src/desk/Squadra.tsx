// L'AGENDA DI DRE (21/12/2026; 22/12, Dre: «non c'e' piu' Andrei, io faccio le call e la vendita»; «fai che sia
// smooth e navigabile, questa versione e' un po' bambola fantoccio»). Tre schede: Oggi, Settimana, Tutti.
// Liste a righe come un'app, un tasto chiaro per riga (al massimo tre azioni), il prossimo passo sempre in vista.
// La data delle call la decide Google Calendar (datiCall.ts); finche' il calendario non e' collegato si usa il foglio,
// e lo si dice.
import { useState } from 'react'
import { Icona, type NomeIcona } from '../ui/pezzi'
import { apriWhatsapp, dalModulo, giorno, testoNuovo, type Messaggio } from './regoleChat'
import { segnaInviato } from './datiChat'
import { chiuso, whatsapp } from './datiLead'
import { daChiamareOggi, daFissare, firmeInSospeso, inCall, linkFissaCall, linkGranola, prossimoPasso, type Call, type LeadPiu } from './datiCall'

const hhmm = (d: Date) => d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
const g0 = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
const GIORNO = 86_400_000

interface Azione { nome: string; icona: NomeIcona; href: string; testo?: string; dopo?: () => void }

function Tasto({ a, primo, solo }: { a: Azione; primo: boolean; solo?: boolean }) {
  const fuori = !a.href.startsWith('tel:')
  return (
    <a href={a.href} target={fuori ? '_blank' : undefined} rel="noreferrer" aria-label={a.nome} title={a.nome}
       onClick={(e) => { e.stopPropagation(); a.dopo?.() }}
       className={`${solo ? 'hidden sm:inline-flex' : 'inline-flex'} h-10 shrink-0 items-center justify-center gap-1.5 rounded-full text-[14px] font-semibold transition-colors duration-150 ${a.testo ? 'px-3.5' : 'w-10'} ${primo ? 'bg-ok-segno text-white hover:bg-ok-testo' : 'bg-velo text-inchiostro hover:bg-bordo'}`}>
      <Icona nome={a.icona} className="h-[18px] w-[18px]" />{a.testo}
    </a>
  )
}

export function Codice({ codice }: { codice?: string }) {
  if (!codice) return null
  return <span className="shrink-0 rounded-md bg-noi-fondo px-1.5 py-px font-mono text-[12px] font-bold text-blu-scuro">{codice}</span>
}

/** Una riga: l'ora a sinistra, chi e cosa al centro, il tasto a destra. Un tocco apre la scheda. */
export function Riga({ l, cal, azioni, apri, ora, sopra, passo }: {
  l: LeadPiu; cal: boolean; azioni: Azione[]; apri?: () => void; ora?: string; sopra?: string; passo?: string
}) {
  const p = passo ? { testo: passo, manca: false } : prossimoPasso(l, cal)
  const sotto = l.azienda && l.azienda !== l.nome ? l.azienda : ''
  return (
    <li>
      <div role={apri ? 'button' : undefined} tabIndex={apri ? 0 : undefined} onClick={apri}
           onKeyDown={(e) => { if (apri && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); apri() } }}
           className={`flex items-center gap-3 px-4 py-3 transition-colors duration-150 ${apri ? 'cursor-pointer hover:bg-velo/60 active:bg-velo' : ''}`}>
        {ora !== undefined && <div className="w-11 shrink-0 text-[14px] font-bold tabular-nums text-navy">{ora}</div>}
        <div className="min-w-0 flex-1">
          {sopra && <p className="truncate text-[12.5px] font-semibold text-blu-scuro">{sopra}</p>}
          <div className="flex min-w-0 items-center gap-1.5">
            <p className="truncate text-[15.5px] font-semibold text-inchiostro">{l.nome || l.telefono || l.email}</p>
            <Codice codice={l.codice} />
          </div>
          {sotto && <p className="truncate text-[13.5px] text-tenue">{sotto}</p>}
          {p.testo && <p className={`truncate text-[13.5px] font-medium ${p.manca ? 'text-no-testo' : 'text-inchiostro'}`}>{p.testo}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {azioni.slice(0, 2).map((a, i) => <Tasto key={a.nome} a={a} primo={i === 0} solo={i > 0} />)}
        </div>
      </div>
    </li>
  )
}

/** Una call del calendario che non ha un lead nel foglio. */
function RigaOspite({ c, ora }: { c: Call; ora: string }) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <div className="w-12 shrink-0 text-[14px] font-bold tabular-nums text-navy">{ora}</div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15.5px] font-semibold text-inchiostro">{c.titolo || c.ospiti[0]?.email}</p>
        <p className="truncate text-[13.5px] text-inchiostro">Non è nel foglio: {c.ospiti.map((o) => o.email).join(', ')}</p>
      </div>
      {entra(c).slice(0, 1).map((a) => <Tasto key={a.nome} a={a} primo />)}
    </li>
  )
}

function Gruppo({ titolo, quanti, children }: { titolo: string; quanti: number; children: React.ReactNode }) {
  if (!quanti) return null
  return (
    <section className="mb-5">
      <h2 className="mb-1.5 flex items-baseline gap-2 px-1 text-[12.5px] font-bold uppercase tracking-[0.08em] text-tenue">
        {titolo}<span className="font-semibold normal-case tracking-normal">{quanti}</span>
      </h2>
      <ul className="divide-y divide-bordo overflow-hidden rounded-2xl bg-white shadow-[var(--shadow-carta)]">{children}</ul>
    </section>
  )
}

function Calma({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl bg-white px-4 py-8 text-center text-[15px] text-inchiostro shadow-[var(--shadow-carta)]">{children}</p>
}

// ---------- le azioni ----------

const chiama = (l: LeadPiu): Azione[] => (l.telefono ? [{ nome: `Chiama ${l.nome}`, icona: 'telefono', href: `tel:${l.telefono.replace(/\s/g, '')}` }] : [])
// 10/12, Dre: a chi e' «Da chiamare» dal modulo WhatsApp si apre con il primo messaggio gia' scritto (regoleChat.ts)
const scrivi = (l: LeadPiu): Azione[] => {
  if (!l.telefono) return []
  const primo = l.stato === 'Da chiamare' && dalModulo(l)
  return [{ nome: `WhatsApp a ${l.nome}`, icona: 'whatsapp', href: primo ? apriWhatsapp(l.telefono, testoNuovo(l, new Date())) : whatsapp(l.telefono),
    dopo: primo ? () => { void segnaInviato(`${l.id}|nuovo`).catch(() => undefined) } : undefined }]
}
const fissa = (l: LeadPiu): Azione[] => [{ nome: `Fissa la call con ${l.nome} in Google Calendar`, icona: 'oggi', href: linkFissaCall(l), testo: 'Fissa' }]
const entra = (c?: Call): Azione[] => (c?.link ? [{ nome: 'Entra nella call', icona: 'esterno', href: c.link, testo: 'Entra' }] : c?.apri ? [{ nome: 'Apri l’invito', icona: 'oggi', href: c.apri }] : [])
const cartella = (l?: LeadPiu): Azione[] => (l?.cartella ? [{ nome: `Cartella ${l.codice ?? ''} su Drive`, icona: 'cartella', href: l.cartella }] : [])
const granola = (l?: LeadPiu): Azione[] => { const g = l ? linkGranola(l) : ''; return g ? [{ nome: 'Note di Granola', icona: 'file', href: g }] : [] }
const meetDalFoglio = (l: LeadPiu): Azione[] => (l.link ? [{ nome: 'Entra nella call', icona: 'esterno', href: l.link, testo: 'Entra' }] : [])

// ---------- le call: dal calendario, o dal foglio finche' non e' collegato ----------

interface VoceCall { chiave: string; quando: Date; l?: LeadPiu; c?: Call }

function callNel(aperti: LeadPiu[], calls: Call[] | null, da: number, a: number): VoceCall[] {
  const dentro = (t: number) => t >= da && t < a
  if (calls) {
    const perEmail = (c: Call) => aperti.find((l) => l.email && c.ospiti.some((o) => o.email === l.email.trim().toLowerCase()))
    return calls.filter((c) => dentro(new Date(c.inizio).getTime())).map((c) => ({ chiave: c.id, quando: new Date(c.inizio), c, l: perEmail(c) }))
  }
  return aperti.filter((l) => inCall(l) && l.data && dentro(new Date(l.data).getTime()))
    .map((l) => ({ chiave: l.id, quando: new Date(l.data), l }))
    .sort((x, y) => x.quando.getTime() - y.quando.getTime())
}

function RigaCall({ v, cal, apri, conGiorno }: { v: VoceCall; cal: boolean; apri: (id: string) => void; conGiorno?: boolean }) {
  const ora = hhmm(v.quando)
  const sopra = conGiorno ? giorno(v.quando, new Date()).replace(/^./, (x) => x.toUpperCase()) : undefined
  if (!v.l && v.c) return <RigaOspite c={v.c} ora={ora} />
  const l = v.l!
  const cosa = l.stato === 'Call offerta' ? 'Call di proposta' : l.stato === 'Call conoscitiva' ? 'Prima ora di analisi' : ''
  const azioni = [...(v.c ? entra(v.c) : meetDalFoglio(l)), ...cartella(l), ...granola(l), ...chiama(l)]
  return <Riga l={l} cal={cal} ora={ora} sopra={sopra} passo={cosa || undefined} apri={() => apri(l.id)} azioni={azioni} />
}

// ---------- le tre schede ----------

type Scheda = 'oggi' | 'settimana' | 'tutti'

export function Agenda({ aperti, cal, calls, promemoria, apri, manda }: {
  aperti: LeadPiu[]; cal: boolean; calls: Call[] | null; promemoria: Messaggio[]; apri: (id: string) => void; manda: (m: Messaggio) => void
}) {
  const [scheda, setScheda] = useState<Scheda>('oggi')
  const adesso = new Date()
  const oggi = g0(adesso)

  const callOggi = callNel(aperti, calls, oggi, oggi + GIORNO)
  const chiamare = daChiamareOggi(aperti, adesso)
  const fissare = daFissare(aperti, cal)
  const callSett = callNel(aperti, calls, oggi + GIORNO, oggi + 8 * GIORNO)
  const offerte = aperti.filter((l) => l.stato === 'Offerte da preparare')
  const firme = firmeInSospeso(aperti)
  const nOggi = callOggi.length + chiamare.length + fissare.length + promemoria.length
  const nSett = callSett.length + offerte.length + firme.length
  const SCHEDE: Array<[Scheda, string, number]> = [['oggi', 'Oggi', nOggi], ['settimana', 'Settimana', nSett], ['tutti', 'Tutti', aperti.length]]
  const quandoChiamare = (l: LeadPiu) => {
    if (!l.data) return ''
    const d = new Date(l.data)
    return g0(d) < oggi ? `${d.getDate()}/${String(d.getMonth() + 1).padStart(2, '0')}` : hhmm(d)
  }

  return (
    <>
      <div role="tablist" aria-label="Agenda" className="sticky top-0 z-30 -mx-[max(0.875rem,env(safe-area-inset-left))] mb-4 bg-fondo/90 px-[max(0.875rem,env(safe-area-inset-left))] py-2 backdrop-blur lg:static lg:mx-0 lg:bg-transparent lg:px-0 lg:backdrop-blur-none">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-bordo/70 p-1">
          {SCHEDE.map(([k, nome, n]) => (
            <button key={k} type="button" role="tab" aria-selected={scheda === k} onClick={() => setScheda(k)}
                    className={`flex min-h-10 items-center justify-center gap-1.5 rounded-[10px] text-[14.5px] font-semibold transition-all duration-200 ${scheda === k ? 'bg-white text-navy shadow-[var(--shadow-carta)]' : 'text-inchiostro hover:bg-white/50'}`}>
              {nome}<span className={`text-[13px] ${scheda === k ? 'text-blu-scuro' : 'text-tenue'}`}>{n}</span>
            </button>
          ))}
        </div>
      </div>

      <div key={scheda} className="animate-[comparsa_.2s_ease-out]">
        {scheda === 'oggi' && (nOggi ? (
          <>
            <Gruppo titolo="Call di oggi" quanti={callOggi.length}>
              {callOggi.map((v) => <RigaCall key={v.chiave} v={v} cal={cal} apri={apri} />)}
            </Gruppo>
            <Gruppo titolo="Da chiamare" quanti={chiamare.length}>
              {chiamare.map((l) => <Riga key={l.id} l={l} cal={cal} ora={quandoChiamare(l)} apri={() => apri(l.id)} azioni={[...chiama(l), ...scrivi(l)]} />)}
            </Gruppo>
            <Gruppo titolo="Da fissare" quanti={fissare.length}>
              {fissare.map((l) => <Riga key={l.id} l={l} cal={cal} ora="" apri={() => apri(l.id)} azioni={[...fissa(l), ...chiama(l)]} />)}
            </Gruppo>
            <Gruppo titolo="Promemoria da mandare" quanti={promemoria.length}>
              {promemoria.map((m) => {
                const l = m.lead as LeadPiu
                return (
                  <Riga key={m.chiave} l={l} cal={cal} ora={m.call ? hhmm(m.call) : ''} sopra={m.call ? `${m.cosa}, call ${giorno(m.call, adesso)}` : m.cosa}
                        passo="Messaggio pronto su WhatsApp" apri={() => apri(l.id)}
                        azioni={l.telefono ? [{ nome: `Manda il promemoria a ${l.nome} su WhatsApp`, icona: 'whatsapp', href: apriWhatsapp(l.telefono, m.testo), testo: 'Manda', dopo: () => manda(m) }] : []} />
                )
              })}
            </Gruppo>
          </>
        ) : <Calma>Niente per oggi. Guarda la settimana.</Calma>)}

        {scheda === 'settimana' && (nSett ? (
          <>
            <Gruppo titolo="Call dei prossimi 7 giorni" quanti={callSett.length}>
              {callSett.map((v) => <RigaCall key={v.chiave} v={v} cal={cal} apri={apri} conGiorno />)}
            </Gruppo>
            <Gruppo titolo="Offerte da preparare" quanti={offerte.length}>
              {offerte.map((l) => <Riga key={l.id} l={l} cal={cal} ora="" apri={() => apri(l.id)} azioni={[...cartella(l), ...granola(l)]} />)}
            </Gruppo>
            <Gruppo titolo="Firme in sospeso" quanti={firme.length}>
              {firme.map((l) => <Riga key={l.id} l={l} cal={cal} ora="" apri={() => apri(l.id)} azioni={[...chiama(l), ...cartella(l)]} />)}
            </Gruppo>
          </>
        ) : <Calma>Niente in programma nei prossimi sette giorni.</Calma>)}

        {scheda === 'tutti' && <Tutti aperti={aperti} cal={cal} apri={apri} />}
      </div>
    </>
  )
}

/** Tutti i lead aperti, per giorno: nessuno si perde. */
function Tutti({ aperti, cal, apri }: { aperti: LeadPiu[]; cal: boolean; apri: (id: string) => void }) {
  const adesso = new Date()
  const oggi = g0(adesso)
  const gruppi = new Map<string, { titolo: string; ordine: number; righe: LeadPiu[] }>()
  for (const l of aperti.filter((x) => !chiuso(x))) {
    const d = l.data ? new Date(l.data) : null
    const t = d ? Math.max(g0(d), oggi) : Infinity
    const titolo = !d ? 'Senza data' : t === oggi ? 'Oggi e arretrati' : t === oggi + GIORNO ? 'Domani' : giorno(new Date(t), adesso).replace(/^./, (x) => x.toUpperCase())
    const x = gruppi.get(titolo) ?? { titolo, ordine: t, righe: [] }
    x.righe.push(l)
    gruppi.set(titolo, x)
  }
  const lista = [...gruppi.values()].sort((a, b) => a.ordine - b.ordine)
  if (!lista.length) return <Calma>Nessun lead aperto.</Calma>
  const t = (l: LeadPiu) => (l.data ? new Date(l.data).getTime() : 0)
  return (
    <>
      {lista.map((g) => (
        <Gruppo key={g.titolo} titolo={g.titolo} quanti={g.righe.length}>
          {[...g.righe].sort((a, b) => t(a) - t(b)).map((l) => (
            <Riga key={l.id} l={l} cal={cal} ora={l.data ? hhmm(new Date(l.data)) : ''} apri={() => apri(l.id)}
                  azioni={daFissare([l], cal).length ? fissa(l) : [...(l.call?.link ? entra(l.call) : chiama(l)), ...scrivi(l)]} />
          ))}
        </Gruppo>
      ))}
    </>
  )
}
