create or replace function public.mercurio_facturar_orden(
  p_remision integer,
  p_iva_pct numeric default 0,
  p_descuento numeric default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario text := left(coalesce(auth.jwt() ->> 'email', auth.uid()::text, 'SIN ESPECIFICAR'), 70);
  v_ord record;
  v_subtotal double precision := 0;
  v_desc double precision := greatest(0, coalesce(p_descuento, 0)::double precision);
  v_base double precision;
  v_iva double precision;
  v_total double precision;
  v_factura_id integer;
  v_plazo integer := 0;
  v_items integer := 0;
  v_line record;
  v_line_sub double precision;
  v_line_iva double precision;
  v_emp_dir text := 'SIN ESPECIFICAR';
  v_emp_ciu text := 'SIN ESPECIFICAR';
  v_emp_pbx text := '0';
  v_emp_nit text := '0';
  v_emp_reg text := 'COMUN';
  v_emp_res text := 'N/A';
begin
  if not public.has_mercurio_role(array['admin','facturacion','contabilidad']) then
    raise exception 'Requiere rol administrador, facturación o contabilidad para facturar' using errcode = '42501';
  end if;

  select * into v_ord from legacy.tbl_ordenes where remision = p_remision for update;
  if not found then
    raise exception 'No existe la remisión #%', p_remision using errcode = 'P0002';
  end if;
  if coalesce(v_ord.factura, 0) > 0 then
    raise exception 'La remisión #% ya fue facturada (Factura #%)', p_remision, v_ord.factura using errcode = '22023';
  end if;

  select count(*)::integer, coalesce(sum(valor::double precision * cantidad::double precision), 0)
    into v_items, v_subtotal
  from legacy.tbl_ordenes_productos
  where remision = p_remision;

  if v_items = 0 then
    raise exception 'Agrega al menos un producto/servicio a la remisión #% antes de facturarla', p_remision using errcode = '22023';
  end if;

  select coalesce(tiempo_pago, 0) into v_plazo from legacy.tbl_clientes where codigo_cliente = v_ord.cliente;
  v_plazo := greatest(0, coalesce(v_plazo, 0));

  v_desc := least(v_desc, v_subtotal);
  v_base := greatest(0, v_subtotal - v_desc);
  v_iva := round((v_base * coalesce(p_iva_pct, 0) / 100.0)::numeric, 2)::double precision;
  v_total := round((v_base + v_iva)::numeric, 2)::double precision;

  select
    coalesce(max(case when lower(campo) like '%direccion%' then valor end), v_emp_dir),
    coalesce(max(case when lower(campo) like '%ciudad%' then valor end), v_emp_ciu),
    coalesce(max(case when lower(campo) like '%pbx%' or lower(campo) like '%tel%' then valor end), v_emp_pbx),
    coalesce(max(case when lower(campo) like '%nit%' then valor end), v_emp_nit),
    coalesce(max(case when lower(campo) like '%regimen%' then valor end), v_emp_reg),
    coalesce(max(case when lower(campo) like '%resolucion%' then valor end), v_emp_res)
  into v_emp_dir, v_emp_ciu, v_emp_pbx, v_emp_nit, v_emp_reg, v_emp_res
  from legacy.tbl_datos_empresa;

  insert into legacy.tbl_facturas (
    fecha, id_cliente, cliente, nit, direccion, ciudad, telefono,
    fecha_factura, fecha_vencimiento, forma_pago, concepto, valor_letra,
    subtotal, iva, descuento, retefuente, total,
    direccion_empresa, ciudad_empresa, pbx_empresa, nit_empresa,
    regimen_empresa, resolucion_empresa, usuario
  ) values (
    current_timestamp,
    coalesce(v_ord.cliente, 0),
    left(v_ord.remitente, 150),
    left(v_ord.nit, 30),
    left(v_ord.direccion, 150),
    left(v_ord.ciudad, 70),
    left(v_ord.telefono, 50),
    current_date,
    current_date + v_plazo,
    left(coalesce(v_ord.pago, 'CONTADO'), 40),
    left('Facturación de Remisión #' || p_remision || ' (' || v_items || ' concepto(s))', 200),
    '',
    v_subtotal,
    v_iva,
    v_desc,
    0,
    v_total,
    left(v_emp_dir, 100),
    left(v_emp_ciu, 50),
    left(v_emp_pbx, 50),
    left(v_emp_nit, 50),
    left(v_emp_reg, 50),
    left(v_emp_res, 150),
    v_usuario
  ) returning id into v_factura_id;

  for v_line in
    select producto, tipo, valor, cantidad
    from legacy.tbl_ordenes_productos
    where remision = p_remision
    order by id
  loop
    v_line_sub := v_line.valor::double precision * v_line.cantidad::double precision;
    v_line_iva := round((v_line_sub * coalesce(p_iva_pct, 0) / 100.0)::numeric, 2)::double precision;
    insert into legacy.tbl_facturas_detalle (factura, cantidad, descripcion, valor, iva, total)
    values (
      v_factura_id,
      v_line.cantidad,
      left(v_line.producto || ' · ' || v_line.tipo || ' (Remisión #' || p_remision || ')', 200),
      v_line.valor::double precision,
      v_line_iva,
      v_line_sub + v_line_iva
    );
  end loop;

  update legacy.tbl_ordenes
  set factura = v_factura_id,
      modificar = 0
  where remision = p_remision;

  insert into legacy.acciones (guia, usuario, accion, fecha)
  values (left('REM-' || p_remision, 20), v_usuario, left('FACTURAR ORDEN -> FACTURA #' || v_factura_id, 70), current_timestamp);

  return jsonb_build_object(
    'factura_id', v_factura_id,
    'remision', p_remision,
    'subtotal', v_subtotal,
    'iva', v_iva,
    'total', v_total
  );
end;
$$;

revoke all on function public.mercurio_facturar_orden(integer, numeric, numeric) from public, anon;
grant execute on function public.mercurio_facturar_orden(integer, numeric, numeric) to authenticated;
