-- Schema del sito 1.x com'era prima di trips.sql. Codice e dati qui sono inventati.
do $$ begin create role anon nologin; create role authenticated nologin; create role service_role nologin; exception when duplicate_object then null; end $$;
create schema extensions; create extension pgcrypto schema extensions;
create schema private;
grant usage on schema private to anon, authenticated;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

create table private.settings (id int primary key, key_hash text not null, folder text not null);
create table public.items (col text not null, id text not null, data jsonb not null default '{}', o double precision not null default 0, updated_at timestamptz not null default now(), primary key (col, id));
create table public.votes (col text not null, item text not null, member text not null, primary key (col, item, member));
create table public.photos (id uuid primary key default gen_random_uuid(), path text not null, col text default '', item text default '', label text default '', by text default '', cap text default '', day date default current_date, created_at timestamptz not null default now());
alter table public.items enable row level security; alter table public.votes enable row level security; alter table public.photos enable row level security;
revoke all on public.items, public.votes, public.photos from anon, authenticated;

create function private.ok(k text) returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from private.settings s where s.key_hash = encode(extensions.digest(coalesce(k,''), 'sha256'), 'hex'));
$$;
create function private.guard(k text) returns void language plpgsql stable security definer set search_path to '' as $$
begin if not private.ok(k) then raise exception 'codice non valido' using errcode = '28000'; end if; end $$;
revoke execute on function private.ok(text), private.guard(text) from public;
create function public.check_code(k text) returns boolean language sql stable security definer set search_path to '' as $$ select private.ok(k) $$;
create function public.del_photo(k text, p_id uuid) returns text language plpgsql security definer set search_path to '' as $$
declare pth text;
begin perform private.guard(k); delete from public.photos where id = p_id returning path into pth; return pth; end $$;
create function public.set_photo_cap(k text, p_id uuid, p_cap text) returns void language plpgsql security definer set search_path to '' as $$
begin perform private.guard(k); update public.photos set cap = coalesce(p_cap,'') where id = p_id; end $$;

-- Le sei funzioni che trips.sql riscrive: le definizioni originali stanno nel file di ripristino.
\ir ../rollback/old_functions.sql

insert into private.settings values (1, encode(extensions.digest('prova', 'sha256'), 'hex'), 'cartella');
insert into public.items(col, id, data, o) values
  ('trip', 'info', '{"name":"Viaggio di prova","members":"Anna\nAmico 1\nAmico 2"}', 0),
  ('places', 'p1', '{"name":"Cascata","day":"Giorno 1"}', 1), ('places', 'p2', '{"name":"Lago"}', 2),
  ('costs', 'c1', '{"payer":"Amico 1","split":"Anna\nAmico 1"}', 1), ('tasks', 't1', '{"who":"Amico 1"}', 1);
insert into public.votes values ('ideas', 'i1', 'Amico 1'), ('ideas', 'i1', 'Anna');
insert into public.photos(path, col, item, by) values ('cartella/a.jpg', 'places', 'p1', 'Amico 1');
