-- Núcleo: perfil, plan editable, misiones fijas y registro de misiones.
-- Un solo usuario: cada fila lleva user_id y RLS limita todo a auth.uid().

create table public.profiles (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  start_day   date not null default (now() at time zone 'Europe/Madrid')::date,
  display_name text not null default 'Jugador',
  settings    jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

create table public.plans (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  version    integer not null default 1,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.habits (
  user_id       uuid not null references auth.users (id) on delete cascade,
  id            text not null check (id ~ '^[a-z0-9-]{1,40}$'),
  title         text not null check (char_length(title) between 1 and 80),
  subtitle      text not null default '',
  xp            integer not null check (xp between 0 and 500),
  stats         text[] not null default '{}'
                check (stats <@ array['fuerza','disciplina','sabiduria','concentracion','confianza']),
  input         text not null check (input in ('check','count','sleep')),
  target        integer check (target is null or target > 0),
  bedtime       text check (bedtime is null or bedtime ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  tolerance_min integer check (tolerance_min is null or tolerance_min between 0 and 240),
  active_from   date not null default '2000-01-01',
  active_until  date,
  sort          integer not null default 0,
  updated_at    timestamptz not null default now(),
  primary key (user_id, id)
);

-- Hechos del juego. Claves: 'gym', 'run', 'recovery', 'habit:<id>', '__checkin', '__freeze'.
create table public.completions (
  user_id    uuid not null references auth.users (id) on delete cascade,
  day        date not null,
  key        text not null check (char_length(key) between 1 and 60),
  done       boolean not null,
  value      jsonb,
  updated_at timestamptz not null,
  primary key (user_id, day, key)
);
create index completions_user_updated on public.completions (user_id, updated_at);

alter table public.profiles    enable row level security;
alter table public.plans       enable row level security;
alter table public.habits      enable row level security;
alter table public.completions enable row level security;

create policy "own profile" on public.profiles
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own plan" on public.plans
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own habits" on public.habits
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own completions" on public.completions
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Última escritura gana: no aceptar un registro más antiguo que el guardado
-- (útil cuando la cola offline llega tarde).
create function public.completions_keep_latest() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return old;
  end if;
  return new;
end $$;

create trigger completions_keep_latest
  before update on public.completions
  for each row execute function public.completions_keep_latest();
