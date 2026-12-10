import { describe, expect, it } from 'vitest'
import { messaggi, numeroWhatsapp, quandoPromemoria, testoPromemoria, testoVideo } from './regoleChat'
import type { Lead } from './datiLead'

const lead = (x: Partial<Lead>): Lead => ({
  id: 'x@y.it', arrivato: '', nome: 'Luca Soro', azienda: 'Sardabus', sito: '', email: 'x@y.it', telefono: '333 123 4567',
  stato: 'Call conoscitiva', data: '2026-12-14T10:00:00+01:00', chi: '', note: '', perso: '', da_dove: '', calendario: false,
  partenze: '', problema: '', link: 'https://meet.google.com/abc-defg-hij', ...x,
})

describe('la Chat', () => {
  it('il video arriva 2 ore prima della call di analisi, con il link', () => {
    const l = lead({})
    expect(messaggi([l], new Date('2026-12-14T07:59:00+01:00')).adesso).toHaveLength(0)
    const { adesso } = messaggi([l], new Date('2026-12-14T08:00:00+01:00'))
    expect(adesso.map((m) => m.chiave)).toEqual([`x@y.it|video|${new Date(l.data).toISOString()}`])
    expect(adesso[0].testo).toBe("Buongiorno Luca, ci vediamo oggi alle 10:00 per l'ora di analisi. Le lascio un video di tre minuti che spiega come si svolge, così arriviamo già allineati: https://youtu.be/1h7-mwse7Gs\n\nIl link per collegarsi è questo: https://meet.google.com/abc-defg-hij\n\nMi conferma che ci siamo?")
    // la call e' passata: niente piu' messaggio
    expect(messaggi([l], new Date('2026-12-14T10:01:00+01:00')).adesso).toHaveLength(0)
  })

  it('senza link rimanda all\'invito, senza nome non inventa', () => {
    const t = testoVideo(lead({ link: '', nome: 'Luigi', azienda: 'Luigi' }), new Date('2026-12-11T15:00:00+01:00'), new Date('2026-12-10T17:00:00+01:00'))
    expect(t.startsWith('Buonasera, ci vediamo domani alle 15:00')).toBe(true)
    expect(t).toContain("Il link per collegarsi è nell'invito che le ho mandato per mail.")
  })

  it('il promemoria della call offerta: la sera prima alle 18, o alle 9 se la call è di pomeriggio', () => {
    expect(quandoPromemoria(new Date('2026-12-15T10:00:00+01:00')).getTime()).toBe(new Date('2026-12-14T18:00:00+01:00').getTime())
    expect(quandoPromemoria(new Date('2026-12-15T15:00:00+01:00')).getTime()).toBe(new Date('2026-12-15T09:00:00+01:00').getTime())
    const t = testoPromemoria(lead({ stato: 'Call offerta', azienda: 'Private Driver Service Di Gianluca Fazzino', nome: 'Gianluca Fazzino' }),
      new Date('2026-12-15T10:00:00+01:00'), new Date('2026-12-14T18:00:00+01:00'))
    expect(t).toBe('Buonasera Gianluca, domani alle 10:00 le presento le due proposte per Private Driver Service. Il link è questo: https://meet.google.com/abc-defg-hij\n\nIntanto le lascio la storia di Cristiano, un tour operator come voi che ha fatto questo percorso con noi: https://youtu.be/tduTLjykB3Y\n\nA domani.')
  })

  it('chi non risponde ha il suo messaggio subito', () => {
    const { adesso } = messaggi([lead({ stato: 'Non risponde', data: '2026-12-20T10:00:00+01:00' })], new Date('2026-12-14T11:00:00+01:00'))
    expect(adesso.map((m) => m.chiave)).toEqual(['x@y.it|nonrisponde'])
    expect(adesso[0].testo).toBe("Buongiorno Luca, sono Dramane di Studio Galilei. L'ho cercata per la richiesta che ha lasciato su Touris. Quando le è comodo che la richiami?")
  })

  it('in arrivo: quelli che non sono ancora da mandare', () => {
    const { adesso, dopo } = messaggi([lead({}), lead({ id: 'b', stato: 'Da chiamare' })], new Date('2026-12-13T12:00:00+01:00'))
    expect(adesso).toHaveLength(0)
    expect(dopo.map((m) => m.tipo)).toEqual(['video'])
  })

  it('il numero per WhatsApp', () => {
    expect(numeroWhatsapp('333 123 4567')).toBe('393331234567')
    expect(numeroWhatsapp('+39 371 116 9430')).toBe('393711169430')
    expect(numeroWhatsapp('0039 333 1234567')).toBe('393331234567')
    expect(numeroWhatsapp("'+41 79 123 45 67")).toBe('41791234567')
  })
})
