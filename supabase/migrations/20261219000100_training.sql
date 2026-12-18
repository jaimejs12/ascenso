-- Fase 2: registro de entrenos y carreras desde la app (offline-first).
-- Las filas llevan id generado en el móvil; borrar = marcar deleted (así el
-- borrado también se sincroniza). updated_at lo pone el servidor y sirve de
-- cursor para descargar solo lo nuevo.

alter table public.workout_sets add column deleted boolean not null default false;
alter table public.runs         add column deleted boolean not null default false;

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  -- clock_timestamp(): distinto por fila aunque se suban varias en una sentencia.
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

create trigger workout_sets_touch before insert or update on public.workout_sets
  for each row execute function public.touch_updated_at();
create trigger runs_touch before insert or update on public.runs
  for each row execute function public.touch_updated_at();

create index workout_sets_user_updated on public.workout_sets (user_id, updated_at);
create index runs_user_updated         on public.runs (user_id, updated_at);
