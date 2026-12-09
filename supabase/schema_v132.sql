-- 9/12/2026: il widget del Sales Desk sul blocco schermo (Scriptable). Una chiave per persona; la legge solo desk-widget.
create table if not exists public.desk_widget (token text primary key default encode(extensions.gen_random_bytes(24), 'hex'), chi text not null, creato_il timestamptz not null default now());
alter table public.desk_widget enable row level security;
-- una chiave nuova per Carlo: insert into public.desk_widget (chi) values ('Carlo') returning token;
