// I PROGETTI (22/12/2026). Dre vende e passa il cliente con «Condividi con…» (scheda del lead); qui chi l'ha ricevuto
// vede i suoi clienti, Dre li vede tutti. Per ognuno: lo stato (un tocco), l'accordo, le note con chi e quando (si incolla
// la trascrizione di Granola), le cose da fare con la spunta, e la cartella PS per i file. Niente chat (Dre).
import { useRef, useState } from 'react'
import { Carico, Errore, Icona, Vuoto } from '../ui/pezzi'
import { useAvviso, useDati } from '../ui/uso'
import { Foglio } from './Linkedin'
import PostIt from './PostIt'
import {
  STATI_PROGETTO, aggiungiVoce, cambiaStato, chi, leggiPersone, leggiProgetti, quandoBreve, salvaAccordo, spunta, togliVoce,
  type Persona, type Progetto, type StatoProgetto, type Voce,
} from './datiProgetti'

const TONO: Record<StatoProgetto, string> = {
  'In partenza': 'bg-s-chiamare text-inchiostro',
  'In corso': 'bg-s-conoscitiva text-s-conoscitiva-t',
  'Consegnato': 'bg-s-vinto text-s-vinto-t',
}
const CAMPO = 'w-full rounded-[10px] border border-bordo bg-white px-3 py-2.5 text-[16px] text-inchiostro placeholder:text-tenue focus:border-blu-scuro focus:outline-none'

function Carta({ p, apri, persone, team }: { p: Progetto; apri: () => void; persone: Persona[]; team: boolean }) {
  const cose = p.voci.filter((v) => v.tipo === 'cosa')
  const fatte = cose.filter((v) => v.fatto).length
  const ultima = [...p.voci].pop()
  return (
    <li>
      <button type="button" onClick={apri} className="carta flex w-full items-center gap-3 px-4 py-3.5 text-left hover:border-tenue">
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate text-[16px] font-bold text-inchiostro">{p.azienda || p.nome}</p>
            {cose.length > 0 && <span className="shrink-0 text-[13.5px] font-semibold text-inchiostro">{fatte}/{cose.length} fatte</span>}
          </div>
          {p.azienda && p.nome && p.nome !== p.azienda && <p className="truncate text-[14px] text-tenue">{p.nome}</p>}
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className={`rounded-md px-2 py-0.5 text-[12.5px] font-semibold ${TONO[p.stato]}`}>{p.stato}</span>
            {team && p.persone.length > 0 && <span className="text-[13px] font-semibold text-inchiostro">con {p.persone.map((e) => chi(e, persone)).join(', ')}</span>}
            {ultima && <span className="text-[13px] text-inchiostro">{chi(ultima.autore, persone)}, {quandoBreve(ultima.creato_il)}</span>}
          </div>
        </div>
        <Icona nome="avanti" className="h-5 w-5 shrink-0 text-inchiostro" />
      </button>
    </li>
  )
}

