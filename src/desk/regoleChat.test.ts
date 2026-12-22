import { describe, expect, it } from 'vitest'
import { messaggi, nomeDiBattesimo, settoreDi, numeroWhatsapp, propostaCall, quandoPromemoria, testoNuovo, testoPromemoria, testoUnOra, testoVideo } from './regoleChat'
import type { Lead } from './datiLead'

const lead = (x: Partial<Lead>): Lead => ({
  id: 'x@y.it', arrivato: '', nome: 'Luca Esempio', azienda: 'Esempiobus', sito: '', email: 'x@y.it', telefono: '333 123 4567',
  stato: 'Call conoscitiva', data: '2026-12-14T10:00:00+01:00', chi: '', note: '', perso: '', da_dove: '', calendario: false,
  partenze: '', problema: '', link: 'https://meet.google.com/abc-defg-hij', ...x,
})

describe('la Chat', () => {
  it('il video arriva 24 ore prima, il link un\'ora prima', () => {
    const l = lead({})
    // call lunedi' 14/12 alle 10
    expect(messaggi([l], new Date('2026-12-13T09:59:00+01:00')).adesso).toHaveLength(0)
    const { adesso, dopo } = messaggi([l], new Date('2026-12-13T10:00:00+01:00'))
    expect(adesso.map((m) => m.chiave)).toEqual([`x@y.it|video|${new Date(l.data).toISOString()}`])
    expect(dopo.map((m) => m.tipo)).toEqual(['unora'])
    expect(adesso[0].testo).toBe("Buongiorno Luca, le ricordo che ci vediamo domani alle 10:00 per l'ora di analisi. Le lascio un video di tre minuti che spiega come si svolge, così arriviamo già allineati: https://youtu.be/1h7-mwse7Gs\n\nLa call si svolge su Google Meet, a questo link: https://meet.google.com/abc-defg-hij\nLe consiglio di collegarsi da un posto tranquillo, così possiamo parlare con calma.\n\nSe nel frattempo ha un imprevisto, mi scriva pure qui e la spostiamo senza problemi. Mi conferma che ci siamo?")
    // un'ora prima resta solo il link
    const ultima = messaggi([l], new Date('2026-12-14T09:00:00+01:00')).adesso
    expect(ultima.map((m) => m.tipo)).toEqual(['unora'])
    expect(ultima[0].testo).toBe("Buongiorno Luca, tra un'ora ci vediamo per l'ora di analisi. Il link per collegarsi è questo: https://meet.google.com/abc-defg-hij\n\nA tra poco.")
    // la call e' passata: niente piu' messaggi
    expect(messaggi([l], new Date('2026-12-14T10:01:00+01:00')).adesso).toHaveLength(0)
  })

  it('senza link rimanda all\'invito, senza nome non inventa', () => {
    const t = testoVideo(lead({ link: '', nome: 'Esempiotour', azienda: 'Esempiotour', email: 'info@esempiotour.it' }), new Date('2026-12-11T15:00:00+01:00'), new Date('2026-12-10T17:00:00+01:00'))
    expect(t.startsWith('Buonasera, le ricordo che ci vediamo domani alle 15:00')).toBe(true)
    expect(t).toContain("La call si svolge su Google Meet, il link è nell'invito che le ho mandato per mail.")
  })

  it('il promemoria della call offerta: 24 ore prima', () => {
    expect(quandoPromemoria(new Date('2026-12-15T10:00:00+01:00')).getTime()).toBe(new Date('2026-12-14T10:00:00+01:00').getTime())
    expect(quandoPromemoria(new Date('2026-12-15T15:00:00+01:00')).getTime()).toBe(new Date('2026-12-14T15:00:00+01:00').getTime())
    expect(testoUnOra(lead({ stato: 'Call offerta', azienda: 'Esempio Bus', link: '' }), new Date('2026-12-15T15:00:00+01:00'), new Date('2026-12-15T14:00:00+01:00'))).toBe("Buongiorno Luca, tra un'ora le presento le due proposte per Esempio Bus. Il link per collegarsi è nell'invito che le ho mandato per mail.\n\nA tra poco.")
    const t = testoPromemoria(lead({ stato: 'Call offerta', azienda: 'Bus Service Di Paolo Bianchi', nome: 'Bus Service di Paolo Bianchi' }),
      new Date('2026-12-15T10:00:00+01:00'), new Date('2026-12-14T18:00:00+01:00'))
    expect(t).toBe('Buonasera Paolo, le ricordo che domani alle 10:00 le presento le due proposte per Bus Service.\n\nLa call si svolge su Google Meet, a questo link: https://meet.google.com/abc-defg-hij\nLe consiglio di collegarsi da un posto tranquillo, così possiamo parlare con calma.\n\nIntanto le lascio la storia di Cristiano, un tour operator come voi che ha fatto questo percorso con noi: https://youtu.be/tduTLjykB3Y\n\nSe nel frattempo ha un imprevisto, mi scriva pure qui e la spostiamo senza problemi. A domani.')
  })

  it('chi non risponde ha il suo messaggio subito', () => {
    const { adesso } = messaggi([lead({ stato: 'Non risponde', data: '2026-12-20T10:00:00+01:00' })], new Date('2026-12-14T11:00:00+01:00'))
    expect(adesso.map((m) => m.chiave)).toEqual(['x@y.it|nonrisponde'])
    expect(adesso[0].testo).toBe("Buongiorno Luca, sono Dramane di Studio Galilei Touris, gestionali su misura per tour operator. L'ho cercata per l'ora di analisi gratuita che ha richiesto sul nostro sito. Quando le è comodo che la richiami?")
  })

  it('in arrivo: quelli che non sono ancora da mandare', () => {
    const { adesso, dopo } = messaggi([lead({}), lead({ id: 'b', stato: 'Da chiamare' })], new Date('2026-12-10T12:00:00+01:00'))
    expect(adesso).toHaveLength(0)
    expect(dopo.map((m) => m.tipo)).toEqual(['video', 'unora'])
  })

  it('il numero per WhatsApp', () => {
    expect(numeroWhatsapp('333 123 4567')).toBe('393331234567')
    expect(numeroWhatsapp('+39 371 116 9430')).toBe('393711169430')
    expect(numeroWhatsapp('0039 333 1234567')).toBe('393331234567')
    expect(numeroWhatsapp("'+41 79 123 45 67")).toBe('41791234567')
  })

  it('il nome di battesimo, comunque sia scritto nel modulo', () => {
    expect(nomeDiBattesimo({ nome: 'Marco rossi', azienda: 'Marco' })).toBe('Marco')
    expect(nomeDiBattesimo({ nome: 'Bus Service di Paolo Bianchi', azienda: 'Bus Service Di Paolo Bianchi' })).toBe('Paolo')
    expect(nomeDiBattesimo({ nome: 'GIULIA NERI', azienda: 'ESEMPIOBUS' })).toBe('Giulia')
    expect(nomeDiBattesimo({ nome: 'Sunexperiencetour', azienda: 'Sun', email: 'anna.verdi@gmail.com' })).toBe('Anna')
    expect(nomeDiBattesimo({ nome: 'Sunexperiencetour', azienda: 'Sun', email: 'anna.verdi@sun.it' })).toBe('')
    expect(nomeDiBattesimo({ nome: 'Esempio Viaggi', azienda: 'Esempio Viaggi srl' })).toBe('')
    expect(nomeDiBattesimo({ nome: 'Info Tour', azienda: '' })).toBe('')
  })

  it('il lead nuovo: il primo messaggio con l\'orario e il calendario', () => {
    const l = lead({ stato: 'Da chiamare', arrivato: '2026-12-10T09:00:00+01:00', data: '2026-12-10T09:00:00+01:00' })
    const { adesso } = messaggi([l], new Date('2026-12-10T09:05:00+01:00'))
    expect(adesso.map((m) => [m.chiave, m.tipo])).toEqual([['x@y.it|nuovo', 'nuovo']])
    expect(adesso[0].testo).toBe("Buongiorno Luca, sono Dramane di Studio Galilei Touris, gestionali su misura per tour operator. Ho visto che ha compilato il modulo sul nostro sito e le scrivo per l'ora di analisi gratuita. Le andrebbe bene domani alle 10:00?\n\nSe preferisce un altro momento, qui trova gli orari liberi e può scegliere lei: https://cal.com/studiogalilei/chiamata-conoscitiva")
    // il venerdi' pomeriggio propone lunedi' alle 15
    expect(propostaCall(new Date('2026-12-11T16:00:00+01:00')).getTime()).toBe(new Date('2026-12-14T15:00:00+01:00').getTime())
    expect(testoNuovo(l, new Date('2026-12-11T16:00:00+01:00'))).toContain('Le andrebbe bene lunedì 14/12 alle 15:00?')
    // toccato da Dre (la Data e' cambiata): non e' piu' nuovo
    expect(messaggi([{ ...l, data: '2026-12-11T10:00:00+01:00' }], new Date('2026-12-10T09:05:00+01:00')).adesso).toHaveLength(0)
  })
})

describe('i lead delle landing per settore (21/12)', () => {
  const ora = new Date(2026, 11, 21, 9, 0)
  it('chi arriva da una landing di settore riceve Studio Galilei, il tour operator resta Touris', () => {
    const impianti = lead({ nome: 'Mario Rossi', problema: 'Impianti. tecnici: 5. Rapportini su carta', da_dove: '' })
    expect(settoreDi(impianti)).toBe('Impianti')
    expect(testoNuovo(impianti, ora)).toContain('sono Dramane di Studio Galilei, gestionali su misura per le aziende')
    const touris = lead({ nome: 'Mario Rossi', problema: 'Preventivi su Excel', da_dove: '' })
    expect(settoreDi(touris)).toBe('')
    expect(testoNuovo(touris, ora)).toContain('Studio Galilei Touris')
  })
})
