-- Torna al database del sito 1.x. Si ferma, senza cambiare niente, se esistono altri viaggi: andrebbero persi.
do $$ begin
  if exists (select 1 from public.items where trip <> 'islanda-2027') or exists (select 1 from public.votes where trip <> 'islanda-2027')
    or exists (select 1 from public.photos where trip <> 'islanda-2027') then raise exception 'ci sono altri viaggi: salvarli prima'; end if;
end $$;
\ir old_functions.sql
drop function public.trips(text), public.trip_state(text, text), public.trip_put(text, text, text, text, jsonb, double precision), public.trip_del(text, text, text, text),
  public.trip_vote(text, text, text, text, text, boolean), public.trip_photo(text, text, text, text, text, text, text), public.trip_join(text, text, text), private.trip_guard(text, text);
alter table public.items drop constraint items_pkey, add primary key (col, id), drop column trip;
alter table public.votes drop constraint votes_pkey, add primary key (col, item, member), drop column trip;
alter table public.photos drop column trip;
