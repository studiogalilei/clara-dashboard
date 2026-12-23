// Il calendario comanda (21/12): le prove sui casi veri del 21/12, con nomi e mail finti.
import { describe, expect, it } from 'vitest'
import { aggancia, daSolo, nomeCall, linkFissaCall, trova, type Call, type DatiCal } from './datiCall'
import { TIPI_CALL, testoInvito } from './datiCall'
import type { Lead } from './datiLead'

const ORA = new Date(2026, 11, 21, 17, 0)
const lead = (id: string, stato: Lead['stato'], data: string, extra: Partial<Lead> = {}): Lead => ({
  id, arrivato: '', nome: 'Nome ' + id, azienda: 'Azienda ' + id, sito: '', email: id, telefono: '+39 333 000 0000', stato, data,
  chi: 'Dre', note: '', perso: '', da_dove: '', calendario: false, partenze: '', problema: '', ...extra,
})
const call = (id: string, email: string, inizio: Date): Call => ({
  id, inizio: inizio.toISOString(), fine: new Date(inizio.getTime() + 3_600_000).toISOString(), titolo: 't', link: 'https://meet.google.com/x',
  apri: '', ospiti: [{ email, risposta: 'accepted' }], calendari: ['dramane@studiogalilei.com'],
  squadra: [],
})

// come il 21/12 (22/12: non c'e' piu' Andrei, conta il calendario di Dre): un lead con la call nel foglio lunedi' ma in calendario martedi'; uno «Da chiamare» per spostare la
// call (il foglio dice oggi, il calendario mercoledi'); uno in call offerta senza invito
const lista = [
  lead('primo@esempio.it', 'Call conoscitiva', new Date(2026, 11, 21, 15).toISOString()),
  lead('secondo@esempio.it', 'Da chiamare', new Date(2026, 11, 21, 13, 5).toISOString()),
  lead('terzo@esempio.it', 'Call offerta', new Date(2026, 11, 21, 15).toISOString()),
]
const cal: DatiCal = {
  aggiornato: ORA.toISOString(),
  call: [
    call('1', 'primo@esempio.it', new Date(2026, 11, 22, 14)),
    call('2', 'secondo@esempio.it', new Date(2026, 11, 23, 15)),
    call('3', 'altro@esempio.it', new Date(2026, 11, 21, 15)),
    call('4', 'vecchio@esempio.it', new Date(2026, 11, 18, 10)),
  ],
  prospect: [{ chiave: 'terzo@esempio.it', codice: 'PS01', cartella: 'https://drive.google.com/x', scheda: '', domande: '' }],
}

describe('il calendario comanda', () => {
  const a = aggancia(lista, cal, ORA)

  it('la data della call e\' quella del calendario, non quella del foglio', () => {
    expect(new Date(a[0].data).getTime()).toBe(new Date(2026, 11, 22, 14).getTime())
    expect(a[0].dataFoglio).toBe(lista[0].data)
    expect(a[0].link).toBe('https://meet.google.com/x')
  })

  it('chi e\' da richiamare tiene la data del foglio, e la call si vede accanto', () => {
    expect(a[1].data).toBe(lista[1].data)
    expect(a[1].call?.id).toBe('2')
  })

  it('si cerca per azienda o per nome', () => {
    expect(trova(a[2], 'azienda terzo')).toBe(true)
    expect(trova(a[0], 'terzo')).toBe(false)
  })

  it('«Fissa call» invita il lead, con Meet, e non mette note interne', () => {
    const u = new URL(linkFissaCall({ ...a[2], scheda: 'nota interna' }, ORA))
    expect(u.hostname).toBe('calendar.google.com')
    expect(u.searchParams.get('add')).toBe('terzo@esempio.it')
    expect(u.searchParams.get('vcon')).toBe('meet')
    expect(u.searchParams.get('details')).not.toContain('nota interna')
    expect(u.searchParams.get('text')).toContain('le proposte')
  })
})

