import { describe, expect, it } from 'vitest'
import { aziendaVera, titoli } from './nomi'

const l = (nome: string, azienda: string, email = 'x@gmail.com', extra: { sito?: string; scheda?: string } = {}) => ({ nome, azienda, email, sito: '', telefono: '+39 1', ...extra })
describe('azienda in grande, referente sotto', () => {
  it('l\'azienda del modulo, quando e\' un\'azienda', () => {
    expect(titoli(l('LUCA ESEMPIO', 'ESEMPIOBUS'))).toEqual({ grande: 'ESEMPIOBUS', sotto: 'LUCA ESEMPIO', manca: false })
    expect(titoli(l('Giorgio esempio', 'Giorgio tour')).grande).toBe('Giorgio tour')
  })
  it('il nome di persona scritto come azienda non vale', () => {
    expect(titoli(l('Marco Esempio', 'Marco'))).toEqual({ grande: 'Marco Esempio', sotto: '', manca: true })
    expect(titoli(l('Palma', 'Esempi', 'palmaesempi85@gmail.com')).grande).toBe('Palma Esempi')
    expect(titoli(l('Rossi', 'Lucia', 'info@esempioviaggi.it'))).toEqual({ grande: 'esempioviaggi.it', sotto: 'Rossi Lucia', manca: false })
  })
  it('allora vale il registro, solo se certo', () => {
    const certa = 'Esempio Travel S.r.l., Roma, dal 2018. P.IVA 01234567890.\nViaggi.\nFonte: x.it'
    expect(titoli(l('Carlo Esempio', 'Carlo', 'x@gmail.com', { scheda: certa }))).toEqual({ grande: 'Esempio Travel S.r.l.', sotto: 'Carlo Esempio', manca: false })
    expect(aziendaVera(l('Carlo Esempio', 'Carlo', 'x@gmail.com', { scheda: certa + '\nDa confermare in call: due aziende simili.' }))).toBe('')
  })
  it('nome e azienda uguali: una volta sola', () => {
    expect(titoli(l('Esempio Driver di Ugo Esempio', 'Esempio Driver Di Ugo Esempio')).sotto).toBe('')
  })
  it('nome e cognome scritti come azienda non sono un\'azienda', () => {
    const l = { nome: 'Mario Rossi Rossi', azienda: 'Mario Rossi', email: 'mario@gmail.com', sito: '' }
    expect(titoli(l)).toEqual({ grande: 'Mario Rossi Rossi', sotto: '', manca: true })
    expect(titoli({ ...l, nome: 'Mario Rossi Tour', azienda: 'Rossi Tour' }).grande).toBe('Rossi Tour')
  })
})
