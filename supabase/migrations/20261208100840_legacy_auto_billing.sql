create or replace function public.mercurio_preliquidar_factura(
  p_cliente integer,
  p_desde date default null,
  p_hasta date default null,
  p_remision integer default null,
  p_solo_entregadas boolean default false
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_desde date := coalesce(p_desde, current_date - 30);
  v_hasta date := coalesce(p_hasta, current_date);
  v_cliente jsonb;
  v_lineas jsonb;
  v_total_guias integer;
  v_subtotal double precision;
begin
  if not public.has_mercurio_access() then
    raise exception 'Acceso Mercurio requerido' using errcode = '42501';
  end if;
  if p_cliente is null or p_cliente <= 0 then
    raise exception 'Selecciona un cliente válido' using errcode = '22023';
  end if;

  select jsonb_build_object(
    'codigo_cliente', c.codigo_cliente,
    'razon_social', c.razon_social,
    'nit', c.nit,
    'direccion', c.direccion,
    'municipio', c.municipio,
    'telefono', c.telefono,
    'forma_pago', c.forma_pago,
    'tiempo_pago', coalesce(c.tiempo_pago, 30)
  ) into v_cliente
  from legacy.tbl_clientes c
  where c.codigo_cliente = p_cliente;

  if v_cliente is null then
    v_cliente := jsonb_build_object(
      'codigo_cliente', p_cliente,
      'razon_social', 'Cliente ' || p_cliente::text,
      'nit', '',
      'direccion', '',
      'municipio', '',
      'telefono', '',
      'forma_pago', 'CREDITO',
      'tiempo_pago', 30
    );
  end if;

  with base as (
    select
      coalesce(p.remision, 0) as remision,
      coalesce(nullif(btrim(p.producto), ''), 'SIN DATOS') as producto,
      coalesce(p.estado, 'SIN ESTADO') as estado,
      coalesce(p.valor_cliente, 0)::double precision as valor_cliente
    from legacy.principal p
    where p.cod_cliente = p_cliente
      and (p.fechaingreso is null or (p.fechaingreso >= v_desde and p.fechaingreso <= v_hasta))
      and (p_remision is null or p.remision = p_remision)
      and (not coalesce(p_solo_entregadas, false) or p.estado in ('ENTREGA', 'ENTREGA EFECTIVA', 'ENTREGA BAJO PUERTA', 'Ent. Bajo Puerta'))
  ),
  agg as (
    select
      remision,
      producto,
      estado,
      count(*)::integer as cantidad,
      round((avg(valor_cliente))::numeric, 2)::double precision as valor_unitario,
      round((sum(valor_cliente))::numeric, 2)::double precision as subtotal
    from base
    group by remision, producto, estado
    order by remision desc, producto asc, estado asc
  )
  select
    coalesce(jsonb_agg(row_to_json(agg)), '[]'::jsonb),
    coalesce(sum(cantidad), 0)::integer,
    coalesce(sum(subtotal), 0)::double precision
  into v_lineas, v_total_guias, v_subtotal
  from agg;

  return jsonb_build_object(
    'cliente', v_cliente,
    'desde', v_desde,
    'hasta', v_hasta,
    'remision', p_remision,
    'solo_entregadas', coalesce(p_solo_entregadas, false),
    'total_guias', v_total_guias,
    'subtotal', v_subtotal,
    'lineas', v_lineas
  );
end;
$$;

create or replace function public.mercurio_generar_factura(
  p_cliente integer,
  p_desde date default null,
  p_hasta date default null,
  p_remision integer default null,
  p_solo_entregadas boolean default false,
  p_iva_pct numeric default 0,
  p_descuento numeric default 0,
  p_retefuente_pct numeric default 0,
  p_concepto text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario text := left(coalesce(auth.jwt() ->> 'email', auth.uid()::text, 'SIN ESPECIFICAR'), 70);
  v_pre jsonb;
  v_total_guias integer;
  v_subtotal double precision;
  v_desc double precision := greatest(0, coalesce(p_descuento, 0)::double precision);
  v_base double precision;
  v_iva double precision;
  v_rete double precision;
  v_total double precision;
  v_factura_id integer;
  v_plazo integer;
  v_cliente jsonb;
  v_concepto text;
  v_linea jsonb;
  v_lineas_creadas integer := 0;
  v_linea_iva double precision;
begin
  if not public.has_mercurio_access() then
    raise exception 'Acceso Mercurio requerido' using errcode = '42501';
  end if;
  if coalesce(p_iva_pct, 0) < 0 or coalesce(p_retefuente_pct, 0) < 0 then
    raise exception 'Los porcentajes de IVA y retefuente no pueden ser negativos' using errcode = '22023';
  end if;

  v_pre := public.mercurio_preliquidar_factura(p_cliente, p_desde, p_hasta, p_remision, p_solo_entregadas);
  v_total_guias := coalesce((v_pre ->> 'total_guias')::integer, 0);
  if v_total_guias = 0 then
    raise exception 'No hay guías que coincidan con los filtros para facturar' using errcode = '22023';
  end if;

  v_subtotal := coalesce((v_pre ->> 'subtotal')::double precision, 0);
  v_desc := least(v_desc, v_subtotal);
  v_base := greatest(0, v_subtotal - v_desc);
  v_iva := round((v_base * coalesce(p_iva_pct, 0) / 100.0)::numeric, 2)::double precision;
  v_rete := round((v_base * coalesce(p_retefuente_pct, 0) / 100.0)::numeric, 2)::double precision;
  v_total := round((v_base + v_iva - v_rete)::numeric, 2)::double precision;

  v_cliente := v_pre -> 'cliente';
  v_plazo := greatest(0, coalesce((v_cliente ->> 'tiempo_pago')::integer, 30));
  v_concepto := left(coalesce(
    nullif(btrim(p_concepto), ''),
    format('Servicios de mensajería (%s guías · %s a %s%s)',
      v_total_guias,
      v_pre ->> 'desde',
      v_pre ->> 'hasta',
      case when p_remision is not null then ' · Remisión ' || p_remision::text else '' end
    )
  ), 250);

  insert into legacy.tbl_facturas (
    id_cliente, cliente, nit, direccion, ciudad, telefono,
    fecha_factura, fecha_vencimiento, forma_pago, concepto,
    subtotal, iva, descuento, retefuente, total, fecha, usuario
  ) values (
    p_cliente,
    left(coalesce(v_cliente ->> 'razon_social', 'Cliente ' || p_cliente::text), 150),
    left(coalesce(v_cliente ->> 'nit', ''), 50),
    left(coalesce(v_cliente ->> 'direccion', ''), 150),
    left(coalesce(v_cliente ->> 'municipio', ''), 100),
    left(coalesce(v_cliente ->> 'telefono', ''), 50),
    current_date,
    current_date + v_plazo,
    left(coalesce(v_cliente ->> 'forma_pago', 'CREDITO'), 50),
    v_concepto,
    v_subtotal, v_iva, v_desc, v_rete, v_total, current_timestamp, v_usuario
  )
  returning id into v_factura_id;

  for v_linea in select * from jsonb_array_elements(v_pre -> 'lineas') loop
    v_linea_iva := round(((coalesce((v_linea ->> 'subtotal')::double precision, 0)) * coalesce(p_iva_pct, 0) / 100.0)::numeric, 2)::double precision;
    insert into legacy.tbl_facturas_detalle (factura, descripcion, cantidad, valor, iva, total)
    values (
      v_factura_id,
      left(format('Remisión %s · %s (%s)', coalesce(v_linea ->> 'remision', '0'), coalesce(v_linea ->> 'producto', 'SIN DATOS'), coalesce(v_linea ->> 'estado', '')), 250),
      greatest(1, coalesce((v_linea ->> 'cantidad')::integer, 1)),
      coalesce((v_linea ->> 'valor_unitario')::double precision, 0),
      v_linea_iva,
      round((coalesce((v_linea ->> 'subtotal')::double precision, 0) + v_linea_iva)::numeric, 2)::double precision
    );
    v_lineas_creadas := v_lineas_creadas + 1;
  end loop;

  insert into legacy.acciones (guia, usuario, accion, fecha)
  values (left('FAC-' || v_factura_id::text, 20), v_usuario, left('FACTURA AUTO #' || v_factura_id::text || ' (' || v_total_guias || ' guías)', 70), current_timestamp);

  return jsonb_build_object(
    'id', v_factura_id,
    'cliente', v_cliente ->> 'razon_social',
    'total_guias', v_total_guias,
    'subtotal', v_subtotal,
    'iva', v_iva,
    'descuento', v_desc,
    'retefuente', v_rete,
    'total', v_total,
    'lineas_creadas', v_lineas_creadas
  );
end;
$$;

revoke all on function public.mercurio_preliquidar_factura(integer, date, date, integer, boolean) from public, anon;
grant execute on function public.mercurio_preliquidar_factura(integer, date, date, integer, boolean) to authenticated;

revoke all on function public.mercurio_generar_factura(integer, date, date, integer, boolean, numeric, numeric, numeric, text) from public, anon;
grant execute on function public.mercurio_generar_factura(integer, date, date, integer, boolean, numeric, numeric, numeric, text) to authenticated;
