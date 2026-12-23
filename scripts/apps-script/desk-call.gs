// IL CALENDARIO COMANDA (21/12/2026, Dre: strada A). Uno script Google a se', che gira come Dre:
// - legge le call dal calendario di Dre (CALENDARI: si possono aggiungere altri calendari) con gli invitati,
//   cosi' il Desk aggancia ogni evento al lead tramite la mail dell'invitato. Crea, sposta o annulla un evento
//   solo quando Dre preme «Imposta», «Sposta» o «Annulla» nella scheda del lead (doPost, piu' sotto). Da solo mai.
// - da' a ogni lead del foglio (tranne i clienti storici) un codice PS01, PS02... e la sua cartella dentro
//   la cartella madre dei prospect. Il codice vive nel nome della cartella: e' l'unico posto dove sta.
//
// I numeri veri (foglio, cartella, calendari) non stanno qui: questo file e' pubblico. Si mettono nelle
// Proprieta' dello script (Impostazioni del progetto > Proprieta' script): FOGLIO_ID, CARTELLA_ID, CALENDARI
// (le mail separate da virgola). Niente chiavi: chi chiede si controlla con delTeam_.
// Serve il servizio avanzato «Google Calendar API» (Servizi > +), per il link di Meet e gli invitati.
//
// Si pubblica come App web: Esegui come «Me», Chi ha accesso «Chiunque». A chi non e' entrato nel Desk risponde solo «no».

// Nella copia da incollare (fuori da questo repository) qui ci sono i valori veri: prepara() li salva nelle Proprieta'.
const VALORI = { FOGLIO_ID: '', CARTELLA_ID: '', CALENDARI: '' }
const INTERNI = /@studiogalilei\.com$/i
const GIORNI_INDIETRO = 7
const GIORNI_AVANTI = 60

function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k) || '' }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON) }

/** Da lanciare una volta dall'editor: salva i valori e prova la lettura. */
function prepara() {
  const p = PropertiesService.getScriptProperties()
  Object.keys(VALORI).forEach(function (k) { if (VALORI[k] && !p.getProperty(k)) p.setProperty(k, VALORI[k]) })
  p.deleteProperty('CHIAVE') // 22/12: niente piu' chiave, vedi delTeam_
  Logger.log('Controllo accessi: chi non e\' entrato riceve ' + delTeam_({ token: 'x', apikey: 'x' }))
  const d = leggi_()
  Logger.log('Prova: ' + d.call.length + ' call, ' + d.prospect.length + ' prospect')
}

// 22/12: chi chiede lo dice Supabase, non una chiave. Il Desk passa l'accesso della persona, qui si chiede a Supabase
// di chi e': solo un account @studiogalilei.com confermato legge o imposta call. Nessun segreto da copiare o da perdere.
const SUPABASE = 'https://tqssfcuzezlczfceqsmk.supabase.co'
function delTeam_(d) {
  if (!d || !d.token || !d.apikey) return false
  const r = UrlFetchApp.fetch(SUPABASE + '/auth/v1/user', { muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + String(d.token), apikey: String(d.apikey) } })
  if (r.getResponseCode() !== 200) return false
  const u = JSON.parse(r.getContentText())
  return INTERNI.test(String(u.email || '')) && !!u.email_confirmed_at
}

// 23/12: il calendario si legge da solo ogni 5 minuti (funzione desk-calendario), e li' non c'e' una persona entrata. Porta un
// biglietto: qui si chiede alla funzione stessa se e' suo. Vale una volta sola e per due minuti, e apre solo la lettura delle call.
function biglietto_(d) {
  if (!d || !/^[0-9a-f-]{36}$/.test(String(d.biglietto || ''))) return false
  const r = UrlFetchApp.fetch(SUPABASE + '/functions/v1/desk-calendario', { method: 'post', contentType: 'application/json',
    muteHttpExceptions: true, payload: JSON.stringify({ biglietto: String(d.biglietto) }) })
  return r.getResponseCode() === 200 && JSON.parse(r.getContentText()).ok === true
}

function doGet() { return json_({ ok: false, perche: 'no' }) }

