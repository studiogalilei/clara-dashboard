// JAY NELLA ZONA LINKEDIN (16/12/2026). Dre: «voglio gestire tutto da Muse, e LinkedIn diventa la zona in cui monitoro
// le cose che ha preparato lui, le conversazioni, il lavoro che sta facendo». Muse si chiama Jay.
// Chi guarda: Dre, dal telefono o dal computer, per capire in dieci secondi cosa sta facendo Jay.
// Cosa vuole fare dopo: fermarlo (Pausa), aprire una conversazione, aprire un post del calendario (sotto).
// La chiave per Jay sta dietro «Chiave»: si usa una volta, non merita un bottone in vista.
import { useCallback, useState } from 'react'
import { Bottone, Errore } from '../ui/pezzi'
import { useDati } from '../ui/uso'
import { leggiJay, nuovaChiave, pausa, revoca, type Conversazione, type Fase, type Voce } from './datiJay'

const FASE: Record<Fase, { nome: string; stile: string }> = {
  connessione: { nome: 'Connessione', stile: 'bg-velo text-inchiostro' },
  dm: { nome: 'Messaggio', stile: 'bg-noi-fondo text-noi-testo' },
  risposta: { nome: 'Ha risposto', stile: 'bg-loro-fondo text-loro-testo' },
  obiezione: { nome: 'Obiezione', stile: 'bg-attesa-fondo text-attesa-testo' },
  call: { nome: 'Call', stile: 'bg-ok-fondo text-ok-testo' },
  cliente: { nome: 'Cliente', stile: 'bg-ok-segno text-white' },
  perso: { nome: 'Perso', stile: 'bg-velo text-tenue' },
}
const TIPO: Record<Voce['tipo'], string> = { fatto: 'Fatto', imparato: 'Imparato', taglio: 'Taglio', raddoppio: 'Raddoppio', avviso: 'Avviso' }

function quando(iso: string) {
  const d = new Date(iso); const oggi = new Date()
  const ieri = new Date(); ieri.setDate(oggi.getDate() - 1)
  const ora = d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
  if (d.toDateString() === oggi.toDateString()) return `oggi ${ora}`
  if (d.toDateString() === ieri.toDateString()) return `ieri ${ora}`
  return `${d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })} ${ora}`
}

