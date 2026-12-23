-- v141 (23/12/2026): CHI PRENOTA DAL SITO. Dre: «dopo che uno ha lasciato le info e ha prenotato la call, un pop-up in
-- automatico che gli raccolga un po' di altre info». Una riga per prenotazione: la scrive solo la funzione sito-prenotazione
-- (con le risposte scelte da una lista chiusa), la legge solo il team. Il Desk la aggancia al lead con la mail.
create table if not exists public.desk_prenotazioni (
  id uuid primary key,
  email text not null check (length(email) <= 254),
  nome text not null default '' check (length(nome) <= 160),
  azienda text not null default '' check (length(azienda) <= 160),
  telefono text not null default '' check (length(telefono) <= 40),
  call_il timestamptz,
  pagina text not null default '' check (length(pagina) <= 200),
  risposte jsonb not null default '[]'::jsonb,
  creato timestamptz not null default now(),
  aggiornato timestamptz not null default now()
);
create index if not exists desk_prenotazioni_creato on public.desk_prenotazioni (creato desc);
alter table public.desk_prenotazioni enable row level security;
revoke all on public.desk_prenotazioni from anon, authenticated;
grant select on public.desk_prenotazioni to authenticated;
drop policy if exists desk_prenotazioni_team on public.desk_prenotazioni;
create policy desk_prenotazioni_team on public.desk_prenotazioni for select to authenticated
  using (lower(auth.jwt() ->> 'email') like '%@studiogalilei.com');
