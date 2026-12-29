create table if not exists testers(id bigint generated always as identity primary key, name text not null, business text, role text, town text, phone text not null, email text, created_at timestamptz not null default now(), ip text, device text, place text);
create table if not exists logins(id bigint generated always as identity primary key, tester_id bigint not null references testers(id) on delete cascade, username text not null unique, pass_hash text not null, expires_at timestamptz not null, blocked boolean not null default false, created_at timestamptz not null default now());
create table if not exists admins(username text primary key, pass_hash text not null, created_at timestamptz not null default now());
create table if not exists sessions(token_hash text primary key, login_id bigint references logins(id) on delete cascade, admin boolean not null default false, created_at timestamptz not null default now(), last_seen timestamptz not null default now(), expires_at timestamptz not null, ip text, place text, device text, ua text);
create table if not exists events(id bigint generated always as identity primary key, at timestamptz not null default now(), visitor text, tester_id bigint references testers(id) on delete cascade, kind text not null, detail text, ip text, place text, device text);
create index if not exists events_at on events(at desc);
create index if not exists events_tester on events(tester_id, at desc);
create index if not exists events_fail on events(ip, at) where kind in ('login_failed','register');
create index if not exists logins_tester on logins(tester_id);
create index if not exists sessions_login on sessions(login_id)
