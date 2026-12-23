// Le prenotazioni che si leggono da sole (supabase/functions/desk-calendario/regole.ts). Nomi inventati.
import { describe, expect, it } from 'vitest'
import { avvisoNovita, separa, avvisiDovuti, type LeadFoglio } from '../../supabase/functions/desk-avvisi/avvisi.ts'
import { confronta, daAggiungere, fotografa, nomeDaTitolo, type Evento, type LeadCal } from '../../supabase/functions/desk-calendario/regole.ts'

const adesso = new Date('2026-12-23T12:00:00+01:00')
const CAL = 'Prima ora di analisi between Dramane yigo and Anna Esempio'
const ev = (id: string, email: string, inizio: string, titolo = CAL): Evento => ({ id, inizio, fine: new Date(new Date(inizio).getTime() + 3_600_000).toISOString(), titolo, ospiti: [{ email }] })
const lead = (email: string, stato: string, data: string | null = null): LeadCal => ({ id: email, nome: 'Anna Esempio', azienda: 'Esempio Viaggi', email, stato, data })
const G = '2026-12-28T10:00:00+01:00', H = '2026-12-29T15:00:00+01:00'

describe('chi prenota', () => {
  it('se non e\' un lead si aggiunge, con lo stato giusto; anche se la call e\' tra un mese', () => {
    const [p] = confronta([], [ev('1', 'Anna@esempio.it', '2027-01-25T10:00:00+01:00')], [], adesso)
    expect(p).toMatchObject({ tipo: 'nuova', zitta: false, aggiungi: { email: 'anna@esempio.it', nome: 'Anna Esempio', stato: 'Call conoscitiva' } })
  })
  it('se era da chiamare passa a Call conoscitiva; gli stati piu\' avanti non si toccano', () => {
    expect(confronta([], [ev('1', 'a@b.it', G)], [lead('a@b.it', 'Da chiamare')], adesso)[0]).toMatchObject({ stato: 'Call conoscitiva' })
    expect(confronta([], [ev('1', 'a@b.it', G)], [lead('a@b.it', 'Follow-up')], adesso)[0]).toMatchObject({ stato: undefined })
  })
  it('gli altri appuntamenti e il team non c\'entrano', () => {
    expect(confronta([], [ev('9', 'f@x.it', G, 'Demo Esempio - Dramane di STUDIO GALILEI SRL')], [], adesso)).toEqual([])
    expect(confronta([], [ev('1', 'f@x.it', G, 'Pranzo con il fornitore'), ev('2', 'c@x.it', G, 'StudioGalilei - Chiamata conoscitiva  (Carlo Durigon)')], [], adesso)).toEqual([])
  })
  it('l\'invito mandato da Dre con il Desk non lo avvisa di se stesso', () => {
    expect(confronta([], [ev('1', 'a@b.it', G, 'Call conoscitiva · Studio Galilei')], [lead('a@b.it', 'Call conoscitiva')], adesso)[0]).toMatchObject({ zitta: true })
  })
  it('gia\' visto e uguale: niente, neanche al giro dopo', () => {
    const e = [ev('1', 'a@b.it', G)], l = [lead('a@b.it', 'Call conoscitiva', G)]
    expect(confronta(fotografa(e, l), e, l, adesso)).toEqual([])
  })
})
describe('chi sposta o annulla', () => {
  const l = [lead('a@b.it', 'Call conoscitiva', G)]
  const prima = fotografa([ev('1', 'a@b.it', G)], l)
  it('spostata: la data del foglio segue la call', () => {
    expect(confronta(prima, [ev('1', 'a@b.it', H)], l, adesso)).toMatchObject([{ tipo: 'spostata', da: G, data: H }])
  })
  it('Cal.com fa un invito nuovo: e\' uno spostamento, non una disdetta piu\' una prenotazione', () => {
    expect(confronta(prima, [ev('2', 'a@b.it', H)], l, adesso)).toMatchObject([{ tipo: 'spostata', da: G }])
  })
  it('spostata da Dre con il Desk: desk-call ha gia\' segnato il nuovo orario, niente notifica', () => {
    const segnata = prima.map((v) => ({ ...v, inizio: H }))
    const suo = [lead('a@b.it', 'Call conoscitiva', H)]
    expect(confronta(segnata, [ev('1', 'a@b.it', H)], suo, adesso)).toEqual([])
    expect(confronta(segnata, [ev('nuovo-id-di-cal', 'a@b.it', H)], suo, adesso)).toEqual([])
  })
  it('annullata da Dre con il Desk: tolta dalla fotografia, niente notifica', () => {
    expect(confronta([], [], l, adesso)).toEqual([])
  })
  it('fissata la nuova e tolta la vecchia (23/12): e\' uno spostamento, non una disdetta', () => {
    const due = [ev('1', 'a@b.it', G), ev('2', 'a@b.it', H, 'Call conoscitiva · Studio Galilei')]
    expect(confronta(fotografa(due, l), [due[1]], l, adesso)).toMatchObject([{ tipo: 'spostata', da: G, data: H }])
  })
  it('un promemoria di Dre non si tocca', () => {
    const suo = [lead('a@b.it', 'Call conoscitiva', '2026-12-24T09:00:00+01:00')]
    expect(confronta(prima, [ev('1', 'a@b.it', H)], suo, adesso)[0]).toMatchObject({ data: undefined })
    expect(confronta(prima, [], suo, adesso)[0]).toMatchObject({ tipo: 'annullata', data: undefined })
  })
  it('annullata: torna in cima a oggi', () => {
    expect(confronta(prima, [], l, adesso)).toMatchObject([{ tipo: 'annullata', data: adesso.toISOString() }])
  })
  it('una call gia\' fatta che esce dalla lista non e\' una disdetta', () => {
    expect(confronta(prima, [], l, new Date('2026-12-28T10:05:00+01:00'))).toEqual([])
  })
})
describe('le notifiche dicono le stesse cose del Desk', () => {
  const l: LeadFoglio = { id: 'a@b.it', nome: 'Anna Esempio', azienda: 'Esempio Viaggi', email: 'a@b.it', stato: 'Call conoscitiva', data: G, chi: '' }
  it('azienda in grande, persona sotto', () => {
    const n = { chiave: '1', tipo: 'prenotata', lead: 'a@b.it', nome: '', testo: 'lunedì 28/12 alle 10:00.' }
    expect(avvisoNovita(n, [l])).toMatchObject({ titolo: '🟢 Call prenotata: Esempio Viaggi', testo: 'Anna Esempio. Lunedì 28/12 alle 10:00.', chi: 'Dre' })
    expect(avvisoNovita(n, [{ ...l, azienda: 'Anna' }]).titolo).toBe('🟢 Call prenotata: Anna Esempio')
  })
  it('annullata: niente piu\' «manda il link» per una call che non c\'e\'', () => {
    const dopo = separa([{ ...l, data: adesso.toISOString() }], [], adesso)
    expect(avvisiDovuti(dopo, new Date('2026-12-28T09:01:00+01:00'))).toEqual([])
  })
})
describe('il nome dal titolo', () => {
  it('Cal.com, pagina di Google, invito a mano, se no la mail', () => {
    expect(nomeDaTitolo('StudioGalilei - Chiamata conoscitiva  (Bruno Esempio)', 'x@y.it')).toBe('Bruno Esempio')
    expect(nomeDaTitolo('Studio Galilei - Luca Esempio - prima ora di allineamento', 'x@y.it')).toBe('Luca Esempio')
    expect(nomeDaTitolo("Salvo Esempio' e Studio Galilei, call conoscitiva", 'x@y.it')).toBe("Salvo Esempio'")
    expect(nomeDaTitolo('Call', 'mario.esempio85@gmail.com')).toBe('mario esempio')
    expect(daAggiungere(ev('1', 'x@y.it', G, 'Chiamata tecnica StudioGalilei - Esempio'), new Set())).toBeNull()
  })
})
