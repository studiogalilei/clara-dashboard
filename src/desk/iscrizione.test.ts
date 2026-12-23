import { describe, expect, it, vi } from 'vitest'
import { chiave, iscrivi } from './iscrizione'

const NUOVA = 'BO5EGNMcS94O-N3OLkmBd923', VECCHIA = 'BAAAGNMcS94O-N3OLkmBd923'
const sub = (endpoint: string, k: string | null) => ({ endpoint, options: { applicationServerKey: k ? chiave(k).buffer : null }, unsubscribe: vi.fn(async () => true) })
const push = (c: ReturnType<typeof sub> | null) => ({ getSubscription: async () => c, subscribe: vi.fn(async () => sub('nuovo', NUOVA)) })
const prova = (p: ReturnType<typeof push>) => iscrivi(p as unknown as PushManager, NUOVA)

describe('iscrizione alle notifiche', () => {
  it('fatta con la chiave vecchia: si butta e si rifa\'', async () => {
    const c = sub('vecchio', VECCHIA), p = push(c), r = await prova(p)
    expect(c.unsubscribe).toHaveBeenCalled()
    expect(r.sub.endpoint).toBe('nuovo')
    expect(r.vecchio).toBe('vecchio')
  })
  it('buona, o di un browser che non dice la chiave: non si tocca', async () => {
    for (const k of [NUOVA, null]) {
      const p = push(sub('suo', k)), r = await prova(p)
      expect(p.subscribe).not.toHaveBeenCalled()
      expect(r).toMatchObject({ sub: { endpoint: 'suo' } })
      expect(r.vecchio).toBeUndefined()
    }
  })
  it('mai iscritto: si iscrive', async () => {
    expect((await prova(push(null))).sub.endpoint).toBe('nuovo')
  })
})
