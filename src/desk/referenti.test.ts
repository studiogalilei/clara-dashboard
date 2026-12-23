import { describe, expect, it } from 'vitest'
import { leggiReferente, mailValida, testoScheda, voceReferente } from './datiInfo'

describe('gli altri referenti', () => {
  it('nome e mail vanno e tornano uguali', () => {
    const v = voceReferente('  Laura   Esempio ', ' Laura@Esempio.IT ')
    expect(v).toEqual({ etichetta: 'Altro referente', valore: 'Laura Esempio, laura@esempio.it' })
    expect(leggiReferente(v)).toEqual({ nome: 'Laura Esempio', email: 'laura@esempio.it' })
  })
  it('solo la mail, solo il nome, un nome con la virgola', () => {
    expect(leggiReferente(voceReferente('', 'info@esempio.it'))).toEqual({ nome: '', email: 'info@esempio.it' })
    expect(leggiReferente(voceReferente('Laura Esempio', ''))).toEqual({ nome: 'Laura Esempio', email: '' })
    expect(leggiReferente(voceReferente('Esempio, Laura', 'l@esempio.it'))).toEqual({ nome: 'Esempio, Laura', email: 'l@esempio.it' })
  })
  it('una mail a meta’ non passa', () => {
    for (const t of ['laura', 'laura@', 'laura@esempio', 'a b@esempio.it', 'a@b.it, c@d.it']) expect(mailValida(t)).toBe(false)
  })
  it('arriva anche nella scheda del progetto condiviso', () => {
    const l = { nome: 'Mario Esempio', azienda: 'Esempio', telefono: '', email: '', sito: '', note: '' }
    expect(testoScheda(l, null, [voceReferente('Laura Esempio', 'l@esempio.it')])).toContain('Altro referente: Laura Esempio, l@esempio.it')
  })
})
