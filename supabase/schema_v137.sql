-- v137 (22/12/2026): I PROGETTI CONDIVISI. Dre: «io faccio le call e la vendita, un altro fa il progetto»; «un pulsante
-- condividi: arriva alla sua parte, cosi' vede questi contatti e puo' scrivere delle note, incollare gli appunti,
-- l'accordo e delle spunte». Niente chat. Poi: «crea un accesso anche per chi fa la finanza agevolata», esterno:
-- «si', solo i clienti che li condivido».
-- Nomi «desk_progetti*» e «desk_collaboratori»: «progetti» (Workspace) e «desk_persone» (notifiche) esistono gia'
-- e non si toccano.
-- Chi riceve i clienti sta in desk_collaboratori (nomi e mail nel database, mai nel repository pubblico).
-- Un esterno (desk_collaboratori.esterno) vede SOLO i progetti condivisi con lui: ogni altra tabella e ogni file gli
-- vengono chiusi con una regola restrittiva, qualunque cosa dicano le regole gia' scritte.

-- 1) chi riceve i clienti
-- (un primo tentativo puo' aver lasciato questa regola sulla tabella delle notifiche: via)
drop policy if exists desk_persone_legge on public.desk_persone;
create table if not exists public.desk_collaboratori (
  email text primary key check (email = lower(email)),
  nome text not null,
  esterno boolean not null default false,
  creato_il timestamptz not null default now()
);
alter table public.desk_collaboratori enable row level security;
drop policy if exists desk_collaboratori_legge on public.desk_collaboratori;
create policy desk_collaboratori_legge on public.desk_collaboratori for select to authenticated
  using (lower(auth.jwt() ->> 'email') like '%@studiogalilei.com' or email = lower(auth.jwt() ->> 'email'));

create or replace function public.sono_esterno() returns boolean
  language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.desk_collaboratori where esterno and email = lower(auth.jwt() ->> 'email'))
$$;
create or replace function public.sono_team() returns boolean
  language sql stable as $$ select lower(coalesce(auth.jwt() ->> 'email', '')) like '%@studiogalilei.com' $$;

-- 2) i progetti e le loro voci (note e cose da fare)
create table if not exists public.desk_progetti (
  id uuid primary key default gen_random_uuid(),
  chiave text not null unique,                       -- la chiave del lead (mail, o tel:numero)
  nome text not null default '',
  azienda text not null default '',
  email text not null default '',
  telefono text not null default '',
  codice text not null default '',                   -- PS01, PS02...
  cartella text not null default '',                 -- la cartella PS su Drive
  persone text[] not null default '{}',              -- con chi e' condiviso (mail)
  stato text not null default 'In partenza' check (stato in ('In partenza', 'In corso', 'Consegnato')),
  accordo text not null default '',
  accordo_da text,
  accordo_il timestamptz,
  condiviso_da text not null default lower(auth.jwt() ->> 'email'),
  condiviso_il timestamptz not null default now(),
  aggiornato_il timestamptz not null default now()
);
create table if not exists public.desk_progetti_voci (
  id uuid primary key default gen_random_uuid(),
  progetto uuid not null references public.desk_progetti (id) on delete cascade,
  tipo text not null check (tipo in ('nota', 'cosa')),
  testo text not null check (length(testo) between 1 and 60000),
  fatto boolean not null default false,
  autore text not null default lower(auth.jwt() ->> 'email'),
  creato_il timestamptz not null default now(),
  fatto_da text,
  fatto_il timestamptz
);
create index if not exists desk_progetti_voci_progetto on public.desk_progetti_voci (progetto, creato_il);

create or replace function public.vedo_progetto(p uuid) returns boolean
  language sql stable security definer set search_path = public as $$
  select public.sono_team() or exists (
    select 1 from public.desk_progetti where id = p and lower(auth.jwt() ->> 'email') = any (persone))
$$;

alter table public.desk_progetti enable row level security;
alter table public.desk_progetti_voci enable row level security;
-- il team vede e crea tutto; chi ha ricevuto il cliente lo vede e ci lavora, ma non ne crea e non ne cancella
drop policy if exists desk_progetti_vede on public.desk_progetti;
create policy desk_progetti_vede on public.desk_progetti for select to authenticated
  using (public.sono_team() or lower(auth.jwt() ->> 'email') = any (persone));
drop policy if exists desk_progetti_cambia on public.desk_progetti;
create policy desk_progetti_cambia on public.desk_progetti for update to authenticated
  using (public.sono_team() or lower(auth.jwt() ->> 'email') = any (persone))
  with check (public.sono_team() or lower(auth.jwt() ->> 'email') = any (persone));
drop policy if exists desk_progetti_crea on public.desk_progetti;
create policy desk_progetti_crea on public.desk_progetti for insert to authenticated with check (public.sono_team());
drop policy if exists desk_progetti_toglie on public.desk_progetti;
create policy desk_progetti_toglie on public.desk_progetti for delete to authenticated using (public.sono_team());
drop policy if exists desk_progetti_voci_tutto on public.desk_progetti_voci;
create policy desk_progetti_voci_tutto on public.desk_progetti_voci for all to authenticated
  using (public.vedo_progetto(progetto)) with check (public.vedo_progetto(progetto));

-- solo il team cambia con chi e' condiviso un progetto
create or replace function public.desk_progetti_persone() returns trigger language plpgsql as $$
begin
  if new.persone is distinct from old.persone and not public.sono_team() then
    raise exception 'Solo il team cambia con chi e'' condiviso un progetto';
  end if;
  return new;
end $$;
drop trigger if exists desk_progetti_persone on public.desk_progetti;
create trigger desk_progetti_persone before update on public.desk_progetti
  for each row execute function public.desk_progetti_persone();

-- l'ultima modifica sale sul progetto: in cima alla lista c'e' quello toccato per ultimo
create or replace function public.desk_progetti_tocca() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.desk_progetti set aggiornato_il = now() where id = coalesce(new.progetto, old.progetto);
  return null;
end $$;
drop trigger if exists desk_progetti_voci_tocca on public.desk_progetti_voci;
create trigger desk_progetti_voci_tocca after insert or update or delete on public.desk_progetti_voci
  for each row execute function public.desk_progetti_tocca();

-- 3) la porta chiusa agli esterni: su ogni altra tabella con le regole attive, e sui file
do $$
declare t record;
begin
  for t in select tablename from pg_tables
           where schemaname = 'public' and rowsecurity
             and tablename not in ('desk_progetti', 'desk_progetti_voci', 'desk_collaboratori') loop
    execute format('drop policy if exists esterni_fuori on public.%I', t.tablename);
    execute format('create policy esterni_fuori on public.%I as restrictive for all to authenticated using (not public.sono_esterno()) with check (not public.sono_esterno())', t.tablename);
  end loop;
end $$;
drop policy if exists esterni_fuori on storage.objects;
create policy esterni_fuori on storage.objects as restrictive for all to authenticated
  using (not public.sono_esterno()) with check (not public.sono_esterno());
