create extension if not exists "pgcrypto";

create table if not exists usuarios (
  id uuid primary key default gen_random_uuid(), nombre text not null, email text unique not null,
  telefono text, created_at timestamp default now()
);
create table if not exists equipos (
  id uuid primary key default gen_random_uuid(), nombre text not null, comuna text, categoria text,
  capitan_id uuid references usuarios(id), created_at timestamp default now()
);
create table if not exists equipo_jugadores (
  id uuid primary key default gen_random_uuid(), equipo_id uuid references equipos(id) on delete cascade,
  usuario_id uuid references usuarios(id), posicion text, es_capitan boolean default false
);
create table if not exists ligas (
  id uuid primary key default gen_random_uuid(), nombre text not null, comuna text, formato text,
  dia_partido text, hora_partido text, mensualidad integer, inscripcion integer, cupos_total integer,
  cupos_disponibles integer, cancha text, direccion text, ciudad text default 'Santiago',
  region text default 'Región Metropolitana', latitud numeric, longitud numeric, activa boolean default true,
  dirigente_id uuid references usuarios(id), created_at timestamp default now()
);
create table if not exists liga_dias (
  id uuid primary key default gen_random_uuid(), liga_id uuid references ligas(id) on delete cascade,
  dia text not null, hora_inicio time, hora_termino time,
  constraint liga_dias_dia check (dia in ('lunes','martes','miércoles','jueves','viernes','sábado','domingo')),
  unique (liga_id, dia)
);
create table if not exists liga_categorias (
  id uuid primary key default gen_random_uuid(), liga_id uuid references ligas(id) on delete cascade,
  categoria text not null,
  constraint liga_categorias_categoria check (categoria in ('junior','senior','+35','+40','libre')),
  unique (liga_id, categoria)
);
create table if not exists liga_modalidades (
  id uuid primary key default gen_random_uuid(), liga_id uuid references ligas(id) on delete cascade,
  modalidad text not null,
  constraint liga_modalidades_tipo check (modalidad in ('fútbol 5','fútbol 7','fútbol 9','fútbol 11','futsal')),
  unique (liga_id, modalidad)
);
create table if not exists liga_sistemas_competencia (
  id uuid primary key default gen_random_uuid(), liga_id uuid references ligas(id) on delete cascade,
  sistema text not null,
  constraint liga_sistemas_tipo check (sistema in ('todos_contra_todos','grupos_playoffs','eliminacion_directa','apertura_clausura')),
  unique (liga_id, sistema)
);
create table if not exists inscripciones (
  id uuid primary key default gen_random_uuid(), equipo_id uuid references equipos(id),
  liga_id uuid references ligas(id), estado text default 'pendiente',
  fecha_postulacion timestamp default now(), fecha_confirmacion timestamp,
  constraint inscripciones_estado check (estado in ('pendiente', 'aprobada', 'rechazada'))
);
create table if not exists pagos (
  id uuid primary key default gen_random_uuid(), equipo_id uuid references equipos(id),
  jugador_id uuid references usuarios(id), liga_id uuid references ligas(id), tipo text,
  monto integer, estado text default 'pendiente', mes integer, anio integer, metodo_pago text,
  created_at timestamp default now(),
  constraint pagos_estado check (estado in ('pendiente', 'pagado', 'vencido')),
  constraint pagos_metodo check (metodo_pago is null or metodo_pago in ('webpay', 'khipu'))
);
create table if not exists auspicios (
  id uuid primary key default gen_random_uuid(), equipo_id uuid references equipos(id),
  pyme_nombre text, pyme_contacto text, rubro text, comuna text,
  monto_solicitado integer, monto_acordado integer, ubicacion text default 'centro',
  prioridad integer default 1, estado text default 'buscando',
  created_at timestamp default now(),
  constraint auspicios_estado check (estado in ('buscando', 'en_negociacion', 'cerrado'))
);
create table if not exists liga_organizadores (
  id uuid primary key default gen_random_uuid(), liga_id uuid references ligas(id) on delete cascade,
  usuario_id uuid references usuarios(id), rol text not null, permisos text[] default '{}',
  estado text default 'invitado', pago_acordado integer, modalidad_pago text,
  created_at timestamp default now(),
  constraint organizadores_estado check (estado in ('invitado','activo','inactivo'))
);
create table if not exists liga_vacantes (
  id uuid primary key default gen_random_uuid(), liga_id uuid references ligas(id) on delete cascade,
  titulo text not null, descripcion text, modalidad text, monto integer,
  estado text default 'abierta', created_at timestamp default now(),
  constraint vacantes_estado check (estado in ('borrador','abierta','cerrada'))
);

-- Migración segura para proyectos que ya crearon la tabla con la primera versión.
alter table auspicios add column if not exists rubro text;
alter table auspicios add column if not exists comuna text;
alter table auspicios add column if not exists monto_acordado integer;
alter table auspicios add column if not exists ubicacion text default 'centro';
alter table auspicios add column if not exists prioridad integer default 1;

create index if not exists idx_equipo_jugadores_equipo on equipo_jugadores(equipo_id);
create index if not exists idx_inscripciones_equipo on inscripciones(equipo_id);
create index if not exists idx_inscripciones_liga on inscripciones(liga_id);
create index if not exists idx_liga_dias_liga on liga_dias(liga_id);
create index if not exists idx_liga_categorias_liga on liga_categorias(liga_id);
create index if not exists idx_liga_modalidades_liga on liga_modalidades(liga_id);
create index if not exists idx_liga_sistemas_liga on liga_sistemas_competencia(liga_id);
create index if not exists idx_pagos_equipo on pagos(equipo_id);
create index if not exists idx_auspicios_equipo on auspicios(equipo_id);
create index if not exists idx_liga_organizadores_liga on liga_organizadores(liga_id);
create index if not exists idx_liga_vacantes_liga on liga_vacantes(liga_id);