// 22/12, Dre: «Imposta call» dal Desk. Scelgo il tipo, il giorno e l'ora, premo Imposta e al lead arriva l'invito
// Google Calendar con il link Meet. L'evento nasce sul calendario di Dre, a suo nome: lo crea solo il suo clic.
function doPost(e) {
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}')
    if (d.azione === 'call' && biglietto_(d)) return json_({ ok: true, call: call_() })
    if (!delTeam_(d)) return json_({ ok: false, perche: 'no' })
    if (d.azione === 'imposta') return json_(fissa_(d))
    if (d.azione === 'sposta') return json_(sposta_(d))
    if (d.azione === 'annulla') return json_(annulla_(d))
    if (d.azione === 'leggi') return json_(leggi_())
    return json_({ ok: false, perche: 'azione sconosciuta' })
  } catch (err) { return json_({ ok: false, perche: String(err) }) }
}

const TIPI = {
  conoscitiva: { titolo: 'Call conoscitiva', minuti: 60 },
  proposta: { titolo: 'Presentazione proposta', minuti: 60 },
  allineamento: { titolo: 'Call di allineamento', minuti: 30 },
  firma: { titolo: 'Firma contratto', minuti: 30 },
}

/** Una call sola per lead. Il Desk nasconde gia' il tasto, ma il calendario che ha a schermo puo' essere vecchio: il lead puo'
 *  aver prenotato online un minuto fa. Qui si guarda quello vero, subito prima di mandare l'invito (23/12, i due inviti). */
function giaFissata_(email) {
  const adesso = new Date()
  return (Calendar.Events.list('primary', { timeMin: adesso.toISOString(), timeMax: new Date(adesso.getTime() + GIORNI_AVANTI * 86400000).toISOString(),
    singleEvents: true, orderBy: 'startTime', maxResults: 2500 }).items || []).filter(function (ev) {
    return ev.status !== 'cancelled' && ev.start && ev.start.dateTime && new Date(ev.start.dateTime) > adesso &&
      (ev.attendees || []).some(function (x) { return String(x.email || '').toLowerCase() === email })
  })[0]
}
function fissa_(d) {
  const gia = giaFissata_(String(d.email || '').trim().toLowerCase())
  if (gia) return { ok: false, perche: 'Ha già una call il ' + Utilities.formatDate(new Date(gia.start.dateTime), 'Europe/Rome', 'd/M \'alle\' HH:mm') + '. Ricarica il Desk e sposta quella: non ho mandato niente.' }
  return imposta_(d)
}

function imposta_(d) {
  const tipo = TIPI[d.tipo]
  const email = String(d.email || '').trim().toLowerCase()
  const inizio = new Date(d.inizio)
  if (!tipo) return { ok: false, perche: 'Tipo di call sconosciuto.' }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, perche: 'Il lead non ha una mail valida: aggiungila nella scheda.' }
  if (isNaN(inizio.getTime()) || inizio.getTime() < Date.now() - 600000) return { ok: false, perche: 'Scegli un giorno e un\'ora che non sono già passati.' }
  const fine = new Date(inizio.getTime() + (Number(d.minuti) || tipo.minuti) * 60000)
  const ev = Calendar.Events.insert({
    summary: tipo.titolo + ' · Studio Galilei',
    description: String(d.descrizione || '').slice(0, 4000),
    start: { dateTime: inizio.toISOString(), timeZone: 'Europe/Rome' },
    end: { dateTime: fine.toISOString(), timeZone: 'Europe/Rome' },
    attendees: [{ email: email, displayName: String(d.nome || '') }],
    conferenceData: { createRequest: { requestId: Utilities.getUuid(), conferenceSolutionKey: { type: 'hangoutsMeet' } } },
  }, 'primary', { conferenceDataVersion: 1, sendUpdates: 'all' })
  return { ok: true, id: ev.iCalUID || ev.id, link: ev.hangoutLink || '', apri: ev.htmlLink || '', inizio: ev.start.dateTime, fine: ev.end.dateTime }
}

