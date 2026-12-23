// L'ISCRIZIONE ALLE NOTIFICHE (23/12/2026). Due dispositivi di Dre su tre rifiutavano ogni notifica e il Desk li diceva
// «attivi»: avevano ancora l'iscrizione del vecchio workspace, fatta con un'altra chiave, e la si riusava com'era.
// Un'iscrizione vale solo se e' nata con la chiave di adesso: se no si butta e se ne fa una nuova.

export function chiave(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(s.length))
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}

/** Vera se l'iscrizione e' nata con questa chiave. Se il browser non lo dice, ci si fida. */
export function stessaChiave(sub: PushSubscription, vapid: string): boolean {
  const sua = sub.options?.applicationServerKey
  if (!sua) return true
  const a = new Uint8Array(sua), b = chiave(vapid)
  return a.length === b.length && a.every((x, i) => x === b[i])
}

/** L'iscrizione buona di questo dispositivo, e l'indirizzo vecchio da dimenticare se e' stata rifatta. */
export async function iscrivi(push: PushManager, vapid: string): Promise<{ sub: PushSubscription; vecchio?: string }> {
  const c = await push.getSubscription()
  if (c && stessaChiave(c, vapid)) return { sub: c }
  if (c) await c.unsubscribe()
  return { sub: await push.subscribe({ userVisibleOnly: true, applicationServerKey: chiave(vapid) }), vecchio: c?.endpoint }
}
