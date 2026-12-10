// Le notifiche del Desk (9/12/2026): il service worker della PWA le mostra anche ad app chiusa.
// Arrivano da supabase/functions/desk-avvisi come { titolo, testo, tag, url }; toccandole si apre il Desk (sulla Chat per i messaggi).
self.addEventListener('push', (event) => {
  let d = {}
  try { d = event.data ? event.data.json() : {} } catch { d = { titolo: event.data ? event.data.text() : 'Desk' } }
  event.waitUntil(self.registration.showNotification(d.titolo || 'Desk', {
    body: d.testo || '',
    tag: d.tag || undefined,
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    data: { url: d.url || '/desk#/d/lead' },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  // il Desk si apre da /desk, fuori dallo scope del service worker: si cerca una finestra dello stesso sito
  const url = new URL((event.notification.data && event.notification.data.url) || '/desk#/d/lead', self.location.origin).href
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((finestre) => {
    // una finestra del Desk gia' aperta si porta davanti; altrimenti se ne apre una
    for (const f of finestre) if (/\/(desk|clara)/.test(new URL(f.url).pathname)) return f.focus()
    return self.clients.openWindow(url)
  }))
})
