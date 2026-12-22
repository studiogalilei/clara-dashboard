-- v139 (22/12/2026): LE INFO IN PIU' DEL LEAD. Dre: «la possibilita' di inserire altre info, non tutto aperto: clicco
-- "Aggiungi info" e posso scrivere il nome di un altro referente, un altro numero». Una riga per lead (l'id del foglio),
-- le voci in ordine: [{"etichetta": "Altro referente", "valore": "..."}]. Solo il team.
create table if not exists public.desk_lead_info (
  lead text primary key,
  voci jsonb not null default '[]'::jsonb,
  aggiornato_il timestamptz not null default now(),
  da text default lower(auth.jwt() ->> 'email')
);
alter table public.desk_lead_info enable row level security;
drop policy if exists desk_lead_info_team on public.desk_lead_info;
create policy desk_lead_info_team on public.desk_lead_info for all to authenticated
  using (lower(auth.jwt() ->> 'email') like '%@studiogalilei.com')
  with check (lower(auth.jwt() ->> 'email') like '%@studiogalilei.com');

-- La scheda cliente va anche nel progetto condiviso (Dre: «facilmente condivisibile con Okay e Andrea»): il Desk ne
-- scrive il testo qui quando condivide il cliente e ogni volta che la scheda cambia. Chi riceve il progetto la legge.
alter table public.desk_progetti add column if not exists scheda text not null default '';
