import { describe, expect, it } from 'vitest'
import { prenotazioneDi, type Prenotazione } from './datiPrenotazioni'

const p = (creato: string, risposte: Prenotazione['risposte'] = []): Prenotazione => ({ email: 'a@esempio.it', nome: '', azienda: '', telefono: '', call_il: null, pagina: '/', risposte, creato })
describe('la prenotazione del lead', () => {
  const r = [{ etichetta: 'Ruolo', valore: 'Titolare o socio' }]
  it('prende l\'ultima, e non perde le risposte se ha riprenotato senza rispondere', () => {
    expect(prenotazioneDi([p('2026-12-20T10:00:00Z', r), p('2026-12-22T10:00:00Z')], ' A@esempio.it ')).toMatchObject({ creato: '2026-12-22T10:00:00Z', risposte: r })
  })
  it('senza mail o senza prenotazione, niente', () => {
    expect(prenotazioneDi([p('2026-12-20T10:00:00Z')], '')).toBeUndefined()
    expect(prenotazioneDi([p('2026-12-20T10:00:00Z')], 'b@esempio.it')).toBeUndefined()
  })
})
