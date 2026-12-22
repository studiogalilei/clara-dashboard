import { useState } from 'react'
import { supabase } from '../lib/supabase'

// 16/12: la schermata dove si sceglie la password nuova. Ci si arriva dal link della mail «password dimenticata»
// (il link fa gia' entrare) oppure, gia' dentro con Google, da #/d/password. La password la scrive solo la persona.

export default function NuovaPassword({ onFatto, primo = false }: { onFatto: () => void; primo?: boolean }) {
  const [p1, setP1] = useState('')
  const [p2, setP2] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [fatto, setFatto] = useState(false)

  async function salva(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    if (p1.length < 8) { setErr('Serve almeno 8 caratteri.'); return }
    if (p1 !== p2) { setErr('Le due password non sono uguali.'); return }
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password: p1, data: { password_scelta: true } })
    setBusy(false)
    if (error) {
      setErr(/different from the old/i.test(error.message) ? 'È uguale a quella di prima: scegline una diversa.'
        : /weak|short|characters/i.test(error.message) ? 'Troppo debole: allungala o aggiungi numeri e simboli.'
        : 'Non è stata salvata: ' + error.message)
      return
    }
    setP1(''); setP2(''); setFatto(true)
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-fondo px-6">
      <div className="w-full max-w-sm rounded-2xl border border-bordo bg-white p-6">
        <img src={`${import.meta.env.BASE_URL}sg-simbolo.svg`} alt="" className="mb-3 h-10 w-10 object-contain" />
        {fatto ? (
          <>
            <h1 className="text-[22px] font-black text-navy">{primo ? 'Fatto' : 'Password cambiata'}</h1>
            <p className="mb-5 mt-2 text-[14px] text-inchiostro">{primo ? 'Da adesso entri con la tua mail e questa password.' : 'Da adesso entri con questa, e Google continua a funzionare come prima.'}</p>
            <button type="button" onClick={onFatto} className="min-h-12 w-full rounded-full bg-blu-scuro text-[15px] font-bold text-white hover:bg-navy">
              Vai al Desk
            </button>
          </>
        ) : (
          <form onSubmit={salva}>
            <h1 className="text-[22px] font-black text-navy">{primo ? 'Scegli la tua password' : 'Nuova password'}</h1>
            <p className="mb-5 mt-2 text-[14px] text-inchiostro">{primo ? 'È il primo accesso: scegli la password che userai da ora in poi. Almeno 8 caratteri.' : 'Almeno 8 caratteri.'}</p>
            <input type="password" required placeholder="Nuova password" autoComplete="new-password" value={p1} onChange={(e) => setP1(e.target.value)}
                   className="mb-2.5 w-full rounded-xl border border-bordo px-3 py-2.5 text-[16px] outline-none focus:border-blu-scuro" />
            <input type="password" required placeholder="Ripetila" autoComplete="new-password" value={p2} onChange={(e) => setP2(e.target.value)}
                   className="mb-3.5 w-full rounded-xl border border-bordo px-3 py-2.5 text-[16px] outline-none focus:border-blu-scuro" />
            {err && <p role="alert" className="mb-3 text-[14px] text-no-testo">{err}</p>}
            <button type="submit" disabled={busy} className="min-h-12 w-full rounded-full bg-blu-scuro text-[15px] font-bold text-white hover:bg-navy disabled:opacity-50">
              {busy ? 'Salvo…' : 'Salva la password'}
            </button>
            {!primo && (
            <button type="button" onClick={onFatto} className="mt-2 min-h-11 w-full text-[14px] font-semibold text-tenue hover:text-inchiostro">
              Annulla
            </button>
            )}
          </form>
        )}
      </div>
    </div>
  )
}
