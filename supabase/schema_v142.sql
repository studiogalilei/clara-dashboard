-- v142 (23/12/2026): IL CALENDARIO SI LEGGE DA SOLO. Dre: «ogni prenotazione collegata al desk e al mio Google Calendar».
-- La funzione desk-calendario gira ogni 5 minuti: `viste` e' la fotografia dell'ultimo giro (per sapere cosa e' cambiato).
alter table public.desk_calendario add column if not exists viste jsonb;
alter table public.desk_calendario add column if not exists giro_il timestamptz not null default 'epoch';

-- il permesso usa e getta con cui la funzione si fa riconoscere dallo script del calendario
create table if not exists public.desk_biglietti (id uuid primary key default gen_random_uuid(), creato timestamptz not null default now());
alter table public.desk_biglietti enable row level security;
revoke all on public.desk_biglietti from anon, authenticated;

-- prenotata, spostata, annullata: le scrive desk-calendario, le manda desk-avvisi
create table if not exists public.desk_novita (
  chiave text primary key, tipo text not null, lead text not null default '', nome text not null default '', testo text not null,
  creato timestamptz not null default now(), mandata_il timestamptz
);
alter table public.desk_novita enable row level security;
revoke all on public.desk_novita from anon, authenticated;

select cron.schedule('desk_calendario', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://tqssfcuzezlczfceqsmk.supabase.co/functions/v1/desk-calendario',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 100000)
$$);
