-- v137 (22/12/2026): I PROGETTI CONDIVISI CON OKAY. Dre: «io faccio le call e la vendita, Okay fa il progetto»;
-- «un pulsante condividi: arriva alla parte di Okay, cosi' vede questi contatti e puo' scrivere delle note, incollare
-- gli appunti, l'accordo e delle spunte». Niente chat. Okay vede solo i clienti condivisi; tutti e due scrivono.
-- Ogni progetto ha uno stato (In partenza, In corso, Consegnato), l'accordo, e le voci: note (con chi e quando) e
-- cose da fare con la spunta. I file restano nella cartella PS su Drive: qui c'e' il link.

create table if not exists public.progetti (
  id uuid primary key default gen_random_uuid(),
  chiave text not null unique,                       -- la chiave del lead (mail, o tel:numero): lega il progetto al foglio
  nome text not null default '',
  azienda text not null default '',
  email text not null default '',
  telefono text not null default '',
  codice text not null default '',                   -- PS01, PS02...
  cartella text not null default '',                 -- la cartella PS su Drive
  stato text not null default 'In partenza' check (stato in ('In partenza', 'In corso', 'Consegnato')),
  accordo text not null default '',
  accordo_da text,
  accordo_il timestamptz,
  condiviso_da text not null default lower(auth.jwt() ->> 'email'),
  condiviso_il timestamptz not null default now(),
  aggiornato_il timestamptz not null default now()
);

create table if not exists public.progetti_voci (
  id uuid primary key default gen_random_uuid(),
  progetto uuid not null references public.progetti (id) on delete cascade,
  tipo text not null check (tipo in ('nota', 'cosa')),
  testo text not null check (length(testo) between 1 and 60000),
  fatto boolean not null default false,
  autore text not null default lower(auth.jwt() ->> 'email'),
  creato_il timestamptz not null default now(),
  fatto_da text,
  fatto_il timestamptz
);
create index if not exists progetti_voci_progetto on public.progetti_voci (progetto, creato_il);

-- solo il team (account @studiogalilei.com), come la chat del Desk (v133)
alter table public.progetti enable row level security;
alter table public.progetti_voci enable row level security;
drop policy if exists progetti_team on public.progetti;
create policy progetti_team on public.progetti for all to authenticated
  using (lower(auth.jwt() ->> 'email') like '%@studiogalilei.com')
  with check (lower(auth.jwt() ->> 'email') like '%@studiogalilei.com');
drop policy if exists progetti_voci_team on public.progetti_voci;
create policy progetti_voci_team on public.progetti_voci for all to authenticated
  using (lower(auth.jwt() ->> 'email') like '%@studiogalilei.com')
  with check (lower(auth.jwt() ->> 'email') like '%@studiogalilei.com');

-- l'ultima modifica sale sul progetto: in cima alla lista c'e' quello toccato per ultimo
create or replace function public.progetti_tocca() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.progetti set aggiornato_il = now() where id = coalesce(new.progetto, old.progetto);
  return null;
end $$;
drop trigger if exists progetti_voci_tocca on public.progetti_voci;
create trigger progetti_voci_tocca after insert or update or delete on public.progetti_voci
  for each row execute function public.progetti_tocca();
