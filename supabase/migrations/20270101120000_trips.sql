-- Più viaggi nello stesso database. Il sito 1.x continua a vedere solo islanda-2027: le sue funzioni
-- mantengono nome, parametri e risposta, e chiamano quelle nuove. Ripristino: supabase/rollback/trips.sql
set local lock_timeout = '5s';

alter table public.items add column trip text not null default 'islanda-2027';
alter table public.votes add column trip text not null default 'islanda-2027';
alter table public.photos add column trip text not null default 'islanda-2027';
alter table public.items drop constraint items_pkey, add primary key (trip, col, id);
alter table public.votes drop constraint votes_pkey, add primary key (trip, col, item, member);

create function private.trip_guard(k text, p_trip text) returns void language plpgsql stable security definer set search_path to '' as $$
begin perform private.guard(k);
 if coalesce(p_trip, '') !~ '^[a-z0-9-]{1,40}$' then raise exception 'viaggio non valido' using errcode = '22023'; end if;
end $$;
revoke execute on function private.trip_guard(text, text) from public;

create function public.trips(k text) returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin perform private.guard(k);
 return coalesce((select jsonb_agg(jsonb_build_object('trip', trip, 'data', data) order by trip) from public.items where col = 'trip' and id = 'info'), '[]'::jsonb);
end $$;

create function public.trip_state(k text, p_trip text) returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin perform private.trip_guard(k, p_trip);
 return jsonb_build_object(
  'items', coalesce((select jsonb_agg(jsonb_build_object('col',col,'id',id,'o',o,'data',data) order by col, o) from public.items where trip = p_trip), '[]'::jsonb),
  'votes', coalesce((select jsonb_agg(to_jsonb(v) - 'trip') from public.votes v where trip = p_trip), '[]'::jsonb),
  'photos', coalesce((select jsonb_agg(to_jsonb(p) - 'trip' order by p.created_at desc) from public.photos p where trip = p_trip), '[]'::jsonb));
end $$;

create function public.trip_put(k text, p_trip text, p_col text, p_id text, p_patch jsonb, p_o double precision default null) returns void language plpgsql security definer set search_path to '' as $$
begin perform private.trip_guard(k, p_trip);
 insert into public.items(trip, col, id, data, o) values (p_trip, p_col, p_id, coalesce(p_patch,'{}'::jsonb), coalesce(p_o, 0))
 on conflict (trip, col, id) do update set data = public.items.data || coalesce(excluded.data,'{}'::jsonb),
   o = coalesce(p_o, public.items.o), updated_at = now();
end $$;

create function public.trip_del(k text, p_trip text, p_col text, p_id text) returns void language plpgsql security definer set search_path to '' as $$
begin perform private.trip_guard(k, p_trip);
 delete from public.items where trip = p_trip and col = p_col and id = p_id;
 delete from public.votes where trip = p_trip and col = p_col and item = p_id;
end $$;

create function public.trip_vote(k text, p_trip text, p_col text, p_item text, p_member text, p_on boolean) returns void language plpgsql security definer set search_path to '' as $$
begin perform private.trip_guard(k, p_trip);
 if p_on then insert into public.votes(trip, col, item, member) values (p_trip, p_col, p_item, p_member) on conflict do nothing;
 else delete from public.votes where trip = p_trip and col = p_col and item = p_item and member = p_member; end if;
end $$;

create function public.trip_photo(k text, p_trip text, p_path text, p_col text, p_item text, p_label text, p_by text) returns uuid language plpgsql security definer set search_path to '' as $$
declare nid uuid;
begin perform private.trip_guard(k, p_trip);
 insert into public.photos(trip, path, col, item, label, by) values (p_trip, p_path, coalesce(p_col,''), coalesce(p_item,''), coalesce(p_label,''), coalesce(p_by,'')) returning id into nid;
 return nid;
end $$;

