// Le notifiche del Desk (9/12/2026): il service worker della PWA le mostra anche ad app chiusa.
// Arrivano da supabase/functions/desk-avvisi come { titolo, testo, tag }; toccandole si apre il Desk sui lead.
self.addEventListener('push', (event) => {
  let d = {}
  try { d = event.data ? event.data.json() : {} } catch { d = { titolo: event.data ? event.data.text() : 'Desk' } }
  event.waitUntil(self.registration.showNotification(d.titolo || 'Desk', {
    body: d.testo || '',
    tag: d.tag || undefined,
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    data: { url: './#/d/lead' },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL((event.notification.data && event.notification.data.url) || './#/d/lead', self.registration.scope).href
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((finestre) => {
    for (const f of finestre) if (f.url.startsWith(self.registration.scope)) { f.navigate(url); return f.focus() }
    return self.clients.openWindow(url)
  }))
})
