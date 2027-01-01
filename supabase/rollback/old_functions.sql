-- Le funzioni del sito 1.x prima dei viaggi multipli. Lette dal database il 1 gennaio 2027.
create or replace function public.get_state(k text) returns jsonb language plpgsql stable security definer set search_path to '' as $function$
begin perform private.guard(k);
 return jsonb_build_object(
  'items', coalesce((select jsonb_agg(jsonb_build_object('col',col,'id',id,'o',o,'data',data) order by col, o) from public.items), '[]'::jsonb),
  'votes', coalesce((select jsonb_agg(to_jsonb(v)) from public.votes v), '[]'::jsonb),
  'photos', coalesce((select jsonb_agg(to_jsonb(p) order by p.created_at desc) from public.photos p), '[]'::jsonb));
end $function$;

create or replace function public.put_item(k text, p_col text, p_id text, p_patch jsonb, p_o double precision default null) returns void language plpgsql security definer set search_path to '' as $function$
begin perform private.guard(k);
 insert into public.items(col, id, data, o) values (p_col, p_id, coalesce(p_patch,'{}'::jsonb), coalesce(p_o, 0))
 on conflict (col, id) do update set data = public.items.data || coalesce(excluded.data,'{}'::jsonb),
   o = coalesce(p_o, public.items.o), updated_at = now();
end $function$;

create or replace function public.del_item(k text, p_col text, p_id text) returns void language plpgsql security definer set search_path to '' as $function$
begin perform private.guard(k);
 delete from public.items where col = p_col and id = p_id;
 delete from public.votes where col = p_col and item = p_id;
end $function$;

create or replace function public.set_vote(k text, p_col text, p_item text, p_member text, p_on boolean) returns void language plpgsql security definer set search_path to '' as $function$
begin perform private.guard(k);
 if p_on then insert into public.votes values (p_col, p_item, p_member) on conflict do nothing;
 else delete from public.votes where col = p_col and item = p_item and member = p_member; end if;
end $function$;

create or replace function public.add_photo(k text, p_path text, p_col text, p_item text, p_label text, p_by text) returns uuid language plpgsql security definer set search_path to '' as $function$
declare nid uuid;
begin perform private.guard(k);
 insert into public.photos(path, col, item, label, by) values (p_path, coalesce(p_col,''), coalesce(p_item,''), coalesce(p_label,''), coalesce(p_by,'')) returning id into nid;
 return nid;
end $function$;

create or replace function public.join_member(k text, p_name text) returns text language plpgsql security definer set search_path to '' as $function$
declare
  nm text := btrim(coalesce(p_name, ''));
  arr text[]; found_name text; ph text;
begin
  perform private.guard(k);
  if nm = '' then return ''; end if;

  select array(select btrim(x) from unnest(string_to_array(coalesce(data->>'members', ''), E'\n')) x where btrim(x) <> '')
    into arr from public.items where col = 'trip' and id = 'info' for update;
  if not found then
    insert into public.items(col, id, data, o) values ('trip', 'info', jsonb_build_object('members', nm), 0);
    return nm;
  end if;

  select m into found_name from unnest(arr) m where lower(m) = lower(nm) limit 1;
  if found_name is not null then return found_name; end if;

  select m into ph from unnest(arr) m where m ~* '^amico\s*[0-9]+$' limit 1;
  if ph is null then
    arr := arr || nm;
  else
    arr := array_replace(arr, ph, nm);
    update public.votes set member = nm where member = ph;
    update public.photos set by = nm where by = ph;
    update public.items set data = jsonb_set(data, '{payer}', to_jsonb(nm)) where data->>'payer' = ph;
    update public.items set data = jsonb_set(data, '{who}', to_jsonb(nm)) where data->>'who' = ph;
    update public.items set data = jsonb_set(data, '{by}', to_jsonb(nm)) where data->>'by' = ph;
    update public.items set data = jsonb_set(data, '{split}', to_jsonb(array_to_string(array_replace(string_to_array(data->>'split', E'\n'), ph, nm), E'\n')))
      where ph = any(string_to_array(coalesce(data->>'split', ''), E'\n'));
  end if;

  update public.items set data = jsonb_set(data, '{members}', to_jsonb(array_to_string(arr, E'\n'))), updated_at = now()
    where col = 'trip' and id = 'info';
  return nm;
end $function$;
