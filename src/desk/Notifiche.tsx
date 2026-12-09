// LE NOTIFICHE DEL DESK SUL TELEFONO (9/12/2026, Dre). Un riquadro in cima a «Da seguire» finche' non sono attive:
// un tocco, il telefono chiede il permesso, e il Desk avvisa 10 minuti prima delle chiamate, all'ora giusta e
// «Com'è andata con Nome?» dopo. Le manda supabase/functions/desk-avvisi; qui si salva solo l'indirizzo del telefono.
// Sull'iPhone le notifiche web esistono solo se il Desk e' aggiunto alla schermata Home: allora lo diciamo.
import { useEffect, useState } from 'react'
import { supabase, demo } from '../lib/supabase'
import { Icona } from '../ui/pezzi'

// la chiave pubblica VAPID (pubblica davvero: quella privata sta solo nei segreti di Supabase)
const VAPID = 'BO5EGNMcS94O-N3OLkmBd923j_zM93DUBRqxEkDZ7lTMw7u6_QGQZz8bDoBn_nt6gFj5oQiW0HHu96BZwvSB2Rs'

function chiave(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(s.length))
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}

type Stato = 'non-serve' | 'da-attivare' | 'home' | 'bloccate' | 'attive'

function iPhoneFuoriHome(): boolean {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
  const home = window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true
  return ios && !home
}

// Il Desk si apre da /desk (e la Home da /clara), ma il service worker vive in /clara/: la pagina non e' mai
// «controllata» e navigator.serviceWorker.ready non arriva mai (9/12, il riquadro non compariva a Dre).
// Per le notifiche basta la registrazione, non serve che controlli la pagina: la prendiamo direttamente.
async function registrazione(): Promise<ServiceWorkerRegistration> {
  const tutte = await navigator.serviceWorker.getRegistrations()
  const r = tutte.find((x) => (x.active ?? x.waiting ?? x.installing)?.scriptURL.endsWith('/sw.js'))
    ?? await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL })
  if (r.active) return r
  const w = r.installing ?? r.waiting
  await new Promise<void>((ok) => {
    if (!w) { ok(); return }
    w.addEventListener('statechange', () => { if (w.state === 'activated') ok() })
    window.setTimeout(ok, 8000)
  })
  return r
}

async function salva(sub: PushSubscription): Promise<void> {
  const j = sub.toJSON()
  if (demo) { (window as unknown as { __iscrizione?: unknown }).__iscrizione = j; return }
  const { data: { user } } = await supabase.auth.getUser()
  if (!user?.email) throw new Error('nessun utente')
  const { error } = await supabase.from('desk_push').upsert({
    endpoint: j.endpoint, user_id: user.id, email: user.email.toLowerCase(), p256dh: j.keys?.p256dh, auth: j.keys?.auth,
  }, { onConflict: 'endpoint' })
  if (error) throw error
}

export default function Notifiche({ avvisa }: { avvisa: (t: string) => void }) {
  const [stato, setStato] = useState<Stato>('non-serve')
  const [lavoro, setLavoro] = useState(false)

  useEffect(() => {
    if (iPhoneFuoriHome()) { setStato('home'); return }
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return
    if (Notification.permission === 'denied') { setStato('bloccate'); return }
    void registrazione().then(async (reg) => {
      const sub = await reg.pushManager.getSubscription()
      if (sub && Notification.permission === 'granted') {
        // gia' attive: si risalva l'indirizzo (puo' cambiare) e il riquadro non si vede
        try { await salva(sub) } catch { /* ci riprova la prossima volta */ }
        setStato('attive')
      } else setStato('da-attivare')
    }).catch(() => setStato('da-attivare'))
  }, [])

  const attiva = async () => {
    setLavoro(true)
    try {
      const permesso = await Notification.requestPermission()
      if (permesso !== 'granted') { setStato(permesso === 'denied' ? 'bloccate' : 'da-attivare'); return }
      const reg = await registrazione()
      const sub = (await reg.pushManager.getSubscription()) ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chiave(VAPID) })
      await salva(sub)
      setStato('attive')
      // la prova vera: il server manda subito una notifica a questo telefono
      if (!demo) {
        const { data } = await supabase.functions.invoke('desk-avvisi', { body: { prova: true } })
        avvisa(data?.ok ? 'Notifiche attive: te ne ho mandata una di prova.' : 'Notifiche attive, ma la prova non è partita. Lo controllo io.')
      } else avvisa('Notifiche attive su questo telefono.')
    } catch {
      avvisa('Non sono riuscito ad attivarle. Riprova tra poco.')
    } finally {
      setLavoro(false)
    }
  }

  if (stato === 'non-serve' || stato === 'attive') return null
  const testo = stato === 'home'
    ? 'Per ricevere le notifiche aggiungi il Desk alla schermata Home: Condividi, poi «Aggiungi alla schermata Home». Poi aprilo da lì.'
    : stato === 'bloccate'
      ? 'Le notifiche sono bloccate. Riattivale dalle impostazioni del telefono, alla voce Desk.'
      : '10 minuti prima di chiamare, all\'ora giusta, e «Com\'è andata?» dopo.'
  return (
    <div className="mb-5 flex items-center gap-3 rounded-xl bg-white p-3 pl-4 shadow-[var(--shadow-carta)]">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-ok-fondo text-ok-testo"><Icona nome="campana" className="h-5 w-5" /></span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold text-navy">Notifiche sul telefono</p>
        <p className="text-[13px] leading-snug text-tenue">{testo}</p>
      </div>
      {stato === 'da-attivare' && (
        <button type="button" disabled={lavoro} onClick={() => { void attiva() }}
                className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-ok-segno px-4 text-[14px] font-semibold text-white transition-colors duration-150 hover:bg-ok-testo disabled:opacity-60">
          {lavoro ? 'Un attimo' : 'Attiva'}
        </button>
      )}
    </div>
  )
}
