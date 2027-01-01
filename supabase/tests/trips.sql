-- Gira dopo la migrazione, come ruolo anon per le chiamate e come proprietario per guardare le tabelle.
\set ON_ERROR_STOP 1
do $$ begin
  assert (select state from before_migration) = public.get_state('prova'), 'get_state è cambiata con la migrazione';
  assert (select array_agg(data order by o) from public.items where trip = 'islanda-2027' and col = 'places') is not null, 'le voci vecchie non sono nel viaggio Islanda';
end $$;

-- Il sito vecchio scrive solo su Islanda, e due viaggi possono avere lo stesso (col, id)
set role anon;
select public.trip_put('prova', 'lisbona', 'trip', 'info', '{"name":"Lisbona","members":"Amico 1\nAmico 2"}', 0);
select public.trip_put('prova', 'lisbona', 'places', 'p1', '{"name":"Torre"}', 7);
select public.trip_put('prova', 'lisbona', 'costs', 'c1', '{"payer":"Amico 1","split":"Amico 1"}');
select public.trip_vote('prova', 'lisbona', 'ideas', 'i1', 'Amico 1', true);
select public.trip_vote('prova', 'lisbona', 'places', 'p1', 'Anna', true);
select public.trip_photo('prova', 'lisbona', 'cartella/b.jpg', 'places', 'p1', '', 'Amico 1');
do $$ begin
  assert public.get_state('prova') -> 'items' @> '[{"id":"p1","data":{"name":"Cascata"}}]', 'il viaggio nuovo ha toccato Islanda';
  assert jsonb_array_length(public.get_state('prova') -> 'items') = 5, 'get_state mostra voci di un altro viaggio';
  assert jsonb_array_length(public.get_state('prova') -> 'votes') = 2, 'get_state mostra voti di un altro viaggio';
  assert jsonb_array_length(public.get_state('prova') -> 'photos') = 1, 'get_state mostra foto di un altro viaggio';
  assert public.trip_state('prova', 'lisbona') -> 'items' @> '[{"col":"places","id":"p1","o":7,"data":{"name":"Torre"}}]', 'trip_state non legge il viaggio nuovo';
  assert public.trip_state('prova', 'islanda-2027') = public.get_state('prova'), 'trip_state e get_state diverse su Islanda';
  assert jsonb_path_query_array(public.trips('prova'), '$[*].trip') = '["islanda-2027","lisbona"]', 'elenco dei viaggi sbagliato';
  assert public.trips('prova') #>> '{1,data,name}' = 'Lisbona', 'trips senza i dati generali';
  assert public.trip_state('prova', 'vuoto') = '{"items":[],"votes":[],"photos":[]}', 'un viaggio mai scritto deve essere vuoto';
end $$;

select public.put_item('prova', 'places', 'p1', '{"note":"bella"}');
select public.trip_put('prova', 'lisbona', 'places', 'p1', '{"at":"10:00"}');
select public.set_vote('prova', 'ideas', 'i1', 'Anna', false);
select public.set_vote('prova', 'ideas', 'i2', 'Anna', true);
do $$ begin
  assert public.get_state('prova') -> 'items' @> '[{"id":"p1","o":1,"data":{"name":"Cascata","note":"bella"}}]', 'put_item non unisce o cambia ordine';
  assert public.trip_state('prova', 'lisbona') -> 'items' @> '[{"id":"p1","o":7,"data":{"name":"Torre","at":"10:00"}}]', 'trip_put non unisce o cambia ordine';
  assert public.get_state('prova') -> 'votes' = '[{"col":"ideas","item":"i1","member":"Amico 1"},{"col":"ideas","item":"i2","member":"Anna"}]', 'set_vote';
  assert jsonb_array_length(public.trip_state('prova', 'lisbona') -> 'votes') = 2, 'set_vote ha toccato un altro viaggio';
end $$;

