-- R120: schema prepared for optional sync. Nothing in the app connects to it yet.
-- Every row belongs to one user, every foreign key carries that user, and every table is closed unless a policy opens it.
create schema if not exists r120;
revoke all on schema r120 from public, anon;
grant usage on schema r120 to authenticated;

create function r120.touch() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.user_id is distinct from old.user_id then raise exception 'ownership cannot change'; end if;
  -- last write wins by the device's own time: an older copy arriving late changes nothing
  if new.updated_at < old.updated_at then return null; end if;
  new.version := old.version + 1; new.synced_at := now(); return new;
end $$;

create table r120.settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade, body jsonb not null default '{}', version int not null default 1,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), synced_at timestamptz not null default now(),
  -- confidential restrictions stay on the device
  constraint no_restrictions check (not body ?| array['restrictions', 'restrictionNote'])
);
-- columns shared by every other table
create function r120.make(name text, cols text) returns void language plpgsql set search_path = '' as $$
begin
  execute format('create table r120.%I (id uuid not null, user_id uuid not null default auth.uid() references auth.users on delete cascade, %s, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), synced_at timestamptz not null default now(), deleted_at timestamptz, version int not null default 1, primary key (user_id, id))', name, cols);
end $$;
select r120.make('days', $c$day date not null, status text check (status in ('complete','partial','rest','missed','upcoming','paused','open')), rest boolean not null default false, note text not null default '', energy smallint check (energy between 1 and 5), soreness smallint check (soreness between 1 and 5), stress smallint check (stress between 1 and 5), mood smallint check (mood between 1 and 5), assessment text check (assessment in ('done','deferred')), reason text, moved_to date, unique (user_id, day)$c$);
select r120.make('templates', $c$name_ar text not null, name_en text not null, mode text not null check (mode in ('rounds','emom','amrap','intervals','circuit','sets')), rounds int not null check (rounds between 1 and 60), work int not null default 0, rest int not null default 0, cap int not null default 0, steps jsonb not null$c$);
select r120.make('sessions', $c$day date not null, type text not null check (type in ('main','class','post','skill','assessment')), template text, name text not null default '', mode text not null, started_at timestamptz not null, ended_at timestamptz, paused_ms bigint not null default 0 check (paused_ms >= 0), done boolean not null default false, rpe smallint check (rpe between 1 and 10), note text not null default '', check (ended_at is null or ended_at >= started_at)$c$);
-- unique (session, index) is the idempotency key: a round sent twice from a phone that came back online is stored once
select r120.make('rounds', $c$session_id uuid not null, day date not null, ex text not null, index int not null check (index >= 0), counting text not null check (counting in ('reps','time','jumps','distance')), value numeric not null check (value >= 0), load numeric not null default 0 check (load >= 0), implements smallint not null default 1 check (implements in (1,2)), assist numeric not null default 0 check (assist >= 0), band text not null default '', sides smallint not null default 1 check (sides in (1,2)), seconds int not null default 0, rpe smallint, quality smallint check (quality between 0 and 100), elapsed int not null default 0, best numeric, catches int, note text not null default '', unique (user_id, session_id, index), foreign key (user_id, session_id) references r120.sessions (user_id, id) on delete cascade$c$);
select r120.make('measures', $c$day date not null, metric text not null, value numeric not null, unit text not null default '', source text not null, estimate boolean not null default false, note text not null default '', unique (user_id, metric, day, source)$c$);
select r120.make('sleeps', $c$day date not null, nap boolean not null default false, started_at timestamptz not null, ended_at timestamptz not null, segments jsonb not null default '[]', source text not null, asleep int not null check (asleep >= 0), awakenings int, awake int, check (ended_at >= started_at), unique (user_id, source, started_at)$c$);
-- files live in private storage under <user id>/<kind>/<id>; the row only holds the path
select r120.make('photos', $c$day date not null, pose text not null check (pose in ('face','front','side','back','flex')), path text not null, w int not null default 0, h int not null default 0, hidden boolean not null default false, unique (user_id, day, pose), check (split_part(path, '/', 1) = user_id::text)$c$);
select r120.make('clips', $c$day date not null, drill text not null, path text, seconds numeric not null default 0, reps int not null default 0, clean int not null default 0, held numeric not null default 0, marks jsonb not null default '[]', track jsonb not null default '[]', approved boolean not null default false, session_id uuid, foreign key (user_id, session_id) references r120.sessions (user_id, id), check (path is null or split_part(path, '/', 1) = user_id::text)$c$);
select r120.make('journals', $c$day date not null, path text, seconds int not null default 0, text text not null default '', tags text[] not null default '{}', session_id uuid, excerpt text not null default '', approved boolean not null default false, transcript text not null default 'none', foreign key (user_id, session_id) references r120.sessions (user_id, id), check (path is null or split_part(path, '/', 1) = user_id::text)$c$);
select r120.make('habits', $c$name_ar text not null, name_en text not null, cadence text not null check (cadence in ('daily','weekly','days')), days smallint[] not null default '{}', goal numeric not null check (goal > 0), unit text not null default '', private boolean not null default false, archived boolean not null default false, sort int not null default 0$c$);
select r120.make('habit_logs', $c$habit_id uuid not null, day date not null, value numeric not null, note text not null default '', unique (user_id, habit_id, day), foreign key (user_id, habit_id) references r120.habits (user_id, id) on delete cascade$c$);
select r120.make('meals', $c$day date not null, time time not null, name text not null, protein numeric, kcal numeric, carbs numeric, fat numeric, fiber numeric, hunger smallint, comfort smallint, tolerance text not null default '', estimate boolean not null default false, confirmed boolean not null default true, favorite boolean not null default false, barcode text not null default ''$c$);
select r120.make('experiments', $c$title text not null, hypothesis text not null, variable text not null, metric text not null, unit text not null default '', better text not null check (better in ('up','down')), start date not null, baseline_days int not null check (baseline_days > 0), trial_days int not null check (trial_days > 0), min_n int not null, confounders text not null default '', decision text check (decision in ('adopt','repeat','stop'))$c$);
select r120.make('experiment_logs', $c$experiment_id uuid not null, day date not null, value numeric not null, applied boolean not null, note text not null default '', unique (user_id, experiment_id, day), foreign key (user_id, experiment_id) references r120.experiments (user_id, id) on delete cascade$c$);
select r120.make('content', $c$day date not null, kind text not null check (kind in ('kettlebell','rope','bar','comedy','other')), title text not null, clip_id uuid, duration numeric not null default 0, result text not null default '', record boolean not null default false, quality smallint not null default 3, tags text[] not null default '{}', notes text not null default '', state text not null check (state in ('recorded','review','selected','editing','ready','scheduled','published','archived')), scheduled date, caption text not null default '', destination text not null default '', approved_at timestamptz, foreign key (user_id, clip_id) references r120.clips (user_id, id), check (state <> 'published' or (approved_at is not null and destination <> '')), check (state <> 'scheduled' or scheduled is not null)$c$);
select r120.make('scenes', $c$chapter smallint not null check (chapter between 1 and 4), sort numeric not null, kind text not null check (kind in ('photo','clip','journal','chart','text')), ref uuid, day date not null, text text not null default '', revoked boolean not null default false, hide_numbers boolean not null default false, trailer boolean not null default false$c$);
select r120.make('rewards', $c$title text not null, level int not null check (level > 0), claimed_at timestamptz$c$);
drop function r120.make(text, text);

