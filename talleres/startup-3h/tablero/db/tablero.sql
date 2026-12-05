-- Tablero del taller «Startup en 3 horas» · Estud-IA
-- Cómo usarlo: Supabase → SQL Editor → New query → pega TODO este archivo → Run.
-- ¡Cuidado! Borra y vuelve a crear las tablas: úsalo antes de cada taller para empezar limpio.

drop table if exists actividad;
drop table if exists avances;
drop table if exists participantes;
drop table if exists equipos;
drop table if exists evento;

-- Una sola fila: el taller en curso y su reloj
create table evento (
  id                 integer primary key default 1 check (id = 1),
  nombre             text not null default 'Startup en 3 horas',
  duracion_s         integer not null default 9000 check (duracion_s between 60 and 21600),
  estado             text not null default 'espera' check (estado in ('espera', 'corriendo', 'pausado', 'terminado')),
  inicio             timestamptz,           -- cuándo arrancó el reloj
  pausado_en         timestamptz,           -- si está en pausa, desde cuándo
  pausa_acumulada_s  integer not null default 0,
  terminado_en       timestamptz
);
insert into evento (id) values (1);

create table equipos (
  id         bigint generated always as identity primary key,
  codigo     text not null unique check (codigo ~ '^[A-Z0-9]{4}$'),  -- clave corta para entrar desde otro equipo
  nombre     text not null check (char_length(nombre) between 2 and 40),
  icono      text not null,
  color      text not null check (color ~ '^#[0-9a-f]{6}$'),
  variante   text not null,
  url_app    text,
  creado_en  timestamptz not null default now()
);
create unique index equipos_nombre_unico on equipos (lower(nombre));

create table participantes (
  id         bigint generated always as identity primary key,
  equipo_id  bigint not null references equipos (id) on delete cascade,
  nombre     text not null check (char_length(nombre) between 2 and 60)
);

-- Un paso marcado como hecho por un equipo (el catálogo de pasos vive en la API)
create table avances (
  equipo_id  bigint not null references equipos (id) on delete cascade,
  paso_id    text not null,
  hecho_en   timestamptz not null default now(),
  primary key (equipo_id, paso_id)
);

-- Lo que se anuncia en la proyección: registros, misiones completadas, órbitas, reloj
create table actividad (
  id         bigint generated always as identity primary key,
  equipo_id  bigint references equipos (id) on delete cascade,
  tipo       text not null check (tipo in ('registro', 'mision', 'orbita', 'reloj', 'caos', 'reto')),
  mensaje    text not null,
  clave      text,                      -- 'mision:m2', 'orbita'…: cada logro se anuncia una sola vez
  creado_en  timestamptz not null default now(),
  unique (equipo_id, clave)
);

-- Cartas de caos que el facilitador lanza (lluvia de meteoritos). El catálogo vive en la API (cartas.js).
create table cartas_caos (
  id          bigint generated always as identity primary key,
  equipo_id   bigint not null references equipos (id) on delete cascade,
  carta_id    text not null,
  lanzada_en  timestamptz not null default now(),
  resuelta_en timestamptz,
  unique (equipo_id, carta_id)          -- a un equipo no le cae dos veces la misma carta
);

-- Retos bonus que el facilitador asigna a los equipos rápidos. El catálogo vive en la API (retos.js).
create table retos_equipo (
  id            bigint generated always as identity primary key,
  equipo_id     bigint not null references equipos (id) on delete cascade,
  reto_id       text not null,
  asignado_en   timestamptz not null default now(),
  completado_en timestamptz,
  unique (equipo_id, reto_id)           -- un reto se asigna una sola vez por equipo
);

-- Solo la API entra (con el usuario dueño, vía DATABASE_URL). Las llaves públicas no ven nada.
alter table evento enable row level security;
alter table equipos enable row level security;
alter table participantes enable row level security;
alter table avances enable row level security;
alter table actividad enable row level security;
alter table cartas_caos enable row level security;
alter table retos_equipo enable row level security;