function Titolo({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-2 mt-5 text-[13px] font-bold uppercase tracking-[0.06em] text-inchiostro">{children}</h3>
}

function Scheda({ p, io, persone, chiudi, ricarica, avvisa }: { p: Progetto; io: string; persone: Persona[]; chiudi: () => void; ricarica: () => Promise<void>; avvisa: (t: string) => void }) {
  const [accordo, setAccordo] = useState(p.accordo)
  const [nota, setNota] = useState('')
  const [cosa, setCosa] = useState('')
  const [occupato, setOccupato] = useState(false)
  const [tutteNote, setTutteNote] = useState(false)
  const t = useRef(0)
  const fai = async (f: () => Promise<void>, detto?: string) => {
    setOccupato(true)
    try { await f(); await ricarica(); if (detto) avvisa(detto) } catch (e) { avvisa(e instanceof Error ? e.message : 'Non ho salvato.') }
    setOccupato(false)
  }
  const scriviAccordo = (v: string) => {
    setAccordo(v)
    window.clearTimeout(t.current)
    t.current = window.setTimeout(() => { void fai(() => salvaAccordo(p.id, v, io)) }, 1200)
  }
  // il testo si toglie dal post-it solo quando e' davvero salvato
  const salvaNota = async (): Promise<boolean> => {
    setOccupato(true)
    try {
      await aggiungiVoce(p.id, 'nota', nota)
      setNota('')
      avvisa('Nota salvata.')
      await ricarica()
      return true
    } catch (e) {
      avvisa(e instanceof Error ? e.message : 'Non ho salvato la nota.')
      return false
    } finally { setOccupato(false) }
  }
  const esci = async () => {
    if (occupato) return
    // chiudendo, la nota scritta si salva da sola come nella scheda del lead. Se non riesce si resta qui, col testo
    if (nota.trim() && !await salvaNota()) return
    window.clearTimeout(t.current)
    if (accordo !== p.accordo) void salvaAccordo(p.id, accordo, io).then(ricarica).catch(() => avvisa('Non ho salvato l’accordo.'))
    chiudi()
  }
  const note = p.voci.filter((v) => v.tipo === 'nota').reverse()
  const cose = p.voci.filter((v) => v.tipo === 'cosa')
  const tasto = 'flex h-[58px] flex-col items-center justify-center gap-1 rounded-xl text-[13px] font-semibold transition-colors duration-150'
  return (
    <Foglio titolo={p.azienda || p.nome} sotto={p.azienda && p.nome !== p.azienda ? p.nome : undefined} chiudi={() => { void esci() }}>
      {/* 23/12, Dre: le note in alto anche qui, con lo stesso post-it della scheda del lead */}
      <section aria-label="Note" className="mb-5">
        <PostIt valore={nota} cambia={setNota} etichetta="Nuova nota" invito="Scrivi una nota o incolla la trascrizione di Granola" alta={window.innerHeight * 0.35}>
          {nota.trim() && (
            <button type="button" disabled={occupato} onClick={() => { void salvaNota() }}
                    className="min-h-11 rounded-[10px] bg-navy px-4 text-[14px] font-semibold text-white hover:bg-navy-scuro disabled:opacity-50">Salva la nota</button>
          )}
        </PostIt>
        {note.length > 0 && (
          <ul className="space-y-2">
            {(tutteNote ? note : note.slice(0, 2)).map((v) => <Nota key={v.id} v={v} persone={persone} togli={() => { void fai(() => togliVoce(v), 'Nota tolta.') }} />)}
          </ul>
        )}
        {note.length > 2 && <button type="button" onClick={() => setTutteNote(!tutteNote)} className="mt-1 inline-flex min-h-11 items-center text-[14px] font-semibold text-blu-scuro hover:underline">{tutteNote ? 'Mostra meno' : `Vedi tutte le ${note.length} note`}</button>}
      </section>
      <div className="grid grid-cols-3 gap-2">
        {p.telefono && <a href={`tel:${p.telefono.replace(/\s/g, '')}`} className={`${tasto} bg-velo text-inchiostro hover:bg-bordo`}><Icona nome="telefono" className="h-5 w-5" />Chiama</a>}
        {p.email && <a href={`mailto:${p.email}`} className={`${tasto} bg-velo text-inchiostro hover:bg-bordo`}><Icona nome="mail" className="h-5 w-5" />Email</a>}
        {p.cartella && <a href={p.cartella} target="_blank" rel="noreferrer" className={`${tasto} bg-velo text-inchiostro hover:bg-bordo`}><Icona nome="cartella" className="h-5 w-5" />Cartella</a>}
      </div>

      {/* 22/12: la scheda cliente scritta dal Desk di Dre (azienda, sito, referenti, link delle call di Granola) */}
      {p.scheda && (
        <>
          <Titolo>Scheda cliente</Titolo>
          <dl className="divide-y divide-bordo rounded-[10px] border border-bordo text-[14.5px]">
            {p.scheda.split('\n').map((r) => { const i = r.indexOf(': '); return [r.slice(0, i), r.slice(i + 2)] }).map(([k, v], i) => (
              <div key={i} className="grid grid-cols-[92px_1fr] gap-2 px-3 py-2">
                <dt className="text-[13px] text-tenue">{k.replace(/^Call Granola/, 'Granola')}</dt>
                <dd className="min-w-0 break-words font-semibold text-inchiostro">
                  {/^https?:\/\//.test(v)
                    ? <a href={v} target="_blank" rel="noreferrer" className="text-blu-scuro underline underline-offset-2">{/granola/i.test(v) ? 'Apri la call' : v}</a>
                    : k === 'Sito' ? <a href={`https://${v}`} target="_blank" rel="noreferrer" className="text-blu-scuro underline underline-offset-2">{v}</a> : v}
                </dd>
              </div>
            ))}
          </dl>
        </>
      )}

      <Titolo>Stato del progetto</Titolo>
      <div className="grid grid-cols-3 gap-1.5">
        {STATI_PROGETTO.map((s) => (
          <button key={s} type="button" aria-pressed={p.stato === s} disabled={occupato} onClick={() => { if (s !== p.stato) void fai(() => cambiaStato(p.id, s)) }}
                  className={`min-h-11 rounded-[10px] px-2 text-[14px] font-semibold transition-colors duration-150 ${p.stato === s ? TONO[s] : 'bg-velo text-inchiostro hover:bg-bordo'}`}>{s}</button>
        ))}
      </div>

      <Titolo>Accordo</Titolo>
      <textarea value={accordo} onChange={(e) => scriviAccordo(e.target.value)} rows={4} placeholder="Cosa abbiamo venduto, il prezzo, i tempi"
                className={`${CAMPO} resize-y`} />
      {p.accordo_il && <p className="mt-1 text-[13px] text-inchiostro">Modificato da {chi(p.accordo_da, persone)}, {quandoBreve(p.accordo_il)}</p>}

      <Titolo>Cose da fare</Titolo>
      {cose.length > 0 && (
        <ul className="mb-2">
          {cose.map((v) => <Cosa key={v.id} v={v} cambia={(f) => { void fai(() => spunta(v, f, io)) }} togli={() => { void fai(() => togliVoce(v), 'Tolta.') }} />)}
        </ul>
      )}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const x = cosa; setCosa(''); void fai(() => aggiungiVoce(p.id, 'cosa', x)) }}>
        <input value={cosa} onChange={(e) => setCosa(e.target.value)} placeholder="Aggiungi una cosa da fare" className={`${CAMPO} min-h-11`} />
        <button type="submit" disabled={!cosa.trim() || occupato} aria-label="Aggiungi" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-navy text-white hover:bg-navy-scuro disabled:opacity-50">
          <Icona nome="piu" className="h-5 w-5" />
        </button>
      </form>
    </Foglio>
  )
}

