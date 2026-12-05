-- Para una base que ya tenía db/tablero.sql antes de los retos bonus.
-- Pégalo en el SQL Editor de Supabase y pulsa Run. Una base nueva no lo necesita: tablero.sql ya lo trae.

alter table actividad drop constraint if exists actividad_tipo_check;
alter table actividad add constraint actividad_tipo_check
  check (tipo in ('registro', 'mision', 'orbita', 'reloj', 'caos', 'reto'));

create table if not exists retos_equipo (
  id            bigint generated always as identity primary key,
  equipo_id     bigint not null references equipos (id) on delete cascade,
  reto_id       text not null,
  asignado_en   timestamptz not null default now(),
  completado_en timestamptz,
  unique (equipo_id, reto_id)
);
alter table retos_equipo enable row level security;

-- Si la API entra con un usuario propio (no el dueño), dale acceso igual que a las demás tablas.
-- Cambia tablero_api por el nombre de tu usuario, o borra este bloque si usas el dueño.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'tablero_api') then
    grant select, insert, update, delete on retos_equipo to tablero_api;
    drop policy if exists tablero_api_todo on retos_equipo;
    create policy tablero_api_todo on retos_equipo for all to tablero_api using (true) with check (true);
  end if;
end $$;
