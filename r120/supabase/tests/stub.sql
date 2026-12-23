-- Stand-in for the parts of Supabase the migration uses, so it can be tested on plain Postgres.
create role anon nologin; create role authenticated nologin;
create schema auth; create table auth.users (id uuid primary key); grant usage on schema auth to authenticated, anon;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create schema storage; grant usage on schema storage to authenticated, anon;
create table storage.buckets (id text primary key, name text, public boolean); create table storage.objects (id uuid default gen_random_uuid() primary key, bucket_id text, name text);
alter table storage.objects enable row level security; grant all on storage.objects to authenticated, anon;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
