-- v136 (16/12/2026, Dre): «voglio gestire tutto da Jay, e LinkedIn diventa la zona in cui monitoro le cose che ha
-- preparato lui, le conversazioni, il lavoro che sta facendo». Strada A, scelta da Dre: Jay scrive nel Desk con una
-- chiave sua, revocabile; a pubblicare resta il Desk (linkedin-pubblica), cosi' «Pausa» ferma davvero.
-- (Jay e' l'agente che lavora su Muse; 16/12 Dre: «Muse si chiama Jay».)
-- La porta di Jay e' la funzione «jay» (chiave nell'intestazione x-chiave); qui ci sono le regole, in un posto solo.

-- prima versione di stasera, coi nomi «muse_*»: vuota, rinominata in Jay prima di usarla
drop trigger if exists muse_rispetta_pausa on linkedin_post;
drop function if exists muse_rispetta_pausa(), muse_post(text, timestamptz, text, text), muse_pausa(boolean), muse_revoca(), muse_nuova_chiave();
drop table if exists muse_registro, muse_diario, muse_conversazioni, muse_stato;

-- 1) i post di Jay: origine «jay» e il perche' del post (lo scrive Jay, Dre lo legge nel calendario)
alter table linkedin_post drop constraint if exists linkedin_post_origine_check;
alter table linkedin_post add constraint linkedin_post_origine_check check (origine in ('auto', 'mio', 'jay'));
alter table linkedin_post add column if not exists perche text;

-- 2) lo stato di Jay: una riga sola. La chiave non si salva mai: solo la sua impronta (sha256).
create table if not exists jay_stato (
  id int primary key default 1 check (id = 1),
  autore uuid references auth.users (id) on delete set null,   -- il profilo LinkedIn su cui escono i post di Jay
  chiave_impronta text,
  chiave_creata_il timestamptz,
  in_pausa boolean not null default false,
  pausa_il timestamptz,
  ultimo_contatto timestamptz
);
insert into jay_stato (id) values (1) on conflict (id) do nothing;
alter table jay_stato enable row level security;
drop policy if exists jay_stato_ceo on jay_stato;
create policy jay_stato_ceo on jay_stato for select to authenticated using ((select sono_ceo()));

-- 3) le conversazioni che Jay segue (le riporta lui: i messaggi privati non passano dalla connessione ufficiale)
create table if not exists jay_conversazioni (
  id uuid primary key default gen_random_uuid(),
  chiave text not null unique,                 -- l'identificativo che usa Jay, per aggiornare la stessa persona
  persona text not null default '',
  azienda text not null default '',
  link text,
  fase text not null default 'connessione'
    check (fase in ('connessione', 'dm', 'risposta', 'obiezione', 'call', 'cliente', 'perso')),
  ultimo_messaggio text not null default '',
  prossimo_passo text not null default '',
  creato_il timestamptz not null default now(),
  aggiornato_il timestamptz not null default now()
);
create index if not exists jay_conversazioni_agg on jay_conversazioni (aggiornato_il desc);
alter table jay_conversazioni enable row level security;
drop policy if exists jay_conv_ceo on jay_conversazioni;
create policy jay_conv_ceo on jay_conversazioni for select to authenticated using ((select sono_ceo()));

-- 4) il diario: quello che Jay dice di aver fatto, imparato, tagliato
create table if not exists jay_diario (
  id uuid primary key default gen_random_uuid(),
  creato_il timestamptz not null default now(),
  tipo text not null default 'fatto' check (tipo in ('fatto', 'imparato', 'taglio', 'raddoppio', 'avviso')),
  testo text not null,
  link text
);
create index if not exists jay_diario_creato on jay_diario (creato_il desc);
alter table jay_diario enable row level security;
drop policy if exists jay_diario_ceo on jay_diario;
create policy jay_diario_ceo on jay_diario for select to authenticated using ((select sono_ceo()));

-- 5) il registro: ogni chiamata di Jay, scritta dalla funzione (non da Jay). Serve a sapere cosa ha fatto davvero.
create table if not exists jay_registro (
  id bigserial primary key,
  creato_il timestamptz not null default now(),
  azione text not null,
  esito text not null,
  dettaglio jsonb not null default '{}'::jsonb
);
create index if not exists jay_registro_creato on jay_registro (creato_il desc);
alter table jay_registro enable row level security;
drop policy if exists jay_registro_ceo on jay_registro;
create policy jay_registro_ceo on jay_registro for select to authenticated using ((select sono_ceo()));

do $$ begin alter publication supabase_realtime add table jay_conversazioni; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table jay_diario; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table jay_stato; exception when duplicate_object then null; end $$;

