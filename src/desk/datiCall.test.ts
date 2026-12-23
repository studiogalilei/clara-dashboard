// Il calendario comanda (21/12): le prove sui casi veri del 21/12, con nomi e mail finti.
import { describe, expect, it } from 'vitest'
import { aggancia, callDellaSettimana, linkFissaCall, prossimaData, prossimoPasso, trova, type Call, type DatiCal } from './datiCall'
import { TIPI_CALL, callSenzaLead, nomeDaTitolo, testoInvito } from './datiCall'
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
    expect(prossimoPasso(a[1], true, ORA).testo).toBe('Chiamare oggi 13:05 · call mercoledì 23/12 15:00')
  })

  it('in call senza invito: va fissata, e lo si dice solo se il calendario e\' stato letto', () => {
    expect(prossimoPasso(a[2], true, ORA)).toEqual({ testo: 'Da fissare: nessun invito in calendario', manca: true })
    expect(prossimoPasso(aggancia(lista, null, ORA)[2], false, ORA).manca).toBe(false)
  })

  it('il codice PS arriva dalla cartella e si cerca anche scritto male', () => {
    expect(a[2].codice).toBe('PS01')
    expect(trova(a[2], 'ps1')).toBe(true)
    expect(trova(a[2], '01')).toBe(true)
    expect(trova(a[0], 'ps1')).toBe(false)
    expect(trova(a[0], 'primo')).toBe(true)
  })

  it('le call di oggi e della settimana; quelle passate no', () => {
    const c = callDellaSettimana(cal, ORA)
    expect(c.oggi.map((x) => x.id)).toEqual(['3'])
    expect(c.settimana.map((x) => x.id)).toEqual(['1', '2'])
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
describe('le call senza lead', () => {
  const ora = new Date('2026-12-22T14:05:00+01:00')
  const call = (id: string, email: string, inizio: string, titolo: string): Call => ({
    id, inizio, fine: new Date(new Date(inizio).getTime() + 3_600_000).toISOString(), titolo, link: '', apri: '',
    ospiti: [{ email: 'dramane@studiogalilei.com', risposta: 'accepted' }, { email, risposta: 'needsAction' }], calendari: [], squadra: [],
  })
  const cal: DatiCal = { aggiornato: '', prospect: [], call: [
    call('1', 'nel.foglio@esempio.it', '2026-12-22T15:00:00+01:00', 'Studio Galilei - Luca Esempio - prima ora di allineamento'),
    call('2', 'nuovo@esempio.it', '2026-12-22T16:00:00+01:00', "Salvo Esempio' e Studio Galilei, call conoscitiva"),
    call('3', 'fornitore@esempio.it', '2026-12-22T18:00:00+01:00', 'Pranzo con il fornitore'),
    call('4', 'stamattina@esempio.it', '2026-12-22T09:00:00+01:00', 'Mattina Esempio e Studio Galilei, call conoscitiva'),
    call('5', 'ieri@esempio.it', '2026-12-21T09:00:00+01:00', 'Ieri Esempio e Studio Galilei, call conoscitiva'),
  ] }
  it('trova le call di lavoro di oggi (anche finite) e dei prossimi giorni, con un esterno che nel foglio non c\'e\'', () => {
    const r = callSenzaLead(cal, [{ email: 'Nel.Foglio@esempio.it' }], ora)
    expect(r.map((x) => [x.email, x.nome, x.stato])).toEqual([['nuovo@esempio.it', "Salvo Esempio'", 'Call conoscitiva'], ['stamattina@esempio.it', 'Mattina Esempio', 'Call conoscitiva']])
  })
  it('il nome dal titolo, se no dalla mail', () => {
    expect(nomeDaTitolo('Studio Galilei - Luca Esempio - prima ora di allineamento', 'x@y.it')).toBe('Luca Esempio')
    expect(nomeDaTitolo('Call', 'mario.esempio85@gmail.com')).toBe('mario esempio')
  })
  // 23/12: chi prenota da solo (Cal.com o pagina di Google) arriva con questi titoli
  it('le prenotazioni online diventano lead; il team e le altre riunioni no', () => {
    const g = '2026-12-23T11:00:00+01:00'
    const c: DatiCal = { aggiornato: '', prospect: [], call: [
      call('a', 'cal@esempio.it', g, 'Prima ora di analisi between Dramane yigo and Anna Esempio'),
      call('b', 'google@esempio.it', g, 'StudioGalilei - Chiamata conoscitiva  (Bruno Esempio)'),
      call('c', 'personale@esempio.it', g, 'StudioGalilei - Chiamata conoscitiva  (Carlo Durigon)'),
      call('d', 'cliente@esempio.it', g, 'Chiamata tecnica StudioGalilei - Esempio'),
      call('e', 'altro@esempio.it', g, '45 Min with Carlo | Performance Marketing'),
    ] }
    expect(callSenzaLead(c, [], ora).map((x) => [x.email, x.nome])).toEqual([['cal@esempio.it', 'Anna Esempio'], ['google@esempio.it', 'Bruno Esempio']])
  })
})

// 22/12, Dre: «quel coso li' lo usavo per segnarmi quando chiamare». Il calendario copriva il suo promemoria
describe('il promemoria di Dre e la call sono due cose', () => {
  const ora = new Date(2026, 11, 22, 18)
  const g = (gg: number, h: number, m = 0) => new Date(2026, 11, gg, h, m).toISOString()
  const con = (data: string, inizio: string, stato: Lead['stato'] = 'Call conoscitiva', arrivato = g(18, 8)) => {
    const l = { id: 'm', email: 'marco@esempio.it', telefono: '', nome: 'Marco', azienda: '', stato, data, arrivato, note: '' } as Lead
    const c: Call = { id: 'c', inizio, fine: new Date(new Date(inizio).getTime() + 3_600_000).toISOString(), titolo: '', link: 'https://meet.google.com/x', apri: '', ospiti: [{ email: l.email, risposta: '' }], calendari: [], squadra: [] }
    return aggancia([l], { aggiornato: '', prospect: [], call: [c] }, ora)[0]
  }
  it('richiamarlo prima della call: la lista usa il promemoria, i messaggi la call', () => {
    const l = con(g(22, 14), g(23, 15))
    expect(prossimaData(l, ora)).toBe(g(22, 14))
    expect(l.data).toBe(g(23, 15))
  })
  it('call finita e promemoria piu\' avanti: vale il promemoria', () => {
    expect(prossimaData(con(g(40, 15), g(22, 16)), ora)).toBe(g(40, 15))
  })
  it('promemoria dopo una call ancora da fare: prima la call', () => {
    const l = con(g(28, 10), g(23, 15))
    expect(prossimaData(l, ora)).toBe(g(23, 15))
    expect(l.richiamo).toBe(g(28, 10))
  })
  it('l\'ora della call o quella di arrivo non sono promemoria', () => {
    expect(con(g(23, 15), g(23, 15)).richiamo).toBeUndefined()
    expect(con(g(22, 17, 56), g(23, 15), 'Call conoscitiva', g(22, 17, 56)).richiamo).toBeUndefined()
  })
})
