import { describe, expect, it } from 'vitest'
import { doppioniDi, eDoppione, leggiScheda, siPuoCercare, sitoDi } from './datiInfo'
import type { Lead } from './datiLead'

const lead = (id: string, telefono: string, email: string, extra: Partial<Lead> = {}): Lead => ({
  id, arrivato: '', nome: id, azienda: '', sito: '', email, telefono, stato: 'Da chiamare', data: '', chi: '', note: '',
  perso: '', da_dove: '', calendario: false, partenze: '', problema: '', ...extra,
})

describe('la scheda cliente', () => {
  it('legge la ricerca di desk-aziende riga per riga', () => {
    const a = leggiScheda('Esempio S.R.L., Paese, dal 2010, 19 dipendenti. P.IVA 08000000001.\nFanno tour.\n2024: fatturato 1,4 milioni, utile 29 mila.\nDa confermare in call: due aziende simili.\nFonte: aziende.it')!
    expect([a.ragione, a.citta, a.dal, a.dipendenti, a.piva, a.cosa, a.bilancio, a.fonte]).toEqual(
      ['Esempio S.R.L.', 'Paese', '2010', '19', '08000000001', 'Fanno tour.', '2024: fatturato 1,4 milioni, utile 29 mila.', 'aziende.it'])
    expect(a.dubbio).toMatch(/^Da confermare/)
    const b = leggiScheda('Ditta Esempio, Citta (PI). P.IVA IT-02000000002.\nNCC.\nDitta individuale: il bilancio non è pubblico.\nSito: esempio.it\nFonte: x.it')!
    expect([b.ragione, b.citta, b.piva, b.bilancio, b.sito]).toEqual(['Ditta Esempio', 'Citta (PI)', '02000000002', 'Ditta individuale: il bilancio non è pubblico.', 'esempio.it'])
    const c = leggiScheda("Non ho trovato con certezza l'azienda nei registri pubblici.\nAgenzia viaggi.")!
    expect([c.trovata, c.cosa]).toEqual([false, 'Agenzia viaggi.'])
    expect(leggiScheda('')).toBeNull()
  })
  it('il sito: modulo, poi ricerca, poi mail aziendale (mai gmail)', () => {
    expect(sitoDi({ sito: 'https://www.esempio.it/chi', email: '' }, null)).toBe('esempio.it')
    expect(sitoDi({ sito: '', email: 'info@esempio-viaggi.com' }, null)).toBe('esempio-viaggi.com')
    expect(sitoDi({ sito: '', email: 'mario@gmail.com' }, null)).toBe('')
  })
  it('trova i doppioni per numero o email, e riconosce quelli tolti', () => {
    const a = lead('a', '+39 333 1234567', 'a@x.it'), b = lead('b', '3331234567', 'b@y.it'), c = lead('c', '', 'A@x.it'), d = lead('d', '+39 0', 'd@z.it')
    expect(doppioniDi(a, [a, b, c, d]).map((x) => x.id)).toEqual(['b', 'c'])
    expect(doppioniDi(d, [a, b, c, d])).toEqual([])
    expect(eDoppione(lead('e', '', '', { stato: 'Perso', note: 'Doppione di X.' }))).toBe(true)
    expect(eDoppione(lead('e', '', '', { stato: 'Da chiamare', note: 'Doppione di X.' }))).toBe(false)
  })
})

describe('la ricerca si promette solo quando puo partire', () => {
  it('Gmail senza azienda no; col nome, il sito o una mail aziendale si', () => {
    const l = { azienda: '', sito: '', email: 'mario@gmail.com' }
    expect(siPuoCercare(l)).toBe(false)
    expect(siPuoCercare({ ...l, azienda: 'Esempio Viaggi' })).toBe(true)
    expect(siPuoCercare({ ...l, sito: 'esempio.it' })).toBe(true)
    expect(siPuoCercare({ ...l, email: 'info@esempio-viaggi.com' })).toBe(true)
  })
})
