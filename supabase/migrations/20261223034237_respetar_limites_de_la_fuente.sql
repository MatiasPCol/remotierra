-- La carga inicial (una tarea temporal) ya termino su trabajo.
select cron.unschedule(jobid) from cron.job where jobname = 'carga-inicial';

-- Si la fuente pide esperar, no se le vuelve a consultar hasta que pase ese tiempo.
create or replace function privado.en_pausa() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.importaciones i
    where i.inicio > now() - interval '25 hours'
      and i.error ~ '^La fuente pidio esperar \d+ s'
      and i.inicio + make_interval(secs => substring(i.error from '\d+')::int) > now()
  );
$$;

drop function privado.llamar_importador(text, int);
create function privado.llamar_importador(tarea text, maximo int default 40, forzar boolean default false) returns bigint
language plpgsql security definer set search_path = ''
as $$
begin
  if not forzar and tarea in ('novedades', 'recorrido', 'verificar') and privado.en_pausa() then
    return null;
  end if;
  return net.http_post(
    url := 'https://jrezxsntjjglugmmtake.supabase.co/functions/v1/importar-empleos',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-clave-importador', (select decrypted_secret from vault.decrypted_secrets where name = 'clave_importador')
    ),
    body := jsonb_build_object('tarea', tarea, 'maximo', maximo),
    timeout_milliseconds := 120000
  );
end;
$$;
revoke all on all functions in schema privado from public, anon, authenticated;

-- Ritmo tranquilo: unas 1.400 consultas al dia en vez de 6.000. El recorrido completo toma cerca de dos dias y medio.
select cron.schedule('novedades', '7 */2 * * *', $$select privado.llamar_importador('novedades')$$);
select cron.schedule('recorrido', '*/10 * * * *', $$select privado.llamar_importador('recorrido', 8)$$);

-- Arregla una sola vez los titulos en mayusculas o cortados que entraron antes de las reglas nuevas.
update public.empleos e set titulo = x.nuevo
from (
  select id, string_agg(
    case
      when n > 1 and lower(w) in ('a','al','con','de','del','desde','e','el','en','la','las','los','o','para','por','sin','un','una','y') then lower(w)
      when char_length(regexp_replace(w, '[^[:alpha:]]', '', 'g')) >= 5 then upper(left(w, 1)) || lower(substr(w, 2))
      else w
    end, ' ' order by n) as nuevo
  from public.empleos, unnest(string_to_array(titulo, ' ')) with ordinality as t(w, n)
  where version_reglas = 1 and cerrado_en is null and titulo = upper(titulo)
    and char_length(regexp_replace(titulo, '[^[:alpha:]]', '', 'g')) >= 10
  group by id
) x where e.id = x.id;

update public.empleos set titulo = regexp_replace(titulo, '\s+\S*$', '') || '…'
where version_reglas = 1 and cerrado_en is null and char_length(titulo) between 79 and 80;
