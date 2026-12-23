-- Remotierra: esquema inicial.
-- La pagina web entra con el rol "web_app", que solo puede hacer lo que se le permite aqui.
-- La API automatica de Supabase (roles anon y authenticated) no tiene acceso a nada.

create extension if not exists unaccent with schema extensions;
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated, public;

-- Quita tildes y mayusculas para buscar "diseñador" o "disenador" por igual.
create function public.sin_tildes(texto text) returns text
language sql immutable parallel safe strict
set search_path = ''
as $$ select lower(extensions.unaccent('extensions.unaccent'::regdictionary, texto)) $$;

-- Catalogos ---------------------------------------------------------------

create table public.paises (
  codigo text primary key check (codigo ~ '^[A-Z]{2}$'),
  nombre text not null
);

create table public.areas (
  slug text primary key,
  nombre text not null
);

create table public.tasas_cambio (
  moneda text primary key check (moneda ~ '^[A-Z]{3}$'),
  por_dolar numeric not null check (por_dolar > 0),
  actualizado_en timestamptz not null default now()
);

-- Empleos -----------------------------------------------------------------

create table public.empleos (
  id bigint generated always as identity primary key,
  fuente text not null check (fuente in ('himalayas', 'jobicy')),
  fuente_id text not null,
  titulo text not null,
  empresa text not null,
  empresa_slug text not null,
  logo_url text check (logo_url ~ '^https://'),
  resumen text not null default '',
  descripcion_html text not null default '',
  idioma text not null check (idioma in ('es', 'en', 'pt', 'otro')),
  pide_ingles boolean not null,
  tipo text not null check (tipo in ('tiempo-completo', 'medio-tiempo', 'contrato', 'temporal', 'practicas', 'voluntariado', 'otro')),
  niveles text[] not null default '{}',
  areas text[] not null default '{}',
  etiquetas text[] not null default '{}',
  mundial boolean not null default false,
  paises text[] not null default '{}',
  regiones text[] not null default '{}',
  husos numeric(4, 2)[],
  sueldo_min numeric,
  sueldo_max numeric,
  sueldo_moneda text,
  sueldo_periodo text check (sueldo_periodo in ('hora', 'semana', 'quincena', 'mes', 'ano')),
  usd_mes_min numeric,
  usd_mes_max numeric,
  url_postular text not null check (url_postular ~ '^https://(himalayas\.app|jobicy\.com)/'),
  url_fuente text not null check (url_fuente ~ '^https://(himalayas\.app|jobicy\.com)/'),
  publicado_en timestamptz not null,
  vence_en timestamptz,
  creado_en timestamptz not null default now(),
  visto_en timestamptz not null default now(),
  cerrado_en timestamptz,
  busqueda tsvector generated always as (
    setweight(to_tsvector('simple'::regconfig, public.sin_tildes(titulo)), 'A') ||
    setweight(to_tsvector('simple'::regconfig, public.sin_tildes(empresa)), 'B') ||
    setweight(to_tsvector('simple'::regconfig, public.sin_tildes(resumen)), 'D')
  ) stored,
  unique (fuente, fuente_id)
);

comment on table public.empleos is 'Ofertas remotas que aceptan al menos un pais de habla hispana de Latinoamerica';
comment on column public.empleos.mundial is 'Acepta personas de cualquier pais';
comment on column public.empleos.husos is 'Zonas horarias que acepta (UTC). Vacio si no pide ninguna';
comment on column public.empleos.usd_mes_min is 'Sueldo en dolares al mes, equivalente a tiempo completo';

create index empleos_paises on public.empleos using gin (paises);
create index empleos_areas on public.empleos using gin (areas);
create index empleos_busqueda on public.empleos using gin (busqueda);
create index empleos_recientes on public.empleos (publicado_en desc, id desc) where cerrado_en is null;
create index empleos_empresa on public.empleos (empresa_slug) where cerrado_en is null;
create index empleos_sin_ver on public.empleos (visto_en) where cerrado_en is null;

create view public.empleos_vivos with (security_invoker = on) as
  select * from public.empleos
  where cerrado_en is null and (vence_en is null or vence_en > now());

-- Numeros por pais y area, precalculados para que las paginas carguen rapido.
create materialized view public.resumen as
with vivos as (
  select mundial, paises, areas, publicado_en, idioma, pide_ingles,
         case when usd_mes_min is not null and usd_mes_max is not null then (usd_mes_min + usd_mes_max) / 2
              else coalesce(usd_mes_min, usd_mes_max) end as usd
  from public.empleos
  where cerrado_en is null
)
select p.codigo as pais,
       a.area,
       count(*)::int as total,
       count(*) filter (where v.publicado_en > now() - interval '7 days')::int as nuevos,
       count(*) filter (where v.idioma = 'es' and not v.pide_ingles)::int as sin_ingles,
       count(v.usd)::int as con_sueldo,
       round(percentile_cont(0.25) within group (order by v.usd))::int as usd_p25,
       round(percentile_cont(0.50) within group (order by v.usd))::int as usd_p50,
       round(percentile_cont(0.75) within group (order by v.usd))::int as usd_p75
from vivos v
join public.paises p on v.mundial or v.paises @> array[p.codigo]
cross join lateral (select unnest(v.areas) as area union select 'todas') a
group by p.codigo, a.area;

create unique index resumen_clave on public.resumen (pais, area);

