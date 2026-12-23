// IL POST-IT (23/12/2026). Dre: «che avesse la forma di un post-it pinnato, e le scritte in piccolo e clean». Uno solo per
// tutto il Desk: la nota del lead e le note dei progetti. La carta e' storta di un niente, il testo no: cosi' si legge.
import { useLayoutEffect, useRef } from 'react'

const SCALA = 0.84375 // 16px veri che si vedono 13 e mezzo: sotto i 16 l'iPhone ingrandisce la pagina appena si tocca il campo

export default function PostIt({ valore, cambia, invito, etichetta, fuoco, via, alta, minimo = 76, children }: {
  valore: string; cambia: (v: string) => void; invito: string; etichetta: string
  fuoco?: () => void; via?: () => void
  /** quanto puo' crescere prima di scorrere dentro, in pixel a schermo */
  alta: number
  minimo?: number
  children?: React.ReactNode
}) {
  const area = useRef<HTMLTextAreaElement>(null)
  const foglio = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const a = area.current, f = foglio.current
    if (!a || !f) return
    a.style.height = 'auto'
    const h = Math.min(Math.max(a.scrollHeight * SCALA, minimo), Math.max(alta, minimo))
    a.style.height = `${h / SCALA}px`
    f.style.height = `${h}px`
  }, [valore, alta, minimo])
  return (
    <div onClick={(e) => { if (e.target === e.currentTarget) area.current?.focus() }} className="group relative mb-6 mt-2 cursor-text px-4 pb-4 pt-7">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -rotate-[0.8deg] [filter:drop-shadow(0_1px_1px_rgb(16_24_64/0.10))_drop-shadow(0_7px_9px_rgb(16_24_64/0.13))]">
        <div className="absolute inset-0 bg-postit [clip-path:polygon(0_0,100%_0,100%_calc(100%-22px),calc(100%-22px)_100%,0_100%)]" />
        <div className="absolute bottom-0 right-0 h-[22px] w-[22px] bg-postit-piega [clip-path:polygon(0_0,100%_0,0_100%)]" />
      </div>
      <svg aria-hidden="true" viewBox="0 0 32 36" className="pointer-events-none absolute -top-2.5 left-1/2 h-9 w-8 -translate-x-1/2">
        <ellipse cx="19" cy="30" rx="7" ry="2.6" fill="#101840" opacity="0.16" />
        <path d="M16 20v10" stroke="#8b90a3" strokeWidth="2" strokeLinecap="round" />
        <circle cx="16" cy="13" r="9.5" fill="#d93f35" />
        <circle cx="16" cy="12" r="6" fill="#ee5e53" />
        <circle cx="13.6" cy="9.4" r="1.9" fill="#fff" opacity="0.75" />
      </svg>
      <div ref={foglio} className="relative overflow-hidden">
        <textarea ref={area} value={valore} onChange={(e) => cambia(e.target.value)} onFocus={fuoco} onBlur={via} rows={1} aria-label={etichetta} placeholder={invito}
                  style={{ width: `${100 / SCALA}%`, transform: `scale(${SCALA})`, transformOrigin: '0 0' }}
                  className="block resize-none border-0 bg-transparent p-0 text-[16px] leading-[1.5] text-inchiostro caret-navy outline-none placeholder:text-postit-testo" />
      </div>
      {/* chi usa la tastiera vede dove si trova; con il dito basta il cursore */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-4 bottom-2.5 h-0.5 origin-left scale-x-0 rounded-full bg-postit-segno transition-transform duration-200 group-focus-within:scale-x-[0.9]" />
      {children && <div className="relative mt-3 w-fit cursor-default">{children}</div>}
    </div>
  )
}