-- Lo stesso voto in due viaggi: toglierlo da uno lo lascia nell'altro
select public.trip_vote('prova', 'lisbona', 'ideas', 'i1', 'Amico 1', false);
do $$ begin
  assert public.get_state('prova') -> 'votes' @> '[{"item":"i1","member":"Amico 1"}]', 'trip_vote ha tolto il voto da Islanda';
  assert not public.trip_state('prova', 'lisbona') -> 'votes' @> '[{"item":"i1"}]', 'trip_vote non toglie';
end $$;
select public.put_item('prova', 'ideas', 'i1', '{"by":"Amico 1"}');
select public.trip_put('prova', 'lisbona', 'ideas', 'i1', '{"by":"Amico 1"}');

-- Chi entra prende il segnaposto del suo viaggio soltanto
do $$ begin
  assert public.trip_join('prova', 'lisbona', ' Bea ') = 'Bea', 'trip_join';
  assert public.trip_join('prova', 'lisbona', 'bea') = 'Bea', 'trip_join non riconosce il nome';
  assert public.trip_state('prova', 'lisbona') -> 'items' @> '[{"id":"c1","data":{"payer":"Bea","split":"Bea"}}]', 'trip_join non passa le spese';
  assert public.trip_state('prova', 'lisbona') #>> '{photos,0,by}' = 'Bea', 'trip_join non passa le foto';
  assert public.get_state('prova') -> 'items' @> '[{"id":"c1","data":{"payer":"Amico 1","split":"Anna\nAmico 1"}},{"id":"t1","data":{"who":"Amico 1"}}]', 'trip_join ha toccato Islanda';
  assert public.trip_state('prova', 'lisbona') -> 'items' @> '[{"id":"i1","data":{"by":"Bea"}}]', 'trip_join non passa le idee';
  assert public.get_state('prova') -> 'items' @> '[{"id":"i1","data":{"by":"Amico 1"}}]', 'trip_join ha toccato le idee di Islanda';
  assert public.get_state('prova') #>> '{photos,0,by}' = 'Amico 1', 'trip_join ha toccato le foto di Islanda';
  assert public.get_state('prova') -> 'votes' @> '[{"member":"Amico 1"}]', 'trip_join ha toccato i voti di Islanda';
  assert public.join_member('prova', 'Carlo') = 'Carlo', 'join_member';
  assert public.get_state('prova') -> 'items' @> '[{"id":"info","data":{"members":"Anna\nCarlo\nAmico 2"}},{"id":"t1","data":{"who":"Carlo"}}]', 'join_member';
  assert public.trip_state('prova', 'lisbona') -> 'items' @> '[{"id":"info","data":{"members":"Bea\nAmico 2"}}]', 'join_member ha toccato un altro viaggio';
  assert public.trip_join('prova', 'nuovo', 'Dino') = 'Dino', 'trip_join su un viaggio senza dati generali';
  assert public.trip_join('prova', 'nuovo', '  ') = '', 'nome vuoto';
end $$;

select public.del_item('prova', 'places', 'p1');
do $$ begin
  assert not public.get_state('prova') -> 'items' @> '[{"id":"p1"}]', 'del_item';
  assert public.trip_state('prova', 'lisbona') -> 'items' @> '[{"id":"p1"}]', 'del_item ha eliminato dal viaggio sbagliato';
  assert public.trip_state('prova', 'lisbona') -> 'votes' @> '[{"item":"p1"}]', 'del_item ha eliminato voti di un altro viaggio';
end $$;
select public.trip_del('prova', 'lisbona', 'places', 'p1');
do $$ begin
  assert not public.trip_state('prova', 'lisbona') -> 'items' @> '[{"id":"p1"}]', 'trip_del';
  assert not public.trip_state('prova', 'lisbona') -> 'votes' @> '[{"item":"p1"}]', 'trip_del lascia i voti';
  assert public.add_photo('prova', 'cartella/c.jpg', null, null, null, null) is not null, 'add_photo';
  assert jsonb_array_length(public.get_state('prova') -> 'photos') = 2, 'add_photo fuori da Islanda';
