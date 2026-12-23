// LA CHAT DEL DESK (10/12/2026). Dre: «aggiungimi una parte del menu chiamata Chat, linkata a WhatsApp, con i reminder
// per me di inviare quelle robe, tutto ready». I messaggi nascono dai lead del foglio, gia' scritti (sempre con il lei):
// - 24 ore prima della call di analisi: il video dell'ora di analisi, Meet con il link e la conferma;
// - 24 ore prima della call offerta: Meet con il link e il caso di Cristiano;
// - un'ora prima di ogni call: due righe con il link (10/12, Dre: «mandiamo 24 ore prima e un'ora prima»);
// - a chi non risponde: un messaggio per sapere quando richiamarlo;
// - 10/12, al lead nuovo: chi siamo, l'ora di analisi gratuita (la CTA delle ads), un orario e il link del calendario.
// Un tocco apre WhatsApp con il testo pronto. Quali sono partiti lo ricorda la tabella desk_chat (schema_v133).
// Le stesse regole di orario stanno in supabase/functions/desk-avvisi/avvisi.ts (le notifiche): vanno cambiate insieme.
import { aziendaVera } from './nomi'
import type { Lead } from './datiLead'

export const VIDEO_ANALISI = 'https://youtu.be/1h7-mwse7Gs'
export const VIDEO_CRISTIANO = 'https://youtu.be/tduTLjykB3Y'
// 22/12, Dre: le call le fa lui; torna il suo Cal.com (come sulla landing Touris).
export const LINK_CAL = 'https://cal.com/studiogalilei/chiamata-conoscitiva'
// come si presenta Dre (10/12): «Studio Galilei Touris, gestionali su misura per tour operator».
// 21/12: nel foglio entrano anche i lead delle landing per settore del sito nuovo (impianti, cantine...): la colonna
// «Cosa fa perdere tempo» comincia col settore. A loro Dre si presenta come Studio Galilei.
const SETTORI = ['Noleggio container', 'Carpenteria metallica', 'Serramenti e infissi', 'Arredo su misura', 'Impresa edile',
  'Impianti', 'Fotovoltaico', 'Assistenza tecnica', 'Trasporti e logistica', 'Meccanica contoterzi', 'Cantine']
/** Il settore della landing da cui e' arrivato; vuoto per i tour operator (Touris) e per i lead messi a mano. */
export function settoreDi(l: Lead): string {
  return SETTORI.find((s) => (l.problema || '').startsWith(s + '.') || l.problema === s) ?? ''
}
const chiSono = (l: Lead) => settoreDi(l)
  ? 'sono Dramane di Studio Galilei, gestionali su misura per le aziende'
  : 'sono Dramane di Studio Galilei Touris, gestionali su misura per tour operator'

export type Tipo = 'nuovo' | 'video' | 'promemoria' | 'unora' | 'nonrisponde'

export interface Messaggio {
  chiave: string
  tipo: Tipo
  lead: Lead
  /** da quando va mandato */
  da: Date
  /** la call a cui si riferisce (per chi non risponde: nessuna) */
  call: Date | null
  cosa: string
  testo: string
}

// 10/12, Dre: «mandiamo 24 ore prima e un'ora prima». Il primo (video o caso di Cristiano) 24 ore prima della call,
// il secondo, corto, con il link un'ora prima. Se la call e' fissata a meno di un'ora, resta solo quello dell'ora prima.
const ORA = 3_600_000
/** Quando mandare il primo messaggio prima di una call: 24 ore prima. */
export function quandoPromemoria(call: Date): Date {
  return new Date(call.getTime() - 24 * ORA)
}
/** Quando mandare il messaggio dell'ultima ora. */
export function quandoUnOra(call: Date): Date {
  return new Date(call.getTime() - ORA)
}

// 10/12, Dre: «nei messaggi non ci sono i nomi, usiamoli». Nel modulo il nome e' scritto in tanti modi:
// «Marco rossi» (azienda «Marco»), «Bus Service di Paolo Bianchi», «GIULIA NERI», «Sunexperiencetour»
// con la mail anna.verdi@gmail.com. Si prende il nome di battesimo ovunque si trovi; se non c'e', niente nome.
const POSTA_PERSONALE = /@(gmail|googlemail|hotmail|outlook|live|libero|yahoo|icloud|me|virgilio|alice|tin|tiscali|fastwebnet|email|msn|aol|proton|protonmail)\./
const NON_NOMI = new Set(['info', 'booking', 'prenotazioni', 'admin', 'contatti', 'ufficio', 'sales', 'noreply', 'hello', 'ciao', 'tour', 'tours', 'travel', 'viaggi', 'agenzia', 'staff', 'direzione', 'amministrazione', 'segreteria'])
const maiuscola = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
const pulisci = (t: string) => (t || '').toLowerCase().replace(/\b(srl|srls|snc|sas|spa)\b\.?/g, '').replace(/\s+/g, ' ').trim()