-- Chi entra prende il posto del primo segnaposto "Amico N" di quel viaggio, con voti, foto, spese e compiti
create function public.trip_join(k text, p_trip text, p_name text) returns text language plpgsql security definer set search_path to '' as $$
declare
  nm text := btrim(coalesce(p_name, ''));
  arr text[]; found_name text; ph text;
begin
  perform private.trip_guard(k, p_trip);
  if nm = '' then return ''; end if;

  select array(select btrim(x) from unnest(string_to_array(coalesce(data->>'members', ''), E'\n')) x where btrim(x) <> '')
    into arr from public.items where trip = p_trip and col = 'trip' and id = 'info' for update;
  if not found then
    insert into public.items(trip, col, id, data, o) values (p_trip, 'trip', 'info', jsonb_build_object('members', nm), 0);
    return nm;
  end if;

  select m into found_name from unnest(arr) m where lower(m) = lower(nm) limit 1;
  if found_name is not null then return found_name; end if;

  select m into ph from unnest(arr) m where m ~* '^amico\s*[0-9]+$' limit 1;
  if ph is null then
    arr := arr || nm;
  else
    arr := array_replace(arr, ph, nm);
    update public.votes set member = nm where trip = p_trip and member = ph;
    update public.photos set by = nm where trip = p_trip and by = ph;
    update public.items set data = jsonb_set(data, '{payer}', to_jsonb(nm)) where trip = p_trip and data->>'payer' = ph;
    update public.items set data = jsonb_set(data, '{who}', to_jsonb(nm)) where trip = p_trip and data->>'who' = ph;
    update public.items set data = jsonb_set(data, '{by}', to_jsonb(nm)) where trip = p_trip and data->>'by' = ph;
    update public.items set data = jsonb_set(data, '{split}', to_jsonb(array_to_string(array_replace(string_to_array(data->>'split', E'\n'), ph, nm), E'\n')))
      where trip = p_trip and ph = any(string_to_array(coalesce(data->>'split', ''), E'\n'));
  end if;

  update public.items set data = jsonb_set(data, '{members}', to_jsonb(array_to_string(arr, E'\n'))), updated_at = now()
    where trip = p_trip and col = 'trip' and id = 'info';
  return nm;
end $$;

-- Le funzioni del sito 1.x
create or replace function public.get_state(k text) returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin return public.trip_state(k, 'islanda-2027'); end $$;
create or replace function public.put_item(k text, p_col text, p_id text, p_patch jsonb, p_o double precision default null) returns void language plpgsql security definer set search_path to '' as $$
begin perform public.trip_put(k, 'islanda-2027', p_col, p_id, p_patch, p_o); end $$;
create or replace function public.del_item(k text, p_col text, p_id text) returns void language plpgsql security definer set search_path to '' as $$
begin perform public.trip_del(k, 'islanda-2027', p_col, p_id); end $$;
create or replace function public.set_vote(k text, p_col text, p_item text, p_member text, p_on boolean) returns void language plpgsql security definer set search_path to '' as $$
begin perform public.trip_vote(k, 'islanda-2027', p_col, p_item, p_member, p_on); end $$;
create or replace function public.add_photo(k text, p_path text, p_col text, p_item text, p_label text, p_by text) returns uuid language plpgsql security definer set search_path to '' as $$
begin return public.trip_photo(k, 'islanda-2027', p_path, p_col, p_item, p_label, p_by); end $$;
create or replace function public.join_member(k text, p_name text) returns text language plpgsql security definer set search_path to '' as $$
begin return public.trip_join(k, 'islanda-2027', p_name); end $$;

do $$ declare f regprocedure; begin
  for f in select p.oid from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('trips','trip_state','trip_put','trip_del','trip_vote','trip_photo','trip_join') loop
    execute format('revoke execute on function %s from public', f);
    execute format('grant execute on function %s to anon, authenticated, service_role', f);
  end loop;
end $$;

notify pgrst, 'reload schema';
