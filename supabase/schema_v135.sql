-- 10/12/2026, Dre: «una breccia tra me e te nel Desk, il Sales Assistant»: Dre scrive (e allega documenti) dal Desk,
-- la routine di Claude sul suo abbonamento legge, fa (calendario, foglio dei lead, preparazioni) e risponde qui.
-- da = 'dre' (chi chiede) o 'sa' (la risposta). stato dei messaggi di Dre: nuovo -> in_corso -> fatto | errore.
create table if not exists public.desk_sa (
  id uuid primary key default gen_random_uuid(),
  creato timestamptz not null default now(),
  da text not null check (da in ('dre', 'sa')),
  testo text not null default '',
  allegati jsonb not null default '[]'::jsonb,   -- [{nome, percorso, tipo}] nel bucket «sa»
  stato text not null default 'nuovo' check (stato in ('nuovo', 'in_corso', 'fatto', 'errore'))
);
create index if not exists desk_sa_creato on public.desk_sa (creato desc);
alter table public.desk_sa enable row level security;
drop policy if exists desk_sa_ceo_legge on public.desk_sa;
create policy desk_sa_ceo_legge on public.desk_sa for select to authenticated using (public.sono_ceo());
drop policy if exists desk_sa_ceo_scrive on public.desk_sa;
create policy desk_sa_ceo_scrive on public.desk_sa for insert to authenticated with check (public.sono_ceo() and da = 'dre' and stato = 'nuovo');
alter publication supabase_realtime add table public.desk_sa;

insert into storage.buckets (id, name, public) values ('sa', 'sa', false) on conflict (id) do nothing;
drop policy if exists sa_ceo_carica on storage.objects;
create policy sa_ceo_carica on storage.objects for insert to authenticated with check (bucket_id = 'sa' and public.sono_ceo());
drop policy if exists sa_ceo_legge on storage.objects;
create policy sa_ceo_legge on storage.objects for select to authenticated using (bucket_id = 'sa' and public.sono_ceo());