function Cosa({ v, cambia, togli }: { v: Voce; cambia: (f: boolean) => void; togli: () => void }) {
  return (
    <li className="flex items-center gap-2">
      <label className="flex min-h-11 flex-1 cursor-pointer items-center gap-3 rounded-[10px] px-1 hover:bg-velo">
        <input type="checkbox" checked={v.fatto} onChange={(e) => cambia(e.target.checked)} className="h-5 w-5 shrink-0 accent-[var(--color-ok-segno)]" />
        <span className={`text-[15.5px] ${v.fatto ? 'text-tenue line-through' : 'font-semibold text-inchiostro'}`}>{v.testo}</span>
      </label>
      <button type="button" onClick={togli} aria-label={`Togli «${v.testo}»`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-inchiostro hover:bg-velo">
        <Icona nome="chiudi" className="h-4 w-4" />
      </button>
    </li>
  )
}

function Nota({ v, persone, togli }: { v: Voce; persone: Persona[]; togli: () => void }) {
  const [tutta, setTutta] = useState(false)
  const lunga = v.testo.length > 240
  return (
    <li className="rounded-[4px] bg-giallo-fondo px-3 py-2.5 ring-1 ring-giallo-bordo">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-inchiostro">{chi(v.autore, persone)}, {quandoBreve(v.creato_il)}</span>
        <button type="button" onClick={togli} className="text-[13px] font-semibold text-inchiostro underline-offset-2 hover:underline">Togli</button>
      </div>
      <p className="whitespace-pre-wrap break-words text-[14px] leading-[1.5] text-inchiostro">{lunga && !tutta ? v.testo.slice(0, 240) + '…' : v.testo}</p>
      {lunga && <button type="button" onClick={() => setTutta(!tutta)} className="mt-1 text-[14px] font-semibold text-blu-scuro">{tutta ? 'Mostra meno' : 'Leggi tutta'}</button>}
    </li>
  )
}

export default function Progetti({ io }: { io: string }) {
  const { dati, errore, caricando, rifai } = useDati(leggiProgetti)
  const gente = useDati(leggiPersone)
  const persone = gente.dati ?? []
  const { mostra, vista } = useAvviso()
  const [aperto, setAperto] = useState<string | null>(null)
  const me = io.toLowerCase()
  // Dre (il team che vende) vede tutto; chi riceve i clienti vede i suoi
  const ricevo = !me.endsWith('@studiogalilei.com') || persone.some((x) => x.email === me)
  const miei = (dati ?? []).filter((x) => !ricevo || x.persone.includes(me))
  const p = miei.find((x) => x.id === aperto) ?? null
  return (
    <div className="mx-auto max-w-2xl pb-10">
      <h1 className="font-titolo text-[26px] font-extrabold leading-tight text-navy">Progetti</h1>
      <p className="mb-4 text-[14px] text-inchiostro">{ricevo ? 'I clienti che Dre ti ha passato. Tocca un cliente per stato, accordo, cose da fare e note.' : 'I clienti che hai condiviso.'}</p>
      {errore && !dati ? <Errore testo={errore} riprova={() => { void rifai() }} />
        : caricando && !dati ? <Carico righe={3} />
          : !miei.length ? <Vuoto>{ricevo ? 'Ancora nessun cliente. Quando Dre te ne passa uno, lo trovi qui.' : 'Nessun cliente condiviso. Dalla scheda di un lead premi «Condividi con…».'}</Vuoto>
            : <ul className="space-y-2.5">{miei.map((x) => <Carta key={x.id} p={x} persone={persone} team={!ricevo} apri={() => setAperto(x.id)} />)}</ul>}
      {p && <Scheda key={p.id} p={p} io={io} persone={persone} chiudi={() => setAperto(null)} ricarica={rifai} avvisa={(t) => mostra({ testo: t })} />}
      {vista}
    </div>
  )
}