export function nomeDiBattesimo(l: { nome: string; azienda: string; email?: string }): string {
  const nome = (l.nome || '').trim()
  // «Bus Service di Paolo Bianchi»
  const di = nome.match(/\bdi\s+([A-Za-zÀ-ÿ']{2,})\s+[A-Za-zÀ-ÿ']{2,}/i)
  if (di) return maiuscola(di[1])
  const p = nome.split(/\s+/).filter(Boolean)
  const n = pulisci(nome)
  const a = pulisci(l.azienda)
  // due parole o piu', e non e' il nome dell'azienda (ne' uguale, ne' l'azienda di piu' parole che apre il nome)
  const eAzienda = n === a || (a.split(' ').length >= 2 && n.startsWith(a)) || NON_NOMI.has(p[0]?.toLowerCase() ?? '')
  if (p.length >= 2 && !eAzienda) return maiuscola(p[0])
  // dalla mail personale nome.cognome
  const m = (l.email || '').toLowerCase().match(/^([a-zà-ÿ]{2,})[._]([a-zà-ÿ]{2,})\d*@/)
  if (m && POSTA_PERSONALE.test((l.email || '').toLowerCase()) && !NON_NOMI.has(m[1])) return maiuscola(m[1])
  return ''
}

const aziendaBreve = (a: string) => (a || '').trim().replace(/\s+di\s+.*$/i, '').trim()
const hhmm = (d: Date) => d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
const saluto = (ora: Date, nome: string) => `${ora.getHours() >= 16 ? 'Buonasera' : 'Buongiorno'}${nome ? ` ${nome}` : ''}`

/** «oggi», «domani», o «lunedì 14/12», visto da chi scrive adesso. */
export function giorno(call: Date, ora: Date): string {
  const g = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diff = Math.round((g(call) - g(ora)) / 86_400_000)
  if (diff === 0) return 'oggi'
  if (diff === 1) return 'domani'
  return `${call.toLocaleDateString('it-IT', { weekday: 'long' })} ${call.getDate()}/${String(call.getMonth() + 1).padStart(2, '0')}`
}

// 10/12, Dre: il promemoria parte il giorno prima e dice che si fa su Google Meet (con il link), di collegarsi
// da un posto tranquillo, e che per un imprevisto basta scrivere e la spostiamo.
function meet(l: Lead): string {
  const dove = l.link ? `La call si svolge su Google Meet, a questo link: ${l.link}` : "La call si svolge su Google Meet, il link è nell'invito che le ho mandato per mail."
  return `${dove}\nLe consiglio di collegarsi da un posto tranquillo, così possiamo parlare con calma.`
}
const IMPREVISTO = 'Se nel frattempo ha un imprevisto, mi scriva pure qui e la spostiamo senza problemi.'
export function testoVideo(l: Lead, call: Date, ora: Date): string {
  return `${saluto(ora, nomeDiBattesimo(l))}, le ricordo che ci vediamo ${giorno(call, ora)} alle ${hhmm(call)} per l'ora di analisi. ` +
    `Le lascio un video di tre minuti che spiega come si svolge, così arriviamo già allineati: ${VIDEO_ANALISI}\n\n${meet(l)}\n\n${IMPREVISTO} Mi conferma che ci siamo?`
}
export function testoPromemoria(l: Lead, call: Date, ora: Date): string {
  const g = giorno(call, ora)
  const per = aziendaBreve(aziendaVera(l)) || 'voi'
  const fine = g === 'oggi' ? 'A più tardi.' : g === 'domani' ? 'A domani.' : 'A presto.'
  return `${saluto(ora, nomeDiBattesimo(l))}, le ricordo che ${g} alle ${hhmm(call)} le presento le due proposte per ${per}.\n\n${meet(l)}\n\n` +
    `Intanto le lascio la storia di Cristiano, ${settoreDi(l) ? 'un imprenditore' : 'un tour operator come voi'} che ha fatto questo percorso con noi: ${VIDEO_CRISTIANO}\n\n${IMPREVISTO} ${fine}`
}
export function testoUnOra(l: Lead, _call: Date, ora: Date): string {
  const cosa = l.stato === 'Call offerta' ? `le presento le due proposte per ${aziendaBreve(aziendaVera(l)) || 'voi'}` : "ci vediamo per l'ora di analisi"
  const link = l.link ? `Il link per collegarsi è questo: ${l.link}` : "Il link per collegarsi è nell'invito che le ho mandato per mail."
  return `${saluto(ora, nomeDiBattesimo(l))}, tra un'ora ${cosa}. ${link}\n\nA tra poco.`
}

export function testoNonRisponde(l: Lead, ora: Date): string {
  return `${saluto(ora, nomeDiBattesimo(l))}, ${chiSono(l)}. L'ho cercata per l'ora di analisi gratuita che ha richiesto sul nostro sito. ` +
    'Quando le è comodo che la richiami?'
}

/** L'orario da proporre al lead nuovo: il giorno lavorativo dopo, alle 10 se si scrive di mattina, alle 15 se di pomeriggio. */
export function propostaCall(ora: Date): Date {
  const d = new Date(ora)
  d.setDate(d.getDate() + 1)
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1)
  d.setHours(ora.getHours() < 13 ? 10 : 15, 0, 0, 0)
  return d
}