// 23/12, Dre: «permettimi di riprogrammare le call». La call si sposta, non se ne crea un'altra: stesso evento, stesso
// link, e al lead arriva l'invito con il nuovo orario. Le call prenotate dal sito vivono su Cal.com, che al vecchio orario
// manderebbe comunque i suoi promemoria: quelle si spostano la'.
function evento_(d) {
  const id = String(d.id || ''), email = String(d.email || '').trim().toLowerCase()
  if (!id || !email) return { perche: 'Non so quale call.' }
  const ev = (Calendar.Events.list('primary', { iCalUID: id }).items || []).filter(function (x) { return x.status !== 'cancelled' })[0]
  if (!ev || !ev.start || !ev.start.dateTime) return { perche: 'Questa call non è più nel tuo calendario. Ricarica il Desk.' }
  if (ev.recurringEventId || ev.recurrence) return { perche: 'È una call che si ripete: cambiala da Google Calendar.' }
  const sua = (ev.attendees || []).some(function (x) { return String(x.email || '').toLowerCase() === email })
  if (!sua) return { perche: 'Questa call non è con ' + email + '.' }
  return { ev: ev }
}
function calcom_(ev) {
  const m = String(ev.description || '').match(/cal\.com\/(?:booking|reschedule)\/([A-Za-z0-9]{8,})/)
  return m ? m[1] : ''
}
function cal_(uid, azione, corpo) {
  const r = UrlFetchApp.fetch('https://api.cal.com/v2/bookings/' + uid + '/' + azione, { method: 'post', contentType: 'application/json',
    muteHttpExceptions: true, headers: { 'cal-api-version': '2026-02-25' }, payload: JSON.stringify(corpo) })
  return { codice: r.getResponseCode(), ok: r.getResponseCode() < 300 }
}
const CAL_MUTO = 'Cal.com non risponde: non ho cambiato niente. Riprova tra poco.'
/** Cal.com ha capito e ha detto no (orario occupato, prenotazione non piu' valida). Il resto e' un guasto: si riprova. */
function rifiuta_(r) { return [400, 404, 409, 422].indexOf(r.codice) >= 0 }

function sposta_(d) {
  const inizio = new Date(d.inizio)
  if (isNaN(inizio.getTime()) || inizio.getTime() < Date.now() - 600000) return { ok: false, perche: 'Scegli un giorno e un\'ora che non sono già passati.' }
  const t = evento_(d)
  if (t.perche) return { ok: false, perche: t.perche }
  const ev = t.ev, vecchio = new Date(ev.start.dateTime)
  if (Math.abs(vecchio.getTime() - inizio.getTime()) < 60000) return { ok: false, perche: 'La call è già a quell\'ora.' }
  const uid = calcom_(ev)
  if (uid) {
    const r = cal_(uid, 'reschedule', { start: inizio.toISOString() })
    if (r.ok) return { ok: true, come: 'spostata', inizio: inizio.toISOString() }
    if (!rifiuta_(r)) return { ok: false, perche: CAL_MUTO }
    // quell'orario su Cal.com non si puo' prenotare: invito nuovo da Google, e solo dopo si toglie quello vecchio
    const n = imposta_(d)
    if (!n.ok) return n
    const via = vecchio.getTime() < Date.now() || togli_(ev, uid, 'Spostata: il nuovo orario è nell\'invito arrivato a parte.')
    return { ok: true, come: 'nuova', id: n.id, link: n.link, apri: n.apri, inizio: n.inizio, resta: !via }
  }
  const durata = new Date(ev.end.dateTime).getTime() - vecchio.getTime()
  const e = Calendar.Events.patch({
    start: { dateTime: inizio.toISOString(), timeZone: 'Europe/Rome' },
    end: { dateTime: new Date(inizio.getTime() + durata).toISOString(), timeZone: 'Europe/Rome' },
  }, 'primary', ev.id, { sendUpdates: 'all' })
  return { ok: true, come: 'spostata', inizio: e.start.dateTime }
}

/** Toglie la call dal calendario e avvisa chi c'era. Vero se e' andata. */
function togli_(ev, uid, motivo) {
  if (uid) {
    const r = cal_(uid, 'cancel', { cancellationReason: motivo })
    if (r.ok) return true // l'evento in Google lo toglie Cal.com
    if (!rifiuta_(r)) return false
  }
  Calendar.Events.remove('primary', ev.id, { sendUpdates: 'all' })
  return true
}

