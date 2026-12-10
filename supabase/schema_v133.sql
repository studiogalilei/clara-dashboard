-- v133 (10/12/2026): LA CHAT DEL DESK. Dre: «una parte del menu chiamata Chat, linkata a WhatsApp, con i reminder per me
-- di inviare quelle robe». I messaggi (video prima della call di analisi, promemoria prima della call offerta, scritto a chi
-- non risponde) nascono dai lead del foglio; qui si ricorda solo quali sono gia' partiti, per tutto il team.
-- chiave = id del lead | tipo | data della call (se la call si sposta, il messaggio torna da mandare)
create table if not exists public.desk_chat (
  chiave text primary key,
  inviato_il timestamptz not null default now(),
  da text not null default lower(auth.jwt() ->> 'email')
);
alter table public.desk_chat enable row level security;
drop policy if exists desk_chat_team on public.desk_chat;
create policy desk_chat_team on public.desk_chat for all to authenticated
  using (lower(auth.jwt() ->> 'email') like '%@studiogalilei.com')
  with check (lower(auth.jwt() ->> 'email') like '%@studiogalilei.com');
