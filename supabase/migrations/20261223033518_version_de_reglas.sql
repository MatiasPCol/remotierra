-- Cuando cambian las reglas del importador, sube su version y las ofertas viejas se vuelven a procesar solas.
alter table public.empleos add column version_reglas int not null default 1;

create or replace function privado.mantener() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.empleos set cerrado_en = vence_en where cerrado_en is null and vence_en <= now();
  update public.importaciones set fin = now(), error = 'Se corto antes de terminar'
    where fin is null and inicio < now() - interval '10 minutes';
  refresh materialized view concurrently public.resumen;
end;
$$;
revoke all on function privado.mantener() from public, anon, authenticated;

-- Las ofertas de un solo pais cuyo aviso no dice que el trabajo sea remoto dejan de mostrarse.
update public.empleos set cerrado_en = now()
where cerrado_en is null and not mundial and cardinality(paises) = 1
  and (titulo || ' ' || regexp_replace(descripcion_html, '<[^>]+>', ' ', 'g')) !~*
    'remot[eoa]|home ?office|teletrabaj|trabaj\w* (en|desde) (tu |su |la )?(casa|hogar)|desde (tu |su |la )?(casa|hogar)|work(ing)? from (home|anywhere)|wfh|cualquier lugar|anywhere|distributed (team|company)|virtual|a distancia';
