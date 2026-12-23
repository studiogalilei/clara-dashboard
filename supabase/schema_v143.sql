-- LA GIORNATA E I RIMANDI DEL DESK (23/12/2026, Dre: «che mi si crei un'abitudine nel gestire i lead»)
-- desk_giornata: i lead da fare visti in quel giorno (li segna desk-avvisi); il Desk li legge per «3 di 8 fatti»
create table if not exists public.desk_giornata (giorno date primary key, visti text[] not null default '{}');
-- desk_rimandi: quante volte di fila un lead non ha risposto (3, 7, 14 giorni, poi si chiede se chiuderlo)
create table if not exists public.desk_rimandi (lead text primary key, volte int not null default 0, aggiornato_il timestamptz not null default now());
alter table public.desk_giornata enable row level security;
alter table public.desk_rimandi enable row level security;
create policy desk_giornata_team on public.desk_giornata for select to authenticated using (lower(auth.jwt() ->> 'email') like '%@studiogalilei.com');
create policy desk_rimandi_team on public.desk_rimandi for all to authenticated using (lower(auth.jwt() ->> 'email') like '%@studiogalilei.com') with check (lower(auth.jwt() ->> 'email') like '%@studiogalilei.com');
create policy esterni_fuori on public.desk_giornata as restrictive for all to authenticated using (not sono_esterno()) with check (not sono_esterno());
create policy esterni_fuori on public.desk_rimandi as restrictive for all to authenticated using (not sono_esterno()) with check (not sono_esterno());
revoke all on public.desk_giornata, public.desk_rimandi from anon;