export function testoNuovo(l: Lead, ora: Date): string {
  const p = propostaCall(ora)
  return `${saluto(ora, nomeDiBattesimo(l))}, ${chiSono(l)}. Ho visto che ha compilato il modulo sul nostro sito e le scrivo per l'ora di analisi gratuita. ` +
    `Le andrebbe bene ${giorno(p, ora)} alle ${hhmm(p)}?\n\n` +
    `Se preferisce un altro momento, qui trova gli orari liberi e può scegliere lei: ${LINK_CAL}`
}

/** Ha compilato il modulo: i lead messi a mano dal Desk (LinkedIn, WhatsApp, telefono...) no, e il messaggio non fa per loro. */
export const dalModulo = (l: Lead) => !MESSI_A_MANO.has(l.da_dove)
const MESSI_A_MANO = new Set(['LinkedIn', 'WhatsApp', 'Telefono', 'Passaparola', 'Altro'])

/** Un lead appena entrato dal modulo: la Data e' ancora quella dell'arrivo (nessuno l'ha toccato). */
export const nuovo = (l: Lead) => l.stato === 'Da chiamare' && dalModulo(l) && !!l.arrivato && !!l.data &&
  Math.abs(new Date(l.data).getTime() - new Date(l.arrivato).getTime()) < 60_000

/** Tutti i messaggi dei lead: quelli gia' da mandare e quelli che arrivano piu' avanti, in ordine di tempo. */
export function messaggi(lista: Lead[], ora = new Date()): { adesso: Messaggio[]; dopo: Messaggio[] } {
  const tutti: Messaggio[] = []
  for (const l of lista) {
    const call = l.data ? new Date(l.data) : null
    if (call && isNaN(call.getTime())) continue
    if ((l.stato === 'Call conoscitiva' || l.stato === 'Call offerta') && call && call > ora) {
      const video = l.stato === 'Call conoscitiva'
      // il primo messaggio vale fino all'ora prima: dopo c'e' quello dell'ultima ora
      if (ora < quandoUnOra(call)) {
        tutti.push(video
          ? { chiave: `${l.id}|video|${call.toISOString()}`, tipo: 'video', lead: l, da: quandoPromemoria(call), call,
              cosa: "Video dell'ora di analisi", testo: testoVideo(l, call, ora) }
          : { chiave: `${l.id}|promemoria|${call.toISOString()}`, tipo: 'promemoria', lead: l, da: quandoPromemoria(call), call,
              cosa: 'Promemoria della call offerta', testo: testoPromemoria(l, call, ora) })
      }
      tutti.push({ chiave: `${l.id}|unora|${call.toISOString()}`, tipo: 'unora', lead: l, da: quandoUnOra(call), call,
        cosa: "Un'ora prima della call", testo: testoUnOra(l, call, ora) })
    } else if (nuovo(l)) {
      tutti.push({ chiave: `${l.id}|nuovo`, tipo: 'nuovo', lead: l, da: new Date(l.arrivato), call: null,
        cosa: 'Lead nuovo', testo: testoNuovo(l, ora) })
    } else if (l.stato === 'Non risponde') {
      tutti.push({ chiave: `${l.id}|nonrisponde`, tipo: 'nonrisponde', lead: l, da: new Date(0), call: null,
        cosa: 'Non ha risposto alla chiamata', testo: testoNonRisponde(l, ora) })
    }
  }
  tutti.sort((a, b) => a.da.getTime() - b.da.getTime() || (a.call?.getTime() ?? 0) - (b.call?.getTime() ?? 0))
  return { adesso: tutti.filter((m) => m.da <= ora), dopo: tutti.filter((m) => m.da > ora) }
}

/** Il numero per wa.me: solo cifre, con il prefisso; un cellulare italiano senza prefisso prende il 39. */
export function numeroWhatsapp(t: string): string {
  let n = (t || '').replace(/\D/g, '')
  if (n.startsWith('00')) n = n.slice(2)
  if (n.length === 10 && n.startsWith('3')) n = `39${n}`
  return n
}

export const apriWhatsapp = (telefono: string, testo: string) => `https://wa.me/${numeroWhatsapp(telefono)}?text=${encodeURIComponent(testo)}`
