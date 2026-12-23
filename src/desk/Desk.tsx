// IL LINKEDIN DESK (27/11/2026). Dre: «eliminiamo tutto cio' che riguarda l'outbound, il desk diventa prettamente
// per LinkedIn». Due zone: Post (il compositore e il calendario) e Persone (il funnel LinkedIn con Expandi: chi risponde, i documenti; prima: le aziende del giorno a cui mandare la
// richiesta). Chiunque del team entra con il suo account e vede solo le sue cose (le regole stanno nel database).
// Indirizzi: #/d/lead (e #/d/post per guardare i post automatici, fuori dal menu).
// 8/12: prima zona i Lead della landing Touris (il foglio condiviso con Carlo e Giacomo), da gestire dal telefono.
// 8/12, Dre: «il desk mi servira' solo per gestire i lead Meta»: nel menu c'e' solo Lead. Persone (il funnel con
// Expandi, trial scaduto) e' tolta; i post automatici continuano a uscire da soli e si vedono ancora a #/d/post.
// 9/12, Dre: tre voci con l'icona, sul telefono in una barra in basso: Da seguire, Vinti e persi, LinkedIn (i post).
// 10/12, Dre: la voce S.A., il Sales Assistant: scrive e allega, la routine di Claude fa e risponde (Sa.tsx).
// 16/12, Dre: la password dimenticata. Dal link della mail (o da #/d/password) si apre NuovaPassword.
// 10/12, Dre: una voce Chat, con i messaggi WhatsApp da mandare ai lead gia' pronti (Chat.tsx).
// 21/12-22/12, Dre: in Da seguire le call lette dal suo calendario e «Fissa call» (datiCall.ts).
// 21/12, Dre: «collegalo al dominio e fallo navigare clean». Su www.studiogalilei.com gli indirizzi sono puliti:
// /desk/lead, /desk/chat, /desk/sa, /desk/chiusi, /desk/linkedin (next.config.ts del sito li serve). I vecchi
// 23/12, Dre: «dividi sotto, proprio separate»: Call e Da seguire. Call sta a /desk#/d/call. Aprendo /desk da solo si va su
// Call se oggi ce n'e' ancora una, se no su Da seguire. #/d/lead/<id> (dalle notifiche) apre la scheda di quel lead.
// #/d/... (notifiche, widget, segnalibri) portano li'. Sulla copia di github.io resta il cancelletto.
import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, arrivoDaRecupero } from '../lib/supabase'
import Login from '../Login'
import NuovaPassword from './NuovaPassword'
import { Icona, type NomeIcona } from '../ui/pezzi'
import Linkedin from './Linkedin'
import Lead from './Lead'
import Chat from './Chat'
import Sa from './Sa'
import Progetti from './Progetti'
import { leggiPersone } from './datiProgetti'
import { useDati } from '../ui/uso'
import { calendarioRicordato } from './datiCall'
import { giornoRoma, inArrivo } from '../../supabase/functions/desk-avvisi/giornata.ts'

type Voce = 'call' | 'lead' | 'chat' | 'sa' | 'chiusi' | 'linkedin' | 'progetti'
const VOCI: Array<{ voce: Voce; nome: string; icona: NomeIcona }> = [
  { voce: 'call', nome: 'Call', icona: 'oggi' },
  { voce: 'lead', nome: 'Da seguire', icona: 'telefono' },
  // 22/12, Dre: «toglimi LinkedIn e la chat»; poi «promemoria nei filtri»: i promemoria stanno nel filtro di Da seguire.
  // Chat, S.A. e LinkedIn escono dal menu ma restano ai loro indirizzi.
  { voce: 'progetti', nome: 'Progetti', icona: 'cartella' },
  { voce: 'chiusi', nome: 'Vinti e persi', icona: 'archivio' },
]
// 22/12, Dre: chi fa i progetti entra e vede solo Progetti (i clienti che Dre gli ha passato): chi sta in
// desk_collaboratori, e chiunque non abbia la mail di Studio Galilei.

