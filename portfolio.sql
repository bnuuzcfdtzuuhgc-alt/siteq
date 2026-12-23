-- AI CRAFTS: новые поля работ и сайтов, тексты и настройки сайта.
-- Supabase → SQL Editor → New query → вставить всё → Run. Можно запускать повторно, данные не трогает.

-- работы
alter table public.works add column if not exists section     text;
alter table public.works add column if not exists featured    boolean not null default false;
alter table public.works add column if not exists title_en    text;
alter table public.works add column if not exists tools       text;
alter table public.works add column if not exists task        text;
alter table public.works add column if not exists solution    text;
alter table public.works add column if not exists result      text;
alter table public.works add column if not exists task_en     text;
alter table public.works add column if not exists solution_en text;
alter table public.works add column if not exists result_en   text;
alter table public.works add column if not exists strip       jsonb;

-- сайты
alter table public.sites add column if not exists title_en       text;
alter table public.sites add column if not exists description_en text;
alter table public.sites add column if not exists strip          jsonb;

-- тексты, контакты, цвет, порядок разделов: одна строка
create table if not exists public.site_settings (
  id   integer primary key default 1 check (id = 1),
  data jsonb   not null default '{}'::jsonb
);
alter table public.site_settings enable row level security;
grant select on public.site_settings to anon, authenticated;
grant insert, update on public.site_settings to authenticated;
drop policy if exists "settings public read" on public.site_settings;
create policy "settings public read" on public.site_settings for select using (true);

-- менять может только админ: проверка та же, что у работ
do $$
declare cond text;
begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'is_admin' and p.pronargs = 0) then
    cond := 'public.is_admin()';
  elsif exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'admins' and column_name = 'email') then
    cond := 'exists (select 1 from public.admins a where lower(a.email) = lower(auth.jwt() ->> ''email''))';
  elsif exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'admins' and column_name = 'user_id') then
    cond := 'exists (select 1 from public.admins a where a.user_id = auth.uid())';
  else
    raise exception 'Не нашёл таблицу admins и функцию is_admin(). Напишите в чат, поправим.';
  end if;
  execute 'drop policy if exists "settings admin write" on public.site_settings';
  execute format('create policy "settings admin write" on public.site_settings for all to authenticated using (%s) with check (%s)', cond, cond);
end $$;

notify pgrst, 'reload schema';