-- 6) i comandi di Dre dal Desk: nuova chiave (si vede una volta sola), revoca, pausa
create or replace function jay_nuova_chiave() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare k text;
begin
  if not sono_ceo() then raise exception 'solo il ceo'; end if;
  k := 'jay_' || encode(gen_random_bytes(24), 'hex');
  update jay_stato set chiave_impronta = encode(digest(k, 'sha256'), 'hex'), chiave_creata_il = now(),
         autore = coalesce(autore, auth.uid()) where id = 1;
  insert into jay_registro (azione, esito) values ('nuova_chiave', 'ok (da Dre)');
  return k;
end $$;
revoke all on function jay_nuova_chiave() from public, anon;
grant execute on function jay_nuova_chiave() to authenticated;

create or replace function jay_revoca() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not sono_ceo() then raise exception 'solo il ceo'; end if;
  update jay_stato set chiave_impronta = null, chiave_creata_il = null where id = 1;
  insert into jay_registro (azione, esito) values ('revoca', 'ok (da Dre)');
end $$;
revoke all on function jay_revoca() from public, anon;
grant execute on function jay_revoca() to authenticated;

create or replace function jay_pausa(attiva boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not sono_ceo() then raise exception 'solo il ceo'; end if;
  update jay_stato set in_pausa = attiva, pausa_il = case when attiva then now() end where id = 1;
  insert into jay_registro (azione, esito) values (case when attiva then 'pausa' else 'riparti' end, 'ok (da Dre)');
end $$;
revoke all on function jay_pausa(boolean) from public, anon;
grant execute on function jay_pausa(boolean) to authenticated;

-- 7) la pausa vale nel database, non solo nella funzione: un post di Jay non passa a «pubblicato» mentre Jay e' in
-- pausa, chiunque provi a pubblicarlo (linkedin-pubblica salta il post e lo lascia in calendario).
create or replace function jay_rispetta_pausa() returns trigger language plpgsql as $$
begin
  if new.origine = 'jay' and new.stato = 'pubblicato' and old.stato is distinct from 'pubblicato'
     and (select in_pausa from jay_stato where id = 1) then
    raise exception 'Jay e'' in pausa: il post resta in calendario';
  end if;
  return new;
end $$;
drop trigger if exists jay_rispetta_pausa on linkedin_post;
create trigger jay_rispetta_pausa before update on linkedin_post for each row execute function jay_rispetta_pausa();

-- 8) Jay mette un post in calendario. Regole del calendario: un post al giorno; il post di Dre («mio») e quello gia'
-- uscito non si toccano; un automatico non ancora uscito lascia il posto. Senza ora resta «bozza».
create or replace function jay_post(testo text, quando timestamptz, perche text, foto text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s jay_stato; nuovo uuid; occupato linkedin_post;
begin
  select * into s from jay_stato where id = 1;
  if s.in_pausa then return jsonb_build_object('ok', false, 'perche', 'in pausa'); end if;
  if s.autore is null then return jsonb_build_object('ok', false, 'perche', 'nessun profilo collegato a Jay'); end if;
  if btrim(coalesce(testo, '')) = '' then return jsonb_build_object('ok', false, 'perche', 'il post non ha testo'); end if;
  if length(testo) > 3000 then return jsonb_build_object('ok', false, 'perche', 'troppo lungo: LinkedIn accetta 3000 caratteri'); end if;
  if quando is not null then
    if quando < now() + interval '10 minutes' then return jsonb_build_object('ok', false, 'perche', 'l''ora deve essere almeno fra 10 minuti'); end if;
    select * into occupato from linkedin_post
     where autore = s.autore and uscita_il is not null and linkedin_giorno(uscita_il) = linkedin_giorno(quando)
       and stato not in ('scartato', 'errore') limit 1;
    if found then
      if occupato.origine = 'auto' and occupato.stato <> 'pubblicato' then
        update linkedin_post set stato = 'scartato' where id = occupato.id;
      else
        return jsonb_build_object('ok', false, 'perche', 'quel giorno c''e'' gia'' un post (' || occupato.origine || ')', 'occupato', occupato.id);
      end if;
    end if;
  end if;
  insert into linkedin_post (autore, origine, stato, dettato, testo, perche, foto, uscita_il)
    values (s.autore, 'jay', case when quando is null then 'bozza' else 'programmato' end, '', btrim(testo), perche, foto, quando)
    returning id into nuovo;
  return jsonb_build_object('ok', true, 'id', nuovo, 'stato', case when quando is null then 'bozza' else 'programmato' end);
end $$;
revoke all on function jay_post(text, timestamptz, text, text) from public, anon, authenticated;