end $$;

-- Sezioni create dal gruppo: stessa sezione e stessa voce in due viaggi, con voti e foto, restano separate
select public.put_item('prova', 'x-prova', 'v1', '{"name":"Terme"}');
select public.set_vote('prova', 'x-prova', 'v1', 'Anna', true);
select public.trip_put('prova', 'lisbona', 'x-prova', 'v1', '{"name":"Fado"}');
select public.trip_photo('prova', 'lisbona', 'cartella/x.jpg', 'x-prova', 'v1', '', 'Anna');
do $$ begin
  assert public.get_state('prova') -> 'items' @> '[{"col":"x-prova","id":"v1","data":{"name":"Terme"}}]', 'x-prova: voce di Islanda';
  assert not public.get_state('prova') -> 'items' @> '[{"data":{"name":"Fado"}}]', 'x-prova: il sito 1.x vede un altro viaggio';
  assert not public.get_state('prova') -> 'photos' @> '[{"path":"cartella/x.jpg"}]', 'x-prova: foto di un altro viaggio';
  assert not public.trip_state('prova', 'lisbona') -> 'votes' @> '[{"col":"x-prova"}]', 'x-prova: voti di un altro viaggio';
end $$;
select public.trip_del('prova', 'lisbona', 'x-prova', 'v1');
do $$ begin
  assert public.get_state('prova') -> 'votes' @> '[{"col":"x-prova","item":"v1","member":"Anna"}]', 'x-prova: eliminare in un viaggio tocca l''altro';
end $$;

-- Codice sbagliato o mancante: nessuna funzione risponde. Nome del viaggio non valido: 22023
do $$ declare q text; code text; bad text; begin
  foreach q in array array[
    $q$select public.trips(%L)$q$, $q$select public.trip_state(%L,'lisbona')$q$, $q$select public.trip_put(%L,'lisbona','a','b','{}')$q$,
    $q$select public.trip_del(%L,'lisbona','a','b')$q$, $q$select public.trip_vote(%L,'lisbona','a','b','c',true)$q$,
    $q$select public.trip_photo(%L,'lisbona','p','','','','')$q$, $q$select public.trip_join(%L,'lisbona','x')$q$, $q$select public.get_state(%L)$q$,
    $q$select public.put_item(%L,'a','b','{}')$q$, $q$select public.del_item(%L,'a','b')$q$, $q$select public.set_vote(%L,'a','b','c',true)$q$,
    $q$select public.add_photo(%L,'p','','','','')$q$, $q$select public.join_member(%L,'x')$q$] loop
    foreach bad in array array['sbagliato', null] loop
      code := 'nessun errore';
      begin execute format(q, bad); exception when others then code := sqlstate; end;
      assert code = '28000', q || ' con codice sbagliato: ' || code;
    end loop;
  end loop;
  foreach q in array array[$q$select public.trip_state('prova',%L)$q$, $q$select public.trip_put('prova',%L,'a','b','{}')$q$, $q$select public.trip_del('prova',%L,'a','b')$q$,
    $q$select public.trip_vote('prova',%L,'a','b','c',true)$q$, $q$select public.trip_photo('prova',%L,'p','','','','')$q$, $q$select public.trip_join('prova',%L,'x')$q$] loop
    foreach bad in array array['A b', '', null, E'ok\n', repeat('a', 41)] loop
      code := 'nessun errore';
      begin execute format(q, bad); exception when others then code := sqlstate; end;
      assert code = '22023', q || ' con viaggio non valido: ' || code;
    end loop;
  end loop;
  foreach q in array array['select * from public.items', 'select * from public.votes', 'select * from public.photos', 'select * from private.settings',
    $q$select private.trip_guard('prova','lisbona')$q$, $q$select private.guard('prova')$q$] loop
    code := 'nessun errore';
    begin execute q; exception when others then code := sqlstate; end;
    assert code = '42501', q || ' permesso ad anon: ' || code;
  end loop;
end $$;
reset role;