describe('Imposta call', () => {
  it('l\'invito saluta per nome, firma Dre e non porta note interne', () => {
    const t = testoInvito('proposta', { nome: 'MARIO rossi' })
    expect(t.startsWith('Buongiorno Mario,')).toBe(true)
    expect(t).toContain('proposta su misura')
    expect(t.endsWith('Dramane Yigo, Studio Galilei')).toBe(true)
  })
  it('quattro tipi, con durata', () => {
    expect(TIPI_CALL.map((x) => x.nome)).toEqual(['Call conoscitiva', 'Presentazione proposta', 'Call di allineamento', 'Firma contratto'])
  })
})

// 22/12: la call delle 16 con un ospite che nel foglio non c'era (prenotata fuori dal modulo) non si vedeva nel Desk
// 22/12, Dre: «quel coso li' lo usavo per segnarmi quando chiamare». Il calendario copriva il suo promemoria
describe('il promemoria di Dre e la call sono due cose', () => {
  const ora = new Date(2026, 11, 22, 18)
  const g = (gg: number, h: number, m = 0) => new Date(2026, 11, gg, h, m).toISOString()
  const con = (data: string, inizio: string, stato: Lead['stato'] = 'Call conoscitiva', arrivato = g(18, 8)) => {
    const l = { id: 'm', email: 'marco@esempio.it', telefono: '', nome: 'Marco', azienda: '', stato, data, arrivato, note: '' } as Lead
    const c: Call = { id: 'c', inizio, fine: new Date(new Date(inizio).getTime() + 3_600_000).toISOString(), titolo: '', link: 'https://meet.google.com/x', apri: '', ospiti: [{ email: l.email, risposta: '' }], calendari: [], squadra: [] }
    return aggancia([l], { aggiornato: '', prospect: [], call: [c] }, ora)[0]
  }
  it('la data e\' quella della call, il promemoria resta a parte', () => {
    const l = con(g(22, 14), g(23, 15))
    expect(l.richiamo).toBe(g(22, 14))
    expect(l.data).toBe(g(23, 15))
  })
  it('l\'ora della call o quella di arrivo non sono promemoria', () => {
    expect(con(g(23, 15), g(23, 15)).richiamo).toBeUndefined()
    expect(con(g(22, 17, 56), g(23, 15), 'Call conoscitiva', g(22, 17, 56)).richiamo).toBeUndefined()
  })
})

describe('due call per lo stesso lead (23/12: spostata facendone un\'altra)', () => {
  const due: DatiCal = { ...cal, call: [call('a', 'primo@esempio.it', new Date(2026, 11, 22, 14)), call('b', 'primo@esempio.it', new Date(2026, 11, 23, 11))] }
  it('si vedono tutte e due, la prima e\' quella piu\' vicina', () => {
    const [l] = aggancia([lista[0]], due, ORA)
    expect(l.call?.id).toBe('a')
    expect(l.altre?.map((c) => c.id)).toEqual(['b'])
  })
  it('passata la prima resta solo la seconda', () => {
    const [l] = aggancia([lista[0]], due, new Date(2026, 11, 22, 16))
    expect(l.call?.id).toBe('b')
    expect(l.altre).toEqual([])
  })
})

describe('chi ha fissato la call', () => {
  const con = (titolo: string) => ({ ...call('x', 'a@b.it', ORA), titolo })
  it('«prenotata online» solo se l\'ha fatto lui, non per gli inviti di Dre', () => {
    expect(daSolo(con('Prima ora di analisi between Dramane yigo and Anna Esempio'))).toBe(true)
    expect(daSolo(con('Anna Esempio e Studio Galilei, prima ora di analisi'))).toBe(false)
    expect(daSolo(con('Call conoscitiva · Studio Galilei'))).toBe(false)
    expect(aggancia([lista[0]], cal, ORA)[0].calendario).toBe(false)
  })
  it('il nome della call e\' quello del Desk', () => {
    expect(nomeCall(con('Prima ora di analisi between Dramane yigo and Anna Esempio'))).toBe('Call conoscitiva')
    expect(nomeCall(con('Anna Esempio e Studio Galilei, le proposte'))).toBe('Presentazione proposta')
    expect(nomeCall(con('Firma contratto · Studio Galilei'))).toBe('Firma contratto')
  })
})
