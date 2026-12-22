-- v138 (22/12/2026): L'ORDINE DEI LEAD, UGUALE OVUNQUE. Dre: «spostare in alto e in basso i lead, come su Trello»,
-- poi «uguale ovunque»: l'ordine che sceglie sul telefono e' lo stesso sul Mac. Una riga sola: gli id dei lead in ordine.
-- Solo il team (account @studiogalilei.com); chi riceve i progetti non vede i lead.
create table if not exists public.desk_ordine (
  id int primary key default 1 check (id = 1),
  lead text[] not null default '{}',
  aggiornato_il timestamptz not null default now(),
  da text default lower(auth.jwt() ->> 'email')
);
insert into public.desk_ordine (id) values (1) on conflict (id) do nothing;
alter table public.desk_ordine enable row level security;
drop policy if exists desk_ordine_team on public.desk_ordine;
create policy desk_ordine_team on public.desk_ordine for all to authenticated
  using (lower(auth.jwt() ->> 'email') like '%@studiogalilei.com')
  with check (lower(auth.jwt() ->> 'email') like '%@studiogalilei.com');