-- Who did what, never with values: table, row id, action and time only.
create table r120.audit (id bigint generated always as identity primary key, user_id uuid not null, table_name text not null, row_id uuid, action text not null, at timestamptz not null default now());
create index on r120.audit (user_id, at desc);
create function r120.log() returns trigger language plpgsql security definer set search_path = '' as $$
declare r jsonb := to_jsonb(coalesce(new, old));
begin
  -- the account itself may be going away; its trail goes with it
  if exists (select 1 from auth.users u where u.id = (r->>'user_id')::uuid) then insert into r120.audit (user_id, table_name, row_id, action) values ((r->>'user_id')::uuid, tg_table_name, (r->>'id')::uuid, lower(tg_op)); end if;
  return null;
end $$;
alter table r120.audit add foreign key (user_id) references auth.users on delete cascade;
revoke all on function r120.log() from public, anon, authenticated;

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'r120' and tablename <> 'audit' loop
    execute format('alter table r120.%I enable row level security', t);
    execute format('create policy own on r120.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on r120.%I to authenticated', t);
    execute format('create trigger touch before update on r120.%I for each row execute function r120.touch()', t);
    execute format('create trigger log after insert or update or delete on r120.%I for each row execute function r120.log()', t);
    execute format('create index on r120.%I (user_id, synced_at)', t);
  end loop;
end $$;
alter table r120.audit enable row level security;
create policy own_read on r120.audit for select to authenticated using ((select auth.uid()) = user_id);
grant select on r120.audit to authenticated;

-- Private media: no public bucket, and a file is only reachable inside its owner's folder.
insert into storage.buckets (id, name, public) values ('r120', 'r120', false) on conflict (id) do update set public = false;
create policy r120_own on storage.objects for all to authenticated using (bucket_id = 'r120' and (storage.foldername(name))[1] = (select auth.uid())::text) with check (bucket_id = 'r120' and (storage.foldername(name))[1] = (select auth.uid())::text);
