-- La busqueda tambien mira las etiquetas de cada oferta: "python" encuentra un "Backend Engineer" que lo pide.
create function public.unir_textos(textos text[]) returns text
language sql immutable parallel safe strict
set search_path = ''
as $$ select array_to_string(textos, ' ') $$;
revoke all on function public.unir_textos(text[]) from public, anon, authenticated;
grant execute on function public.unir_textos(text[]) to web_app;

-- La vista usa todas las columnas, asi que se recrea despues de cambiar la tabla.
drop view public.empleos_vivos;
alter table public.empleos drop column busqueda;
alter table public.empleos add column busqueda tsvector generated always as (
  setweight(to_tsvector('simple'::regconfig, public.sin_tildes(titulo)), 'A') ||
  setweight(to_tsvector('simple'::regconfig, public.sin_tildes(empresa)), 'B') ||
  setweight(to_tsvector('simple'::regconfig, public.sin_tildes(public.unir_textos(etiquetas))), 'C') ||
  setweight(to_tsvector('simple'::regconfig, public.sin_tildes(resumen)), 'D')
) stored;
create index empleos_busqueda on public.empleos using gin (busqueda);

create view public.empleos_vivos with (security_invoker = on) as
  select * from public.empleos
  where cerrado_en is null and (vence_en is null or vence_en > now());
revoke all on public.empleos_vivos from anon, authenticated;
grant select on public.empleos_vivos to web_app;