function annulla_(d) {
  const t = evento_(d)
  if (t.perche) return { ok: false, perche: t.perche }
  if (new Date(t.ev.start.dateTime).getTime() < Date.now()) return { ok: false, perche: 'Questa call è già cominciata.' }
  return togli_(t.ev, calcom_(t.ev), 'Annullata da Studio Galilei.') ? { ok: true } : { ok: false, perche: CAL_MUTO }
}

function leggi_() {
  return { ok: true, aggiornato: new Date().toISOString(), call: call_(), prospect: prospect_() }
}

// ---------- le call ----------

function call_() {
  const da = new Date(Date.now() - GIORNI_INDIETRO * 86400000)
  const a = new Date(Date.now() + GIORNI_AVANTI * 86400000)
  const perId = {}
  prop_('CALENDARI').split(',').map(function (c) { return c.trim() }).filter(String).forEach(function (cal) {
    let token
    do {
      const r = Calendar.Events.list(cal, { timeMin: da.toISOString(), timeMax: a.toISOString(), singleEvents: true,
        orderBy: 'startTime', maxResults: 250, pageToken: token })
      ;(r.items || []).forEach(function (ev) {
        if (ev.status === 'cancelled' || !ev.start || !ev.start.dateTime) return
        const invitati = (ev.attendees || []).map(function (x) {
          return { email: String(x.email || '').toLowerCase(), risposta: x.responseStatus || '' }
        })
        const esterni = invitati.filter(function (x) { return x.email && !INTERNI.test(x.email) })
        if (!esterni.length) return // riunioni interne: non sono call con un lead
        const id = ev.iCalUID || ev.id
        const c = perId[id] || (perId[id] = {
          id: id, inizio: ev.start.dateTime, fine: (ev.end && ev.end.dateTime) || ev.start.dateTime,
          titolo: ev.summary || '', link: ev.hangoutLink || meetDa_(ev), apri: ev.htmlLink || '',
          ospiti: esterni, calendari: [], squadra: invitati.filter(function (x) { return INTERNI.test(x.email) }).map(function (x) { return x.email }),
        })
        if (c.calendari.indexOf(cal.toLowerCase()) < 0) c.calendari.push(cal.toLowerCase())
      })
      token = r.nextPageToken
    } while (token)
  })
  return Object.keys(perId).map(function (k) { return perId[k] })
    .sort(function (x, y) { return new Date(x.inizio) - new Date(y.inizio) })
}

