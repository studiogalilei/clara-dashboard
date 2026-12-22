-- v140 (22/12/2026): L'ORA DELLE CALL PER LE NOTIFICHE. La data del foglio e' il promemoria di Dre, l'ora della call sta in
-- calendario: desk-avvisi e desk-widget la leggono da qui. La riscrive desk-call ogni volta che il Desk legge il calendario.
-- Solo il servizio la vede (nessuna regola = nessun accesso dal Desk).
create table if not exists public.desk_calendario (
  id smallint primary key default 1 check (id = 1),
  call jsonb not null default '[]'::jsonb,
  letto_il timestamptz not null default now()
);
alter table public.desk_calendario enable row level security;
revoke all on public.desk_calendario from anon, authenticated;