-- Lo que guardan los visitantes -------------------------------------------
-- No hay cuentas: cada persona tiene una lista privada y su clave vive en su navegador.
-- Aqui solo se guarda la huella de esa clave.

create table public.listas (
  id uuid primary key default gen_random_uuid(),
  clave_hash text not null unique check (clave_hash ~ '^[0-9a-f]{64}$'),
  creado_en timestamptz not null default now(),
  usado_en timestamptz not null default now()
);

create table public.postulaciones (
  lista_id uuid not null references public.listas (id) on delete cascade,
  empleo_id bigint not null references public.empleos (id) on delete cascade,
  estado text not null default 'guardado' check (estado in ('guardado', 'postulado', 'entrevista', 'oferta', 'descartado')),
  nota text not null default '' check (char_length(nota) <= 1000),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (lista_id, empleo_id)
);
create index postulaciones_empleo on public.postulaciones (empleo_id);

create table public.alertas (
  id bigint generated always as identity primary key,
  lista_id uuid not null references public.listas (id) on delete cascade,
  firma text not null check (char_length(firma) <= 300),
  filtros jsonb not null,
  revisado_en timestamptz not null default now(),
  creado_en timestamptz not null default now(),
  unique (lista_id, firma)
);

create table public.limites (
  clave text not null,
  ventana timestamptz not null,
  usos int not null default 1,
  primary key (clave, ventana)
);

-- Importador --------------------------------------------------------------

create table public.importaciones (
  id bigint generated always as identity primary key,
  tarea text not null,
  inicio timestamptz not null default now(),
  fin timestamptz,
  peticiones int not null default 0,
  recibidos int not null default 0,
  nuevos int not null default 0,
  actualizados int not null default 0,
  cerrados int not null default 0,
  detalle text,
  error text
);
create index importaciones_recientes on public.importaciones (inicio desc);

create table public.recorridos (
  consulta text primary key,
  pagina int not null default 1 check (pagina >= 1),
  vueltas int not null default 0,
  terminado_en timestamptz,
  ocupado_hasta timestamptz not null default '-infinity'
);

-- Datos fijos -------------------------------------------------------------

insert into public.paises (codigo, nombre) values
  ('AR', 'Argentina'), ('BO', 'Bolivia'), ('CL', 'Chile'), ('CO', 'Colombia'), ('CR', 'Costa Rica'),
  ('CU', 'Cuba'), ('DO', 'República Dominicana'), ('EC', 'Ecuador'), ('SV', 'El Salvador'),
  ('GT', 'Guatemala'), ('HN', 'Honduras'), ('MX', 'México'), ('NI', 'Nicaragua'), ('PA', 'Panamá'),
  ('PY', 'Paraguay'), ('PE', 'Perú'), ('PR', 'Puerto Rico'), ('UY', 'Uruguay'), ('VE', 'Venezuela');

insert into public.areas (slug, nombre) values
  ('desarrollo', 'Desarrollo de software'), ('datos-ia', 'Datos e inteligencia artificial'), ('diseno', 'Diseño'),
  ('marketing', 'Marketing'), ('contenido', 'Contenido y redacción'), ('ventas', 'Ventas'),
  ('atencion-al-cliente', 'Atención al cliente'), ('producto-proyectos', 'Producto y proyectos'),
  ('administracion', 'Administración y operaciones'), ('recursos-humanos', 'Recursos humanos'),
  ('finanzas', 'Finanzas y contabilidad'), ('legal', 'Legal'), ('salud', 'Salud'), ('educacion', 'Educación'),
  ('ingenieria', 'Ingeniería e investigación'), ('otras', 'Otras áreas');

insert into public.recorridos (consulta)
select codigo from public.paises union all select 'MUNDIAL';

-- Seguridad ---------------------------------------------------------------

alter table public.paises enable row level security;
alter table public.areas enable row level security;
alter table public.tasas_cambio enable row level security;
alter table public.empleos enable row level security;
alter table public.listas enable row level security;
alter table public.postulaciones enable row level security;
alter table public.alertas enable row level security;
alter table public.limites enable row level security;
alter table public.importaciones enable row level security;
alter table public.recorridos enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated, public;

-- La clave de este usuario se pone aparte, nunca en este archivo:
--   alter role web_app with login password '...';
create role web_app nologin noinherit;
grant usage on schema public to web_app;
grant select on public.paises, public.areas, public.tasas_cambio, public.empleos, public.empleos_vivos,
  public.resumen, public.importaciones to web_app;
grant select, insert, update, delete on public.listas, public.postulaciones, public.alertas, public.limites to web_app;
grant execute on function public.sin_tildes(text) to web_app;

create policy "la web lee paises" on public.paises for select to web_app using (true);
create policy "la web lee areas" on public.areas for select to web_app using (true);
create policy "la web lee tasas" on public.tasas_cambio for select to web_app using (true);
create policy "la web lee empleos" on public.empleos for select to web_app using (true);
create policy "la web lee importaciones" on public.importaciones for select to web_app using (true);
create policy "la web maneja listas" on public.listas for all to web_app using (true) with check (true);
create policy "la web maneja postulaciones" on public.postulaciones for all to web_app using (true) with check (true);
create policy "la web maneja alertas" on public.alertas for all to web_app using (true) with check (true);
create policy "la web maneja limites" on public.limites for all to web_app using (true) with check (true);
