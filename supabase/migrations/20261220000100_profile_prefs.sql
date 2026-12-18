-- Fase 3: título y tema visual elegidos por el usuario.
alter table public.profiles add column if not exists title text;
alter table public.profiles add column if not exists theme text;
