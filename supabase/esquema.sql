-- Pegar entero en Supabase → SQL Editor → Run. Se puede ejecutar varias veces.
create table if not exists public.datos (
  usuario uuid not null default auth.uid() references auth.users on delete cascade,
  tipo text not null check (tipo in ('mazos','torneos','partidas','guias','ajustes','texto')),
  id text not null check (length(id) <= 80),
  v jsonb,
  borrado boolean not null default false,
  modificado timestamptz not null default now(),
  primary key (usuario, tipo, id)
);
create index if not exists datos_cambios on public.datos (usuario, modificado);
create or replace function public.datos_fecha() returns trigger language plpgsql set search_path = '' as
$$ begin new.modificado = now(); return new; end $$;
drop trigger if exists datos_fecha on public.datos;
create trigger datos_fecha before insert or update on public.datos for each row execute function public.datos_fecha();
-- Cada cuenta solo lee y escribe sus filas.
alter table public.datos enable row level security;
drop policy if exists "solo lo mio" on public.datos;
create policy "solo lo mio" on public.datos for all to authenticated
  using ((select auth.uid()) = usuario) with check ((select auth.uid()) = usuario);
revoke all on public.datos from anon;
grant select, insert, update, delete on public.datos to authenticated;
