-- AI CRAFTS: вся база сайта с нуля. Таблицы, права, хранилище файлов.
-- Supabase → SQL Editor → New query → вставить всё → Run. Можно запускать повторно, данные не трогает.
-- Перед запуском впишите в самом низу email, с которым будете входить в /admin.

-- кто может менять сайт
create table if not exists public.admins (email text primary key);
alter table public.admins enable row level security;            -- правил нет: снаружи список не видно
revoke all on public.admins from anon, authenticated;

create or replace function public.is_admin() returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins a where lower(a.email) = lower(auth.jwt() ->> 'email'))
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- работы
create table if not exists public.works (
  id          uuid primary key default gen_random_uuid(),
  type        text not null default 'video' check (type in ('video', 'photo', 'carousel', 'flyer')),
  section     text,
  featured    boolean not null default false,
  title       text not null default '',
  title_en    text,
  description text,
  tools       text,
  task        text,
  task_en     text,
  solution    text,
  solution_en text,
  result      text,
  result_en   text,
  file_url    text,
  poster_url  text,
  slides      jsonb,
  strip       jsonb,                                            -- лента кадров и цвета
  paths       jsonb,                                            -- файлы в хранилище, чтобы удалять вместе с работой
  ratio_w     integer,
  ratio_h     integer,
  sort        integer not null default 0,
  published   boolean not null default true,
  created_at  timestamptz not null default now()
);

-- сайты
create table if not exists public.sites (
  id             uuid primary key default gen_random_uuid(),
  title          text not null default '',
  title_en       text,
  url            text,
  description    text,
  description_en text,
  shot_url       text,
  strip          jsonb,
  paths          jsonb,
  sort           integer not null default 0,
  published      boolean not null default true,
  created_at     timestamptz not null default now()
);

-- тексты, контакты, цвет, порядок разделов: одна строка
create table if not exists public.site_settings (
  id   integer primary key default 1 check (id = 1),
  data jsonb   not null default '{}'::jsonb
);

-- права: посетитель читает опубликованное, админ меняет всё
alter table public.works         enable row level security;
alter table public.sites         enable row level security;
alter table public.site_settings enable row level security;
revoke all on public.works, public.sites, public.site_settings from anon, authenticated;
grant select on public.works, public.sites, public.site_settings to anon, authenticated;
grant insert, update, delete on public.works, public.sites, public.site_settings to authenticated;

drop policy if exists "works public read" on public.works;
create policy "works public read" on public.works for select to anon, authenticated using (published);
drop policy if exists "works admin all" on public.works;
create policy "works admin all" on public.works for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "sites public read" on public.sites;
create policy "sites public read" on public.sites for select to anon, authenticated using (published);
drop policy if exists "sites admin all" on public.sites;
create policy "sites admin all" on public.sites for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "settings public read" on public.site_settings;
create policy "settings public read" on public.site_settings for select to anon, authenticated using (true);
drop policy if exists "settings admin write" on public.site_settings;
create policy "settings admin write" on public.site_settings for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- хранилище: открыто на просмотр, загружает и удаляет только админ, до 50 МБ на файл
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio', 'portfolio', true, 52428800, array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "portfolio admin all" on storage.objects;
create policy "portfolio admin all" on storage.objects for all to authenticated
  using (bucket_id = 'portfolio' and (select public.is_admin())) with check (bucket_id = 'portfolio' and (select public.is_admin()));

-- ваш email для входа в админку. Пользователя с ним создайте в Authentication → Users → Add user
insert into public.admins (email) values ('you@example.com') on conflict do nothing;

notify pgrst, 'reload schema';
