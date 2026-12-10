create or replace function public.mercurio_dashboard_legado()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if not public.has_mercurio_access() then
    raise exception 'Acceso Mercurio requerido' using errcode = '42501';
  end if;

  with status_counts as (
    select estado, count(*)::bigint as total
    from legacy.principal
    group by estado
  ), days as (
    select gs.day::date as day
    from generate_series(current_date - 6, current_date, interval '1 day') as gs(day)
  ), daily as (
    select d.day,
      count(p.guia) filter (where p.fechaingreso = d.day)::bigint as ingreso,
      count(p.guia) filter (where p.fechaentrega = d.day and p.estado in ('ENTREGA EFECTIVA','ENTREGA BAJO PUERTA'))::bigint as entrega
    from days d
    left join legacy.principal p on p.fechaingreso = d.day or p.fechaentrega = d.day
    group by d.day
  ), recent as (
    select guia, destinatario, municipio, departamento, producto, estado, fechaingreso
    from legacy.principal
    order by fechaingreso desc nulls last, guia desc
    limit 5
  )
  select jsonb_build_object(
    'counts', jsonb_build_object(
      'today', (select count(*) from legacy.principal where fechaingreso = current_date),
      'delivered', (select count(*) from legacy.principal where fechaentrega = current_date and estado in ('ENTREGA EFECTIVA','ENTREGA BAJO PUERTA')),
      'pending', (select count(*) from legacy.principal where estado in ('BASE DE DATOS','VERIFICADO','LIBERADO','EN ZONA','ENTREGA')),
      'exceptions', (select count(*) from legacy.principal where estado in ('DEVOLUCION','RETENIDO','FALTANTE'))
    ),
    'statusCounts', coalesce((select jsonb_object_agg(coalesce(estado, 'SIN ESTADO'), total) from status_counts), '{}'::jsonb),
    'bars', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'ingreso', ingreso, 'entrega', entrega) order by day) from daily), '[]'::jsonb),
    'shipments', coalesce((select jsonb_agg(jsonb_build_object('guia', guia, 'destinatario', destinatario, 'municipio', municipio, 'departamento', departamento, 'producto', producto, 'estado', estado, 'fechaingreso', fechaingreso) order by fechaingreso desc nulls last, guia desc) from recent), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

revoke all on function public.mercurio_dashboard_legado() from public, anon;
grant execute on function public.mercurio_dashboard_legado() to authenticated;