const PULITO = /^\/desk(\/|$)/.test(window.location.pathname)
const VOCI_PULITE = /^#\/d\/(lead|chat|sa|chiusi|linkedin|post|progetti)$/
// all'apertura, un vecchio #/d/chat diventa /desk/chat (gli altri cancelletti, come il ritorno da LinkedIn, restano)
if (PULITO) {
  const m = VOCI_PULITE.exec(window.location.hash)
  if (m) window.history.replaceState(null, '', '/desk/' + m[1] + window.location.search)
}
/** L'indirizzo della voce: /desk/chat sul dominio, #/d/chat altrove. */
const indirizzo = (v: string) => (PULITO && v !== 'call' ? '/desk/' + v : (PULITO ? '/desk' : '') + '#/d/' + v)

function leggi(): Voce {
  const h = window.location.hash.startsWith('#/d/') || !PULITO
    ? window.location.hash
    : '#/d/' + window.location.pathname.replace(/^\/desk\/?/, '')
  if (/^#\/d\/(post|linkedin)/.test(h)) return 'linkedin'
  if (/^#\/d\/chiusi/.test(h)) return 'chiusi'
  if (/^#\/d\/chat/.test(h)) return 'chat'
  if (/^#\/d\/sa/.test(h)) return 'sa'
  if (/^#\/d\/progetti/.test(h)) return 'progetti'
  if (/^#\/d\/call/.test(h)) return 'call'
  if (/^#\/d\/lead/.test(h)) return 'lead'
  const ora = new Date()
  const oggi = calendarioRicordato()?.call.some((c) => giornoRoma(new Date(c.inizio)) === giornoRoma(ora) && inArrivo(c, ora) && c.ospiti.some((o) => !o.email.endsWith('@studiogalilei.com')))
  return oggi ? 'call' : 'lead'
}

/** Il lead da aprire subito, se si arriva da una notifica. */
function leadDaAprire(): string | null {
  const m = /^#\/d\/lead\/(.+)$/.exec(window.location.hash)
  try { return m ? decodeURIComponent(m[1]) : null } catch { return null }
}

export default function Desk() {
  const [session, setSession] = useState<Session | null>(null)
  const [pronta, setPronta] = useState(false)
  const [voce, setVoce] = useState<Voce>(leggi)
  const [daAprire, setDaAprire] = useState(leadDaAprire)
  const [password, setPassword] = useState(() => arrivoDaRecupero || /^#\/d\/password/.test(window.location.hash))

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => { setSession(data.session); setPronta(true) })
    const { data: sub } = supabase.auth.onAuthStateChange((e, s) => { setSession(s); if (e === 'PASSWORD_RECOVERY') setPassword(true) })
    return () => sub?.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    const cambia = () => { setVoce(leggi()); setDaAprire(leadDaAprire()); if (/^#\/d\/password/.test(window.location.hash)) setPassword(true) }
    window.addEventListener('hashchange', cambia)
    window.addEventListener('popstate', cambia)
    // il Desk e' gia' aperto e si tocca una notifica: il service worker dice dove andare (public/push-sw.js)
    const sw = navigator.serviceWorker
    const dallaNotifica = (e: MessageEvent) => {
      const url = (e.data as { apri?: string } | null)?.apri
      const h = url ? new URL(url, window.location.origin).hash : ''
      if (h.startsWith('#/d/')) window.location.hash = h
    }
    sw?.addEventListener('message', dallaNotifica)
    sw?.startMessages()
    return () => { window.removeEventListener('hashchange', cambia); window.removeEventListener('popstate', cambia); sw?.removeEventListener('message', dallaNotifica) }
  }, [])

  /** Cambia voce senza ricaricare: sul dominio l'indirizzo pulito, altrove il cancelletto. */
  const vai = (v: Voce) => {
    window.history.pushState(null, '', indirizzo(v))
    setVoce(v)
    setDaAprire(null)
  }
  const clic = (v: Voce) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    vai(v)
  }

  // chi riceve i clienti (desk_collaboratori): letto appena si e' dentro
  const gente = useDati(() => (session ? leggiPersone() : Promise.resolve([])), [session?.user.id])

  if (!pronta) return <div className="min-h-dvh bg-fondo" />
  if (!session) return <Login />
  if (password) return <NuovaPassword onFatto={() => { setPassword(false); vai('lead') }} />
  // 22/12: chi entra da fuori con una password provvisoria (data da Dre) se ne sceglie una sua al primo accesso
  const u = session.user
  if (u.app_metadata?.provider === 'email' && !(u.email ?? '').toLowerCase().endsWith('@studiogalilei.com') && !u.user_metadata?.password_scelta) {
    return <NuovaPassword primo onFatto={() => { void supabase.auth.refreshSession().then(({ data }) => setSession(data.session)) }} />
  }

  const mia = (session.user.email ?? '').toLowerCase()
  const ricevo = !mia.endsWith('@studiogalilei.com') || !!gente.dati?.some((x) => x.email === mia)
  const voci = ricevo ? VOCI.filter((v) => v.voce === 'progetti') : VOCI
  const vista: Voce = ricevo ? 'progetti' : voce

  return (
    <div className="min-h-dvh bg-fondo text-inchiostro lg:flex">
      <nav aria-label="Sezioni" className="hidden w-56 shrink-0 flex-col bg-navy-scuro px-3 py-5 text-white lg:sticky lg:top-0 lg:flex lg:h-dvh">
        <div className="mb-6 flex items-center gap-3 px-3">
          <img src={`${import.meta.env.BASE_URL}sg-simbolo.svg`} alt="Studio Galilei" width={26} height={30} className="shrink-0 brightness-0 invert" />
          <span className="leading-tight"><span className="block text-[11px] font-extrabold tracking-[.14em]">STUDIO GALILEI</span><span className="block text-[10px] tracking-[.12em] text-white/70">DESK</span></span>
        </div>
        <ul className="space-y-1">
          {voci.map((v) => (
            <li key={v.voce}>
              <a href={indirizzo(v.voce)} onClick={clic(v.voce)} aria-current={vista === v.voce ? 'page' : undefined}
                 className={`flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-[14px] font-semibold ${vista === v.voce ? 'bg-white text-navy' : 'text-white/85 hover:bg-white/10'}`}>
                <Icona nome={v.icona} className="h-[18px] w-[18px]" /> {v.nome}
              </a>
            </li>
          ))}
        </ul>
        <a href="#/d/password" className="mt-auto flex min-h-11 items-center rounded-xl px-3.5 text-[13px] font-semibold text-white/70 hover:text-white">Cambia password</a>
        <button type="button" onClick={() => void supabase.auth.signOut()} className="min-h-11 rounded-xl px-3.5 text-left text-[13px] font-semibold text-white/70 hover:text-white">Esci</button>
      </nav>

      <main className="min-w-0 flex-1 px-[max(0.875rem,env(safe-area-inset-left))] pb-[calc(92px+env(safe-area-inset-bottom))] pt-[calc(14px+env(safe-area-inset-top))] lg:px-8 lg:pb-12 lg:pt-8">
        {vista === 'progetti' ? <Progetti io={session.user.email ?? ''} /> : voce === 'linkedin' ? <Linkedin /> : voce === 'chat' ? <Chat /> : voce === 'sa' ? <Sa /> : <Lead vista={voce} daAprire={daAprire} aperta={() => { window.history.replaceState(null, '', indirizzo('lead')); setDaAprire(null) }} />}
      </main>

      <nav aria-label="Sezioni" className="fixed inset-x-0 bottom-0 z-40 border-t border-bordo bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="mx-auto flex max-w-md">
          {voci.map((v) => (
            <li key={v.voce} className="flex-1">
              <a href={indirizzo(v.voce)} onClick={clic(v.voce)} aria-current={vista === v.voce ? 'page' : undefined}
                 className={`flex min-h-[60px] flex-col items-center justify-center gap-1 text-[12px] font-semibold transition-colors duration-150 ${vista === v.voce ? 'text-blu-scuro' : 'text-spento'}`}>
                <span className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-150 ${vista === v.voce ? 'bg-noi-fondo' : ''}`}>
                  <Icona nome={v.icona} className="h-[22px] w-[22px]" />
                </span>
                {v.nome}
              </a>
            </li>
          ))}
        </ul>
      </nav>

    </div>
  )
}
