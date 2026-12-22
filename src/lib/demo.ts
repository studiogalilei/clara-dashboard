// IL DESK IN DEMO (27/11/2026): ?demo nell'indirizzo, dati finti in memoria, niente login. Serve a vedere la forma
// e ai collaudi a schermo. Testi inventati e dichiarati come esempio.
type Riga = Record<string, unknown>

const giornoLocale = (giorni: number) => { const d = new Date(); d.setDate(d.getDate() + giorni); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const alle = (giorni: number, h: number, m = 30) => { const d = new Date(); d.setDate(d.getDate() + giorni); d.setHours(h, m, 0, 0); return d.toISOString() }
const post = (id: string, giorni: number, origine: string, testo: string, stato = 'programmato'): Riga => ({
  id, origine, stato, dettato: '', foto: null, richiesta: null, scelta: 0, testo: null, errore: null,
  creato_il: alle(-1, 9), aggiornato_il: alle(-1, 9), uscita_il: alle(giorni, 8), pubblicato_il: null,
  versioni: testo ? [{ framework: 'Esempio', caso: 'demo', testo }] : [],
})

const TABELLE: Record<string, Riga[]> = {
  linkedin_post: [
    post('d0', 0, 'auto', 'Immaginate un\'azienda di noleggio con dodici mezzi e un solo foglio Excel.\n\nOgni mattina qualcuno apre il foglio e chiama gli autisti uno per uno.\n\nEsempio della demo.\n\nDa voi chi tiene il calendario dei mezzi?', 'pubblicato'),
    post('d2', 2, 'auto', 'Un\'ora al giorno a ricopiare ordini fa 220 ore l\'anno, se i giorni di lavoro sono 220.\n\nEsempio della demo.'),
    post('d4', 4, 'auto', '', 'da_scrivere'),
    { ...post('d1', 1, 'jay', 'Ieri un titolare mi ha detto: «il mio gestionale lo apro solo per stampare le bolle».\n\nEsempio della demo: un post preparato da Jay.'), perche: 'Dolore vero da una call di martedì, pilastro gestionale. (esempio della demo)' },
    post('d3', 3, 'auto', 'Tre settimane fa un titolare mi ha detto che il suo preventivo passa da quattro mani.\n\nEsempio della demo: una storia scritta dal sistema, da rivedere.', 'bozza'),
  ],
  linkedin_lead: [
    { id: 'l1', profilo: 'https://www.linkedin.com/in/esempio-1', nome: 'Marco', cognome: 'Esempio', titolo: 'Titolare', azienda: 'Viaggi Esempio Tour Operator', stato: 'risposto', accettato_il: alle(-4, 10), risposto_il: alle(-1, 15), ultima_risposta: 'Buongiorno, tutto bene grazie. Di cosa si tratta? (esempio della demo)', documento: 'documenti/demo-1.pdf', documento_nome: 'Gestionale Operativo AI - Viaggi Esempio.pdf', doc_stato: 'pronto', doc_errore: null, documento_aperto_il: null, aperture: 0, taglia: 'strutturale', taglia_perche: 'Esempio della demo: tre sedi, portali da collegare, app per i clienti.' },
    { id: 'l2', profilo: 'https://www.linkedin.com/in/esempio-2', nome: 'Giulia', cognome: 'Esempio', titolo: 'CEO', azienda: 'Esempio Travel', stato: 'accettato', accettato_il: alle(-6, 9), risposto_il: null, ultima_risposta: null, documento: 'documenti/demo-2.pdf', documento_nome: 'Gestionale Operativo AI - Esempio Travel.pdf', doc_stato: 'pronto', doc_errore: null, documento_aperto_il: alle(-1, 18), aperture: 2, taglia: 'medio', taglia_perche: 'Esempio della demo: una sede, gestionale con app.' },
    { id: 'l3', profilo: 'https://www.linkedin.com/in/esempio-3', nome: 'Luca', cognome: 'Esempio', titolo: 'Fondatore', azienda: 'Esempio Tour', stato: 'accettato', accettato_il: alle(-2, 11), risposto_il: null, ultima_risposta: null, documento: null, documento_nome: null, doc_stato: 'in_corso', doc_errore: null, documento_aperto_il: null, aperture: 0 },
    { id: 'l4', profilo: 'https://www.linkedin.com/in/esempio-4', nome: 'Sara', cognome: 'Esempio', titolo: 'Amministratrice', azienda: 'Esempio Viaggi Srl', stato: 'in_campagna', accettato_il: null, risposto_il: null, ultima_risposta: null, documento: null, documento_nome: null, doc_stato: null, doc_errore: null, documento_aperto_il: null, aperture: 0 },
  ],
  jay_stato: [{ id: 1, in_pausa: false, pausa_il: null, ultimo_contatto: alle(0, 7, 12), chiave_creata_il: alle(-2, 18) }],
  jay_conversazioni: [
    { id: 'j1', persona: 'Marco Esempio', azienda: 'Noleggi Esempio Srl', link: 'https://www.linkedin.com/in/esempio-1', fase: 'call', ultimo_messaggio: 'Va bene giovedì alle 11? (esempio della demo)', prossimo_passo: 'Call giovedì 11:00, in calendario', aggiornato_il: alle(0, 6, 40) },
    { id: 'j2', persona: 'Giulia Esempio', azienda: 'Trasporti Esempio', link: null, fase: 'obiezione', ultimo_messaggio: 'Abbiamo già un gestionale, ma non parla con niente. (esempio della demo)', prossimo_passo: 'Mandare il caso del prima e dopo', aggiornato_il: alle(-1, 17, 5) },
    { id: 'j3', persona: 'Luca Esempio', azienda: 'Consegne Esempio', link: null, fase: 'dm', ultimo_messaggio: '', prossimo_passo: 'Aspettare la risposta fino a lunedì', aggiornato_il: alle(-2, 10, 0) },
  ],
  jay_diario: [
    { id: 'v1', creato_il: alle(0, 7, 10), tipo: 'fatto', testo: 'Programmato il post di mercoledì sulla lavagna del prima e dopo. (esempio della demo)', link: null },
    { id: 'v2', creato_il: alle(-1, 19, 0), tipo: 'imparato', testo: 'I post con una frase vera da una call portano più risposte dei numeri. (esempio della demo)', link: null },
    { id: 'v3', creato_il: alle(-1, 19, 1), tipo: 'taglio', testo: 'Tolgo le checklist: zero conversazioni in due settimane. (esempio della demo)', link: null },
  ],
  linkedin_profilo: [{ utente: 'demo', nome: 'Dre', ruolo: 'Fondatore di Studio Galilei', temi: 'gestionali su misura' }],
  linkedin_persone: [
    { id: 'p1', giorno: giornoLocale(0), stato: 'da_fare', azienda: 'Noleggi Esempio Srl', settore: 'Noleggio attrezzature', citta: 'Treviso', persona: null, ruolo: 'Titolare', profilo: 'https://www.linkedin.com/in/esempio', cerca: null, perche: 'Esempio della demo: cerca un addetto all\'inserimento ordini.', fonte: null, segnale: 'annuncio', creato_il: alle(0, 7) },
    { id: 'p2', giorno: giornoLocale(-1), stato: 'da_fare', azienda: 'Consegne Esempio Spa', settore: 'Logistica', citta: 'Padova', persona: null, ruolo: 'Responsabile operativo', profilo: null, cerca: 'https://www.linkedin.com/search/results/people/?keywords=Consegne%20Esempio', perche: 'Esempio della demo: ha commentato un tuo post.', fonte: null, segnale: 'caldo', creato_il: alle(-1, 7) },
    { id: 'p3', giorno: giornoLocale(-3), stato: 'fatto', fatto_il: alle(-3, 10), azienda: 'Trasporti Esempio Srl', settore: 'Autotrasporti', citta: 'Verona', persona: null, ruolo: 'Titolare', profilo: null, cerca: null, perche: 'Esempio della demo.', fonte: null, segnale: 'annuncio', creato_il: alle(-3, 7), nota_stato: 'pronta', nota_file: 'demo/note/p3.pdf' },
    { id: 'p4', giorno: giornoLocale(-2), stato: 'fatto', fatto_il: alle(-2, 11), azienda: 'Impianti Esempio Spa', settore: 'Impianti', citta: 'Vicenza', persona: null, ruolo: 'Titolare', profilo: null, cerca: null, perche: 'Esempio della demo.', fonte: null, segnale: 'annuncio', creato_il: alle(-2, 7), nota_stato: null, nota_file: null },
  ],
}

function campo(r: Riga, c: string) { return r[c] }

class Query {
  private filtri: Array<(r: Riga) => boolean> = []
  private ordine: { c: string; su: boolean } | null = null
  private max: number | null = null
  private patch: Riga | null = null
  private nuovo: Riga | null = null
  private uno = false
  private tabella: string
  constructor(tabella: string) { this.tabella = tabella }
  select() { return this }
  eq(c: string, v: unknown) { this.filtri.push((r) => campo(r, c) === v); return this }
  neq(c: string, v: unknown) { this.filtri.push((r) => campo(r, c) !== v); return this }
  in(c: string, v: unknown[]) { this.filtri.push((r) => v.includes(campo(r, c))); return this }
  gte(c: string, v: unknown) { this.filtri.push((r) => r[c] != null && String(r[c]) >= String(v)); return this }
  lte(c: string, v: unknown) { this.filtri.push((r) => r[c] != null && String(r[c]) <= String(v)); return this }
  order(c: string, o?: { ascending?: boolean }) { this.ordine = { c, su: o?.ascending !== false }; return this }
  limit(n: number) { this.max = n; return this }
  maybeSingle() { this.uno = true; return this }
  single() { this.uno = true; return this }
  insert(r: Riga) { this.nuovo = r; return this }
  update(r: Riga) { this.patch = r; return this }
  upsert(r: Riga) { this.nuovo = r; return this }
  then(risolvi: (r: { data: unknown; error: null }) => unknown) {
    TABELLE[this.tabella] ??= []
    let righe: Riga[]
    if (this.nuovo) {
      const r = { id: `demo-${Math.random().toString(36).slice(2, 8)}`, creato_il: new Date().toISOString(), versioni: [], ...this.nuovo }
      TABELLE[this.tabella].push(r); righe = [r]
    } else righe = TABELLE[this.tabella].filter((r) => this.filtri.every((f) => f(r)))
    if (this.patch) righe.forEach((r) => Object.assign(r, this.patch))
    if (this.ordine) { const { c, su } = this.ordine; righe = [...righe].sort((a, b) => (String(a[c]) < String(b[c]) ? -1 : 1) * (su ? 1 : -1)) }
    if (this.max != null) righe = righe.slice(0, this.max)
    return Promise.resolve(risolvi({ data: this.uno ? righe[0] ?? null : righe, error: null }))
  }
}

const urlFinti = new Map<string, string>()

// ?demo=persona: il Desk come lo vede chi riceve i clienti (solo Progetti). Senza, e' quello di Dre.
const UTENTE_DEMO = /[?&]demo=persona\b/.test(typeof location !== 'undefined' ? location.search : '')
  ? { id: 'demo-persona', email: 'collaboratore@esempio.it', user_metadata: { full_name: 'Collaboratore' } }
  : { id: 'demo', email: 'demo@studiogalilei.com', user_metadata: { full_name: 'Dre' } }

export const demoClient = {
  from(tabella: string) { return new Query(tabella) },
  rpc(nome: string, args?: Riga) {
    if (nome === 'linkedin_programma') {
      const q = String(args?.quando ?? '')
      for (const x of TABELLE.linkedin_post) if (x.origine === 'auto' && String(x.uscita_il).slice(0, 10) === q.slice(0, 10)) x.stato = 'scartato'
      const r = TABELLE.linkedin_post.find((x) => x.id === args?.post)
      if (r) { r.uscita_il = q; r.stato = 'programmato'; r.testo = r.testo ?? r.dettato }
      return Promise.resolve({ data: { ok: true, uscita_il: q }, error: null })
    }
    if (nome === 'jay_pausa') { TABELLE.jay_stato[0].in_pausa = Boolean(args?.attiva); TABELLE.jay_stato[0].pausa_il = args?.attiva ? new Date().toISOString() : null; return Promise.resolve({ data: null, error: null }) }
    if (nome === 'jay_nuova_chiave') { TABELLE.jay_stato[0].chiave_creata_il = new Date().toISOString(); return Promise.resolve({ data: 'jay_chiave_finta_della_demo', error: null }) }
    if (nome === 'jay_revoca') { TABELLE.jay_stato[0].chiave_creata_il = null; return Promise.resolve({ data: null, error: null }) }
    return Promise.resolve({ data: null, error: null })
  },
  functions: { async invoke() { return { data: { ok: true, demo: true }, error: null } } },
  channel() { const c = { on: () => c, subscribe: () => c }; return c },
  async removeChannel() { return 'ok' },
  storage: {
    from() {
      return {
        async upload(path: string, file: File) { try { urlFinti.set(path, URL.createObjectURL(file)) } catch { /* niente */ } return { data: { path }, error: null } },
        async createSignedUrl(path: string) { return { data: { signedUrl: urlFinti.get(path) ?? '#' }, error: null } },
      }
    },
  },
  auth: {
    getSession: async () => ({ data: { session: { user: UTENTE_DEMO } } }),
    getUser: async () => ({ data: { user: UTENTE_DEMO }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    signOut: async () => ({}),
    signInWithPassword: async () => ({ error: null }),
    signInWithOAuth: async () => ({ error: null }),
    resetPasswordForEmail: async () => ({ data: {}, error: null }),
    updateUser: async () => ({ data: { user: null }, error: null }),
  },
}
