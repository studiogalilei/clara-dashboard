import { describe, expect, it } from 'vitest'
import { nonRisponde, scaduta, traGiorni } from './rimandi'

const mer = new Date(2026, 11, 9, 15)
const g = (d: Date | string) => new Date(d).toLocaleDateString('sv-SE')
describe('i rimandi', () => {
  it('3, 7, 14 giorni alle 10, mai nel fine settimana', () => {
    expect(g(traGiorni(3, mer))).toBe('2026-12-14') // sabato 12 diventa lunedi'
    expect(g(traGiorni(4, mer))).toBe('2026-12-14') // domenica 13 anche
    expect(g(traGiorni(7, mer))).toBe('2026-12-16')
    expect(traGiorni(7, mer).getHours()).toBe(10)
  })
  it('ogni volta che non risponde si allunga; dopo tre si chiede', () => {
    expect([0, 1, 2].map((v) => { const r = nonRisponde(v, mer); return [r.volte, g(r.data)] })).toEqual([[1, '2026-12-14'], [2, '2026-12-16'], [3, '2026-12-23']])
    expect(nonRisponde(3, mer)).toEqual({ volte: 3, data: '' })
  })
  it('una data futura scelta da Dre non si tocca', () => {
    expect([scaduta('', mer), scaduta(new Date(2026, 11, 9, 14).toISOString(), mer), scaduta(new Date(2026, 11, 10).toISOString(), mer)]).toEqual([true, true, false])
  })
})
