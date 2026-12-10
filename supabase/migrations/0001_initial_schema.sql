-- FOX FLIX: schema inicial. Execute no SQL Editor do projeto Supabase.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'member' check (role in ('member','admin')),
  active boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.movies (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  synopsis text not null default '',
  genre text not null default 'Drama',
  year integer,
  duration_minutes integer,
  poster_url text,
  backdrop_url text,
  cloudflare_video_id text,
  featured boolean not null default false,
  published boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists movies_published_created_idx on public.movies(published, created_at desc);
create index if not exists movies_genre_idx on public.movies(genre);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles(id,email,role,active)
  values(new.id,new.email,'member',false)
  on conflict (id) do update set email=excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.is_active_member()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists(select 1 from public.profiles p where p.id = auth.uid() and p.active = true);
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists(select 1 from public.profiles p where p.id = auth.uid() and p.active = true and p.role = 'admin');
$$;

alter table public.profiles enable row level security;
alter table public.movies enable row level security;

create policy "members read own profile" on public.profiles
for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "admins update profiles" on public.profiles
for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "active members read published movies" on public.movies
for select to authenticated using (public.is_active_member() and published = true);
create policy "admins manage movies" on public.movies
for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select on public.movies to authenticated;
grant select, update on public.profiles to authenticated;
grant execute on function public.is_active_member() to authenticated;
grant execute on function public.is_admin() to authenticated;

-- Depois de criar sua conta pelo Supabase Auth, torne-a administradora:
-- update public.profiles set role='admin', active=true where email='SEU_EMAIL';
-- Para autorizar um membro:
-- update public.profiles set active=true where email='EMAIL_DO_MEMBRO';