function Riga({ c }: { c: Conversazione }) {
  const f = FASE[c.fase]
  const nome = c.persona || c.azienda || 'Senza nome'
  return (
    <li className="border-t border-bordo py-3 first:border-t-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {c.link ? <a href={c.link} target="_blank" rel="noreferrer" className="text-[15px] font-bold text-inchiostro underline-offset-2 hover:underline">{nome}</a>
            : <span className="text-[15px] font-bold text-inchiostro">{nome}</span>}
          {c.persona && c.azienda && <span className="text-[14px] text-tenue"> · {c.azienda}</span>}
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${f.stile}`}>{f.nome}</span>
      </div>
      {c.ultimo_messaggio && <p className="mt-1 line-clamp-2 text-[14px] text-inchiostro/90">«{c.ultimo_messaggio}»</p>}
      <p className="mt-1 text-[13px] text-tenue">{c.prossimo_passo ? `${c.prossimo_passo} · ` : ''}{quando(c.aggiornato_il)}</p>
    </li>
  )
}

function Chiave({ creata, avvisa, rifai }: { creata: string | null; avvisa: (t: string) => void; rifai: () => void }) {
  const [aperta, setAperta] = useState(false)
  const [nuova, setNuova] = useState<string | null>(null)
  const [lavoro, setLavoro] = useState(false)
  const crea = async () => {
    if (creata && !window.confirm('La chiave di adesso smette di valere: Jay dovrà usare quella nuova. Procedo?')) return
    setLavoro(true)
    try { setNuova(await nuovaChiave()); rifai() } catch (e) { avvisa(e instanceof Error ? e.message : 'Chiave non creata.') } finally { setLavoro(false) }
  }
  const togli = async () => {
    if (!window.confirm('Jay non potrà più scrivere nel Desk finché non crei una chiave nuova. Procedo?')) return
    setLavoro(true)
    try { await revoca(); setNuova(null); avvisa('Chiave tolta: Jay è fuori.'); rifai() } catch (e) { avvisa(e instanceof Error ? e.message : 'Non l’ho tolta.') } finally { setLavoro(false) }
  }
  const copia = async () => { if (nuova) { try { await navigator.clipboard.writeText(nuova); avvisa('Chiave copiata: incollala a Jay.') } catch { avvisa('Non riesco a copiarla: selezionala a mano.') } } }
  if (!aperta) return (
    <button type="button" onClick={() => setAperta(true)} className="min-h-11 text-[14px] font-semibold text-blu-scuro">
      {creata ? 'Chiave' : 'Collega Jay'}
    </button>
  )
  return (
    <div className="mt-3 w-full rounded-xl border border-bordo bg-fondo px-4 py-3">
      {nuova ? (
        <>
          <p className="text-[14px] font-semibold text-inchiostro">La chiave di Jay. Si vede solo adesso: copiala e dalla a Jay.</p>
          <code className="mt-2 block select-all break-all rounded-lg bg-white px-3 py-2 text-[13px] text-inchiostro">{nuova}</code>
          <div className="mt-2 flex gap-2"><Bottone tipo="primo" onClick={() => void copia()}>Copia</Bottone><Bottone onClick={() => { setNuova(null); setAperta(false) }}>Fatto</Bottone></div>
        </>
      ) : (
        <>
          <p className="text-[14px] text-inchiostro">{creata ? `Jay ha una chiave dal ${new Date(creata).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}.` : 'Jay non ha ancora una chiave: senza, non può scrivere nel Desk.'}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Bottone tipo={creata ? 'secondo' : 'primo'} onClick={() => void crea()} disabled={lavoro}>{creata ? 'Cambia chiave' : 'Crea la chiave'}</Bottone>
            {creata && <Bottone onClick={() => void togli()} disabled={lavoro} className="text-no-testo">Togli la chiave</Bottone>}
            <Bottone tipo="piatto" onClick={() => setAperta(false)}>Chiudi</Bottone>
          </div>
        </>
      )}
    </div>
  )
}

export default function Jay({ avvisa }: { avvisa: (t: string) => void }) {
  const { dati, errore, rifai } = useDati(leggiJay)
  const ricarica = useCallback(() => { void rifai() }, [rifai])
  const [lavoro, setLavoro] = useState(false)
  if (errore) return <Errore testo={errore} riprova={ricarica} />
  if (!dati) return <div className="h-40 animate-pulse rounded-2xl bg-white motion-reduce:animate-none" />
  const s = dati.stato
  const inPausa = Boolean(s?.in_pausa)
  const cambiaPausa = async () => {
    setLavoro(true)
    try { await pausa(!inPausa); avvisa(inPausa ? 'Jay riparte.' : 'Jay è in pausa: i suoi post non escono e non può scrivere.'); ricarica() }
    catch (e) { avvisa(e instanceof Error ? e.message : 'Non ci sono riuscito.') } finally { setLavoro(false) }
  }
  const attive = dati.conversazioni.filter((c) => c.fase !== 'perso' && c.fase !== 'cliente')
  const call = dati.conversazioni.filter((c) => c.fase === 'call').length

  return (
    <section aria-label="Jay" className="rounded-2xl border border-bordo bg-white px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-titolo text-[22px] font-extrabold text-navy">
            Jay
            <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${inPausa ? 'bg-attesa-fondo text-attesa-testo' : s?.chiave_creata_il ? 'bg-ok-fondo text-ok-testo' : 'bg-velo text-inchiostro'}`}>
              {inPausa ? 'In pausa' : s?.chiave_creata_il ? 'Al lavoro' : 'Non collegato'}
            </span>
          </h2>
          <p className="text-[14px] text-tenue">
            {inPausa && s?.pausa_il ? `In pausa da ${quando(s.pausa_il)}. I suoi post restano in calendario e non escono.`
              : s?.ultimo_contatto ? `Ultimo contatto ${quando(s.ultimo_contatto)}` : 'Non si è ancora fatto sentire.'}
          </p>
        </div>
        <Bottone tipo={inPausa ? 'primo' : 'secondo'} onClick={() => void cambiaPausa()} disabled={lavoro}>{inPausa ? 'Riparti' : 'Pausa'}</Bottone>
      </div>
      <Chiave creata={s?.chiave_creata_il ?? null} avvisa={avvisa} rifai={ricarica} />

      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        <div>
          <h3 className="text-[16px] font-bold text-inchiostro">Conversazioni <span className="font-semibold text-tenue">{attive.length} aperte{call ? `, ${call} in call` : ''}</span></h3>
          {dati.conversazioni.length ? <ul className="mt-1">{dati.conversazioni.slice(0, 8).map((c) => <Riga key={c.id} c={c} />)}</ul>
            : <p className="mt-2 text-[14px] text-tenue">Ancora nessuna. Qui compare chi Jay segue: connessione, messaggio, risposta, call.</p>}
        </div>
        <div>
          <h3 className="text-[16px] font-bold text-inchiostro">Cosa sta facendo</h3>
          {dati.diario.length ? (
            <ul className="mt-1">
              {dati.diario.slice(0, 8).map((v) => (
                <li key={v.id} className="border-t border-bordo py-2.5 first:border-t-0">
                  <p className="text-[14px] text-inchiostro"><span className="font-bold">{TIPO[v.tipo]}.</span> {v.testo}</p>
                  <p className="text-[13px] text-tenue">{quando(v.creato_il)}</p>
                </li>
              ))}
            </ul>
          ) : <p className="mt-2 text-[14px] text-tenue">Ancora niente. Qui Jay scrive cosa ha fatto, cosa ha imparato e cosa taglia.</p>}
        </div>
      </div>
    </section>
  )
}
