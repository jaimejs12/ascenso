-- Registros de entreno, running, diario y medidas (los usa la Fase 2;
-- se crean ya para poder importar el Excel).

create table public.workout_sets (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day           date not null,
  session_id    text,
  exercise_id   text,
  exercise_name text not null,
  set_index     integer not null check (set_index > 0),
  weight_kg     numeric(6,2) check (weight_kg >= 0),
  reps          integer check (reps >= 0),
  rir           numeric(3,1) check (rir between 0 and 10),
  notes         text,
  source        text not null default 'app' check (source in ('app','excel')),
  updated_at    timestamptz not null default now()
);
create index workout_sets_user_ex_day on public.workout_sets (user_id, exercise_id, day desc);

create table public.runs (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day          date not null,
  type         text not null check (type in ('suave','calidad','larga','test','otra')),
  planned      text,
  distance_km  numeric(5,2) check (distance_km > 0),
  duration_s   integer check (duration_s > 0),
  avg_hr       integer check (avg_hr between 30 and 230),
  rpe          numeric(3,1) check (rpe between 1 and 10),
  notes        text,
  source       text not null default 'app' check (source in ('app','excel')),
  updated_at   timestamptz not null default now()
);
create index runs_user_day on public.runs (user_id, day desc);

create table public.daily_metrics (
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day           date not null,
  weight_kg     numeric(5,2),
  sleep_hours   numeric(4,2),
  sleep_quality smallint check (sleep_quality between 1 and 5),
  energy        smallint check (energy between 1 and 5),
  soreness      smallint check (soreness between 1 and 5),
  stress        smallint check (stress between 1 and 5),
  steps         integer check (steps >= 0),
  notes         text,
  updated_at    timestamptz not null default now(),
  primary key (user_id, day)
);

create table public.measurements (
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day            date not null,
  weight_kg      numeric(5,2),
  body_fat_pct   numeric(4,1),
  muscle_kg      numeric(5,2),
  arm_relaxed_cm numeric(4,1),
  arm_flexed_cm  numeric(4,1),
  chest_cm       numeric(5,1),
  waist_cm       numeric(5,1),
  hip_cm         numeric(5,1),
  thigh_cm       numeric(4,1),
  neck_cm        numeric(4,1),
  notes          text,
  updated_at     timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.workout_sets  enable row level security;
alter table public.runs          enable row level security;
alter table public.daily_metrics enable row level security;
alter table public.measurements  enable row level security;

create policy "own sets" on public.workout_sets
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own runs" on public.runs
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own daily" on public.daily_metrics
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own measurements" on public.measurements
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
