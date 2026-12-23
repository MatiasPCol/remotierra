-- Borra lo que ya no sirve para que la base gratis no se llene. Cumple lo que dice la pagina de privacidad.
create function privado.limpiar() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.listas where usado_en < now() - interval '12 months';
  delete from public.empleos e
    where e.cerrado_en < now() - interval '30 days'
      and not exists (select 1 from public.postulaciones p where p.empleo_id = e.id);
  update public.empleos set descripcion_html = ''
    where cerrado_en < now() - interval '30 days' and descripcion_html <> '';
  delete from public.importaciones where inicio < now() - interval '14 days';
  delete from public.limites where ventana < now() - interval '1 day';
  delete from cron.job_run_details where end_time < now() - interval '7 days';
end;
$$;
revoke all on function privado.limpiar() from public, anon, authenticated;

select cron.schedule('limpiar', '50 5 * * *', $$select privado.limpiar()$$);
