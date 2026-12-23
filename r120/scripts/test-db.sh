#!/usr/bin/env bash
# Runs the migration and its tests on a throwaway local Postgres, then a dump and restore. Needs Postgres 15+ (PG_BIN) and touches no real database.
set -euo pipefail
BIN=${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin | tail -1)}; D=$(mktemp -d); HERE=$(cd "$(dirname "$0")/.." && pwd); RUN=()
if [ "$(id -u)" = 0 ]; then chown postgres "$D"; RUN=(runuser -u postgres --); fi
trap '"${RUN[@]}" "$BIN/pg_ctl" -D "$D/db" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$D"' EXIT
cd "$D"; "${RUN[@]}" "$BIN/initdb" -D "$D/db" -U postgres -A trust >/dev/null; "${RUN[@]}" "$BIN/pg_ctl" -D "$D/db" -o "-c listen_addresses= -k $D" -w start >/dev/null
sql() { "$BIN/psql" -h "$D" -U postgres -v ON_ERROR_STOP=1 -qAt "$@"; }
sql -f "$HERE/supabase/tests/stub.sql"; for f in "$HERE"/supabase/migrations/*.sql; do sql -f "$f"; done >/dev/null
sql -c "insert into auth.users values ('cccccccc-0000-0000-0000-000000000003')" -c "insert into r120.measures (id,user_id,day,metric,value,source) select gen_random_uuid(),'cccccccc-0000-0000-0000-000000000003', date '2026-01-01' + g, 'weight', 80, 'manual' from generate_series(1,50) g"
"$BIN/pg_dump" -h "$D" -U postgres -Fc postgres > "$D/b.dump"; sql -c 'create database back'; "$BIN/pg_restore" -h "$D" -U postgres -d back --exit-on-error "$D/b.dump"
[ "$(sql -d back -c 'select count(*) from r120.measures')" = 50 ] && [ "$(sql -d back -c "select count(*) from pg_policies where schemaname='r120'")" = "$(sql -c "select count(*) from pg_policies where schemaname='r120'")" ] && echo 'ok: dump and restore keep rows and policies'
sql -f "$HERE/supabase/tests/isolation.sql" 2>&1 | sed -n 's/.*NOTICE:  //p; /ERROR/p'
