-- Finance OS — esquema do backend (rode no SQL Editor do Supabase)
-- Uma tabela guarda todos os registros do usuário como JSON, por "kind".
-- RLS garante que cada pessoa só acessa os próprios dados.

create extension if not exists pgcrypto;

create table if not exists public.fos_items (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind       text not null check (kind in ('accounts','incomes','transactions','debts','settings','clients')),
  data       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists fos_items_user_kind_idx on public.fos_items (user_id, kind);

alter table public.fos_items enable row level security;

drop policy if exists "fos own select" on public.fos_items;
drop policy if exists "fos own insert" on public.fos_items;
drop policy if exists "fos own update" on public.fos_items;
drop policy if exists "fos own delete" on public.fos_items;

create policy "fos own select" on public.fos_items
  for select using (auth.uid() = user_id);

create policy "fos own insert" on public.fos_items
  for insert with check (auth.uid() = user_id);

create policy "fos own update" on public.fos_items
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "fos own delete" on public.fos_items
  for delete using (auth.uid() = user_id);

-- Permissões de tabela para o papel do usuário logado (anon fica sem acesso).
grant select, insert, update, delete on table public.fos_items to authenticated;

-- Realtime: publica as mudanças da tabela (o RLS continua filtrando por usuário).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'fos_items'
  ) then
    alter publication supabase_realtime add table public.fos_items;
  end if;
end $$;

-- Se a tabela já existia, atualize a restrição de "kind" para aceitar 'clients'.
alter table public.fos_items drop constraint if exists fos_items_kind_check;
alter table public.fos_items add constraint fos_items_kind_check
  check (kind in ('accounts','incomes','transactions','debts','settings','clients'));