function meetDa_(ev) {
  const t = [ev.location || '', ev.description || ''].join(' ')
  const m = t.match(/https:\/\/(meet\.google\.com|[\w.-]*zoom\.us|cal\.com\/video)\/[^\s"<)]+/)
  return m ? m[0] : ''
}

// ---------- codici e cartelle ----------

function chiave_(email, telefono) {
  const e = String(email || '').trim().toLowerCase()
  if (e) return e
  const t = String(telefono || '').replace(/\D/g, '')
  return t ? 'tel:' + t : ''
}
/** «8/12 08:36» (senza anno: se il mese e' piu' avanti di oggi, e' dell'anno scorso) o una data vera. */
function quando_(v) {
  if (v instanceof Date) return v.getTime()
  const m = String(v || '').match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\s*(\d{1,2})?:?(\d{2})?/)
  if (!m) return 0
  const oggi = new Date()
  let anno = m[3] ? Number(m[3].length === 2 ? '20' + m[3] : m[3]) : oggi.getFullYear()
  if (!m[3] && Number(m[2]) - 1 > oggi.getMonth()) anno -= 1
  return new Date(anno, Number(m[2]) - 1, Number(m[1]), Number(m[4] || 0), Number(m[5] || 0)).getTime()
}
/** Nel modulo nome e azienda a volte sono invertiti: si tengono tutti e due, senza ripetere. */
function nomeCartella_(azienda, nome) {
  const a = String(azienda || '').trim(), n = String(nome || '').trim()
  if (!a || norm_(n).indexOf(norm_(a)) >= 0) return n || a
  if (!n || norm_(a).indexOf(norm_(n)) >= 0) return a
  return a + ' (' + n + ')'
}
const norm_ = function (t) { return String(t || '').toLowerCase().replace(/\b(srl|srls|snc|sas|spa)\b\.?/g, '').replace(/[^a-z0-9à-ÿ]+/g, ' ').trim() }

// 22/12, Dre: Okay fa i progetti e si tiene stato e appunti nella cartella del cliente. Ogni cartella nuova
// nasce con il documento «Stato e appunti» (tre righe in alto, poi appunti liberi).
function statoEAppunti_(cartella) {
  const doc = DocumentApp.create('Stato e appunti')
  doc.getBody().setText('STATO E APPUNTI\n\nStato: \nProssimo passo: \nCosa serve da Dre: \n\nAppunti\n')
  doc.saveAndClose()
  DriveApp.getFileById(doc.getId()).moveTo(cartella)
}

function prospect_() {
  const foglio = SpreadsheetApp.openById(prop_('FOGLIO_ID')).getSheetByName('Lead')
  const righe = foglio.getDataRange().getValues()
  const h = righe.shift().map(String)
  const col = function (n) { return h.indexOf(n) }
  const C = { arrivato: col('Arrivato'), nome: col('Nome'), azienda: col('Azienda'), email: col('Email'), telefono: col('Telefono'),
    dove: col('Da dove'), breve: col('Azienda in breve'), domande: col('Domande su misura') }
  const lead = righe.map(function (r, i) {
    return { riga: i, chiave: chiave_(r[C.email], r[C.telefono]), nome: String(r[C.nome] || ''), azienda: String(r[C.azienda] || ''),
      arrivato: quando_(r[C.arrivato]), dove: String(r[C.dove] || ''),
      scheda: C.breve >= 0 ? String(r[C.breve] || '') : '', domande: C.domande >= 0 ? String(r[C.domande] || '') : '' }
  }).filter(function (l) { return l.chiave && l.dove !== 'Cliente storico' })

  const madre = DriveApp.getFolderById(prop_('CARTELLA_ID'))
  const lock = LockService.getScriptLock()
  lock.waitLock(25000)
  try {
    const cartelle = []
    const it = madre.getFolders()
    while (it.hasNext()) {
      const f = it.next()
      const m = f.getName().match(/^PS(\d+)\s*(.*)$/i)
      if (m) cartelle.push({ n: Number(m[1]), resto: norm_(m[2]), desc: String(f.getDescription() || '').trim().toLowerCase(), f: f })
    }
    let ultimo = cartelle.reduce(function (x, c) { return Math.max(x, c.n) }, 0)
    const presa = {}
    const trova = function (l) {
      let c = cartelle.filter(function (c) { return c.desc === l.chiave })[0]
      if (!c) {
        // cartelle fatte a mano (come la PS01): si riconoscono dal nome, poi si segna la mail nella descrizione
        const a = norm_(l.azienda), n = norm_(l.nome)
        c = cartelle.filter(function (c) { return !c.desc && !presa[c.n] && c.resto && (c.resto === a || c.resto === n) })[0]
        if (c) { c.f.setDescription(l.chiave); c.desc = l.chiave }
      }
      return c
    }
    // i nuovi prendono il numero in ordine di arrivo
    lead.sort(function (x, y) { return (x.arrivato - y.arrivato) || (y.riga - x.riga) })
    return lead.map(function (l) {
      let c = trova(l)
      if (!c) {
        ultimo += 1
        const nome = 'PS' + (ultimo < 10 ? '0' : '') + ultimo + ' ' + nomeCartella_(l.azienda, l.nome)
        const f = madre.createFolder(nome)
        f.setDescription(l.chiave)
        statoEAppunti_(f)
        c = { n: ultimo, resto: norm_(l.azienda || l.nome), desc: l.chiave, f: f }
        cartelle.push(c)
      }
      presa[c.n] = true
      return { chiave: l.chiave, codice: 'PS' + (c.n < 10 ? '0' : '') + c.n, cartella: c.f.getUrl(), scheda: l.scheda, domande: l.domande }
    })
  } finally { lock.releaseLock() }
}
