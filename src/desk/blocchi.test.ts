import { describe, expect, it } from 'vitest'
import { blocchi, nuovoOrdine } from './blocchi'
import { aggancia, type Call, type LeadPiu } from './datiCall'
import type { Lead } from './datiLead'

const ora = new Date(2026, 11, 23, 13)
const g = (gg: number, h: number) => new Date(2026, 11, gg, h).toISOString()
const lead = (id: string, stato: Lead['stato'], data: string) => ({ id, email: id, nome: id, azienda: '', telefono: '', stato, data, arrivato: '', note: '' }) as unknown as Lead
const call = (email: string, inizio: string): Call => ({ id: email, inizio, fine: new Date(new Date(inizio).getTime() + 3_600_000).toISOString(), titolo: '', link: 'x', apri: '', ospiti: [{ email, risposta: '' }], calendari: [], squadra: [] })
const ids = (x: LeadPiu[]) => x.map((l) => l.id)

// il caso vero del 23/12, con nomi inventati
const lista = [
  lead('promemoria-ieri', 'Call conoscitiva', g(22, 14)), lead('alle17', 'Call conoscitiva', g(23, 17)),
  lead('nuovo1', 'Da chiamare', g(23, 9)), lead('nuovo2', 'Da chiamare', g(22, 14)),
  lead('seguito', 'Follow-up', g(23, 10)), lead('muto', 'Non risponde', g(22, 10)), lead('call-di-ieri', 'Call conoscitiva', g(22, 17)),
  lead('dopo', 'Follow-up', g(28, 9)), lead('call-dopo', 'Call conoscitiva', g(28, 15)), lead('senza-data', 'Da chiamare', ''), lead('offerte', 'Offerte da preparare', g(25, 10)),
]
const cal = { aggiornato: '', prospect: [], call: [call('call-di-ieri', g(22, 16)), call('promemoria-ieri', g(23, 15)), call('alle17', g(23, 17)), call('call-dopo', g(28, 15))] }
const a = aggancia(lista, cal, ora)

describe('la lista del Desk', () => {
  it('le call di oggi per ora, anche se l\'ordine a mano dice altro o c\'e\' un promemoria vecchio', () => {
    expect(ids(blocchi(a, ['alle17', 'promemoria-ieri'], true, ora).call)).toEqual(['promemoria-ieri', 'alle17'])
  })
  it('nuovi e follow-up sono separati; una call gia\' fatta e\' da seguire', () => {
    const b = blocchi(a, [], true, ora)
    expect(ids(b.nuovo)).toEqual(['senza-data', 'nuovo2', 'nuovo1'])
    expect(ids(b.seguito)).toEqual(['muto', 'call-di-ieri', 'seguito'])
    expect(a.find((l) => l.id === 'call-di-ieri')?.fatta).toBe(g(22, 16))
  })
  it('ogni lead una volta sola, nessuno perso', () => {
    const b = blocchi(a, ['nuovo1'], true, ora)
    expect([...ids(b.call), ...ids(b.nuovo), ...ids(b.seguito), ...ids(b.offerte), ...[...b.dopo, ...b.callDopo].flatMap((x) => ids(x.righe))].sort()).toEqual(lista.map((l) => l.id).sort())
    expect(b.dopo.map((x) => ids(x.righe))).toEqual([['dopo']])
    expect(b.callDopo.map((x) => ids(x.righe))).toEqual([['call-dopo']])
    expect(ids(b.offerte)).toEqual(['offerte'])
  })
  it('mezz\'ora dopo la fine la call passa in Da seguire', () => {
    const alle = (m: number) => { const t = new Date(2026, 11, 23, 16, m); return blocchi(aggancia(lista, cal, t), [], true, t) }
    expect(ids(alle(29).call)).toEqual(['promemoria-ieri', 'alle17'])
    expect(ids(alle(31).call)).toEqual(['alle17'])
    expect(ids(alle(31).seguito)).toContain('promemoria-ieri')
  })
  it('chi non e\' ancora stato ordinato a mano sta sopra', () => {
    expect(ids(blocchi(a, ['nuovo1', 'nuovo2'], true, ora).nuovo)).toEqual(['senza-data', 'nuovo1', 'nuovo2'])
  })
  it('senza calendario le call valgono dal foglio', () => {
    expect(ids(blocchi(lista, [], false, ora).call)).toEqual(['alle17'])
  })
  it('trascinando si tiene l\'ordine dell\'altro blocco e si dimentica chi non c\'e\' piu\'', () => {
    expect(nuovoOrdine(['x', 's1', 'n1', 'n2'], ['n2', 'n1'], ['s1', 's2'])).toEqual(['s1', 'n2', 'n1'])
  })
})
