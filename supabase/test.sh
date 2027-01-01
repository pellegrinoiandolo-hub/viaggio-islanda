#!/usr/bin/env bash
# Prova la migrazione dei viaggi e il suo ripristino su un PostgreSQL locale e usa e getta. Dati inventati.
set -euo pipefail; shopt -s nullglob
cd "$(dirname "$0")"
bin=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -1 || true); [ -n "$bin" ] || bin=$(dirname "$(command -v initdb)")
dir=$(mktemp -d); as=(); [ "$(id -u)" = 0 ] && { chown postgres "$dir"; as=(runuser -u postgres --); }
trap '"${as[@]}" "$bin/pg_ctl" -D "$dir/db" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$dir"' EXIT
"${as[@]}" "$bin/initdb" -D "$dir/db" -U postgres -A trust -E UTF8 --locale=C.UTF-8 >/dev/null
"${as[@]}" "$bin/pg_ctl" -D "$dir/db" -o "-k $dir -c listen_addresses=''" -l "$dir/log" -w start >/dev/null
sql() { psql -h "$dir" -U postgres -d "$1" -v ON_ERROR_STOP=1 -qAt "${@:2}" >/dev/null; }

base() { sql "$1" -f tests/base.sql; sed -n '/^-- funzioni 1.x/,/^-- fine funzioni/p' rollback/trips.sql > "$dir/old.sql"; sql "$1" -f "$dir/old.sql"; }
psql -h "$dir" -U postgres -qc 'create database t' -c 'create database r'
base t; sql t -c "create table before_migration as select public.get_state('prova') state"
for f in migrations/*.sql; do sql t -1 -f "$f"; done
sql t -f tests/trips.sql

# Ripristino: torna identico a prima, ma si rifiuta se esistono già altri viaggi
psql -h "$dir" -U postgres -d t -qAt -f rollback/trips.sql >/dev/null 2>"$dir/err" || true # anche senza fermarsi al primo errore non deve cambiare niente
if [ "$(psql -h "$dir" -U postgres -d t -qAtc "select count(distinct trip) > 1 from public.items")" != t ]; then echo 'ERRORE: il ripristino ha unito i viaggi'; exit 1; fi
grep -q 'altri viaggi' "$dir/err"
dump() { pg_dump -h "$dir" -U postgres -d r --schema-only | grep -vE '^\\(un)?restrict'; }
base r; dump > "$dir/a"
for f in migrations/*.sql; do sql r -1 -f "$f"; done
sql r -f rollback/trips.sql; dump > "$dir/b"
diff "$dir/a" "$dir/b"
echo OK
