-- Tareas automaticas. Todo corre dentro de Supabase, aunque la pagina web este apagada.

-- Clave que protege al importador. Se genera aqui mismo y nunca sale de la base.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'clave_importador', 'Protege la funcion importar-empleos');

create schema if not exists privado;
revoke all on schema privado from public, anon, authenticated;

create function privado.llamar_importador(tarea text, maximo int default 40) returns bigint
language sql security definer set search_path = ''
as $$
  select net.http_post(
    url := 'https://jrezxsntjjglugmmtake.supabase.co/functions/v1/importar-empleos',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-clave-importador', (select decrypted_secret from vault.decrypted_secrets where name = 'clave_importador')
    ),
    body := jsonb_build_object('tarea', tarea, 'maximo', maximo),
    timeout_milliseconds := 120000
  );
$$;

-- Cierra las ofertas vencidas y actualiza los numeros por pais y area.
create function privado.mantener() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.empleos set cerrado_en = vence_en where cerrado_en is null and vence_en <= now();
  refresh materialized view concurrently public.resumen;
end;
$$;

revoke all on all functions in schema privado from public, anon, authenticated;

select cron.schedule('tasas-de-cambio', '35 0 * * *', $$select privado.llamar_importador('tasas')$$);
select cron.schedule('novedades', '7 * * * *', $$select privado.llamar_importador('novedades')$$);
select cron.schedule('recorrido', '*/10 * * * *', $$select privado.llamar_importador('recorrido', 40)$$);
select cron.schedule('jobicy', '23 */3 * * *', $$select privado.llamar_importador('jobicy')$$);
select cron.schedule('verificar', '15,45 * * * *', $$select privado.llamar_importador('verificar', 40)$$);
select cron.schedule('mantener', '12 * * * *', $$select privado.mantener()$$);
