create index if not exists principal_estado_idx on legacy.principal (estado);
create index if not exists principal_fechaingreso_idx on legacy.principal (fechaingreso desc);
create index if not exists principal_cod_mensa_estado_idx on legacy.principal (cod_mensa, estado);

create or replace function public.mercurio_informe_operativo(
  p_tipo text,
  p_desde date default null,
  p_hasta date default null,
  p_cliente integer default null,
  p_mensajero integer default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_rows jsonb := '[]'::jsonb;
  v_desde date := coalesce(p_desde, current_date - 30);
  v_hasta date := coalesce(p_hasta, current_date);
begin
  if not public.has_mercurio_access() then
    raise exception 'Acceso Mercurio requerido' using errcode = '42501';
  end if;

  if p_tipo = 'estados_imagen' then
    select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) into v_rows
    from (
      select
        coalesce(p.estado, 'SIN ESTADO') as estado,
        count(*)::integer as cantidad,
        count(*) filter (where nullif(btrim(coalesce(p.imagen, '')), '') is not null)::integer as con_imagen,
        count(*) filter (where nullif(btrim(coalesce(p.imagen, '')), '') is null)::integer as sin_imagen,
        coalesce(sum(p.valor_cliente), 0)::bigint as valor_cliente,
        coalesce(sum(p.valor_mensa), 0)::bigint as valor_mensa
      from legacy.principal p
      where (p.fechaingreso is null or (p.fechaingreso >= v_desde and p.fechaingreso <= v_hasta))
        and (p_cliente is null or p.cod_cliente = p_cliente)
      group by coalesce(p.estado, 'SIN ESTADO')
      order by cantidad desc, estado asc
    ) t;

  elsif p_tipo = 'pendientes_mensajero' then
    select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) into v_rows
    from (
      select
        coalesce(p.cod_mensa, 0) as cod_mensa,
        coalesce(nullif(btrim(p.mensajero), ''), concat_ws(' ', m.nombre1, m.apellido1), 'SIN MENSAJERO') as mensajero,
        coalesce(nullif(btrim(p.zona_cargue), ''), '0') as zona,
        p.f_cargue::date as fecha_cargue,
        greatest(0, (current_date - coalesce(p.f_cargue::date, p.fechaingreso, current_date)))::integer as dias,
        count(*)::integer as cantidad
      from legacy.principal p
      left join legacy.mensajero m on m.cod_mensa = p.cod_mensa
      where p.estado = 'EN ZONA'
        and (p_mensajero is null or p.cod_mensa = p_mensajero)
      group by coalesce(p.cod_mensa, 0),
        coalesce(nullif(btrim(p.mensajero), ''), concat_ws(' ', m.nombre1, m.apellido1), 'SIN MENSAJERO'),
        coalesce(nullif(btrim(p.zona_cargue), ''), '0'),
        p.f_cargue::date,
        greatest(0, (current_date - coalesce(p.f_cargue::date, p.fechaingreso, current_date)))
      order by fecha_cargue asc nulls last, cantidad desc
    ) t;

  elsif p_tipo = 'pendientes_casilleros' then
    select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) into v_rows
    from (
      select
        coalesce(nullif(btrim(p.municipio), ''), nullif(btrim(p.ciudad), ''), 'SIN MUNICIPIO') as municipio,
        coalesce(nullif(btrim(p.zona), ''), '0') as zona,
        p.estado,
        p.fechaingreso as fecha_ingreso,
        coalesce(nullif(btrim(c.razon_social), ''), 'Cliente ' || coalesce(p.cod_cliente::text, '0')) as cliente,
        greatest(0, (current_date - coalesce(p.fechaingreso, current_date)))::integer as dias,
        count(*)::integer as cantidad
      from legacy.principal p
      left join legacy.tbl_clientes c on c.codigo_cliente = p.cod_cliente
      where p.estado in ('VERIFICADO', 'LIBERADO')
        and (p_cliente is null or p.cod_cliente = p_cliente)
      group by coalesce(nullif(btrim(p.municipio), ''), nullif(btrim(p.ciudad), ''), 'SIN MUNICIPIO'),
        coalesce(nullif(btrim(p.zona), ''), '0'),
        p.estado,
        p.fechaingreso,
        coalesce(nullif(btrim(c.razon_social), ''), 'Cliente ' || coalesce(p.cod_cliente::text, '0')),
        greatest(0, (current_date - coalesce(p.fechaingreso, current_date)))
      order by dias desc, municipio asc, zona asc
    ) t;

  elsif p_tipo = 'ventas_diarias' then
    select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) into v_rows
    from (
      select
        p.fechaingreso as fecha,
        coalesce(p.remision, 0) as remision,
        coalesce(nullif(btrim(c.razon_social), ''), 'Cliente ' || coalesce(p.cod_cliente::text, '0')) as cliente,
        count(*)::integer as total,
        count(*) filter (where p.estado in ('ENTREGA', 'ENTREGA EFECTIVA'))::integer as ee,
        count(*) filter (where p.estado in ('ENTREGA BAJO PUERTA', 'Ent. Bajo Puerta'))::integer as bp,
        count(*) filter (where p.estado = 'DEVOLUCION')::integer as dev,
        count(*) filter (where p.estado = 'EN ZONA')::integer as ez,
        count(*) filter (where p.estado = 'LIBERADO')::integer as lb,
        count(*) filter (where p.estado = 'VERIFICADO')::integer as ver,
        count(*) filter (where p.estado = 'BASE DE DATOS')::integer as bd,
        count(*) filter (where p.estado = 'RETENIDO')::integer as rt,
        count(*) filter (where p.estado = 'FALTANTE')::integer as fl,
        coalesce(sum(p.valor_cliente), 0)::bigint as valor_cliente,
        coalesce(sum(p.valor_mensa), 0)::bigint as valor_mensa
      from legacy.principal p
      left join legacy.tbl_clientes c on c.codigo_cliente = p.cod_cliente
      where (p.fechaingreso is null or (p.fechaingreso >= v_desde and p.fechaingreso <= v_hasta))
        and (p_cliente is null or p.cod_cliente = p_cliente)
      group by p.fechaingreso, coalesce(p.remision, 0),
        coalesce(nullif(btrim(c.razon_social), ''), 'Cliente ' || coalesce(p.cod_cliente::text, '0'))
      order by p.fechaingreso desc nulls last, remision desc
      limit 1000
    ) t;

  elsif p_tipo = 'cargues_descargues' then
    select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) into v_rows
    from (
      select
        coalesce(p.doc_cargue, 0) as doc_cargue,
        coalesce(p.cod_mensa, 0) as cod_mensa,
        coalesce(nullif(btrim(p.mensajero), ''), concat_ws(' ', m.nombre1, m.apellido1), 'SIN MENSAJERO') as mensajero,
        p.f_cargue::date as fecha_cargue,
        p.f_descargue::date as fecha_descargue,
        count(*)::integer as cantidad,
        count(*) filter (where p.estado in ('ENTREGA', 'ENTREGA EFECTIVA', 'ENTREGA BAJO PUERTA', 'Ent. Bajo Puerta'))::integer as entregadas,
        count(*) filter (where p.estado = 'DEVOLUCION')::integer as devoluciones,
        count(*) filter (where p.estado = 'EN ZONA')::integer as pendientes
      from legacy.principal p
      left join legacy.mensajero m on m.cod_mensa = p.cod_mensa
      where p.f_cargue is not null
        and p.f_cargue::date >= v_desde and p.f_cargue::date <= v_hasta
        and (p_mensajero is null or p.cod_mensa = p_mensajero)
      group by coalesce(p.doc_cargue, 0), coalesce(p.cod_mensa, 0),
        coalesce(nullif(btrim(p.mensajero), ''), concat_ws(' ', m.nombre1, m.apellido1), 'SIN MENSAJERO'),
        p.f_cargue::date, p.f_descargue::date
      order by doc_cargue desc, fecha_descargue desc nulls last
      limit 1000
    ) t;

  else
    raise exception 'Tipo de informe no soportado: %', coalesce(p_tipo, '') using errcode = '22023';
  end if;

  return v_rows;
end;
$$;

revoke all on function public.mercurio_informe_operativo(text, date, date, integer, integer) from public, anon;
grant execute on function public.mercurio_informe_operativo(text, date, date, integer, integer) to authenticated;
