CREATE OR REPLACE FUNCTION public.mercurio_aplicar_tarifa_guias(p_cliente integer, p_tarifa_id integer, p_tramo integer DEFAULT 1, p_desde date DEFAULT NULL::date, p_hasta date DEFAULT NULL::date, p_remision integer DEFAULT NULL::integer, p_sobrescribir boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_usuario text := left(coalesce(auth.jwt() ->> 'email', auth.uid()::text, 'SIN ESPECIFICAR'), 70);
  v_desde date := coalesce(p_desde, current_date - 30);
  v_hasta date := coalesce(p_hasta, current_date);
  v_t record;
  v_base integer;
  v_kilo integer;
  v_kilo_extra integer;
  v_updated integer := 0;
  v_total bigint := 0;
begin
  if not public.has_mercurio_role(array['admin','facturacion','contabilidad']) then
    raise exception 'Requiere rol admin, facturacion o contabilidad para aplicar tarifas' using errcode = '42501';
  end if;
  if p_tramo not in (1, 2, 3) then
    raise exception 'El tramo de tarifa debe ser 1, 2 o 3' using errcode = '22023';
  end if;

  select * into v_t from legacy.tbl_clientes_tarifas where id = p_tarifa_id and cliente = p_cliente;
  if not found then
    raise exception 'La tarifa % no pertenece al cliente %', p_tarifa_id, p_cliente using errcode = 'P0002';
  end if;

  v_base := case p_tramo when 1 then coalesce(v_t.valor1, 0) when 2 then coalesce(v_t.valor2, 0) else coalesce(v_t.valor3, 0) end;
  v_kilo := case p_tramo when 1 then coalesce(v_t.kilo1, 0) when 2 then coalesce(v_t.kilo2, 0) else coalesce(v_t.kilo3, 0) end;
  v_kilo_extra := case p_tramo when 1 then coalesce(v_t.kilo_adicional1, 0) when 2 then coalesce(v_t.kilo_adicional2, 0) else coalesce(v_t.kilo_adicional3, 0) end;

  with upd as (
    update legacy.principal p
    set valor_cliente = v_base + case when v_kilo > 0 and coalesce(p.peso, 0) > v_kilo then (coalesce(p.peso, 0) - v_kilo) * v_kilo_extra else 0 end
    where p.cod_cliente = p_cliente
      and (p.fechaingreso is null or (p.fechaingreso >= v_desde and p.fechaingreso <= v_hasta))
      and (p_remision is null or p.remision = p_remision)
      and (coalesce(p_sobrescribir, false) or coalesce(p.valor_cliente, 0) = 0)
    returning p.valor_cliente
  )
  select count(*)::integer, coalesce(sum(valor_cliente), 0)::bigint into v_updated, v_total from upd;

  if v_updated > 0 then
    insert into legacy.acciones (guia, usuario, accion, fecha)
    values (left('TAR-' || p_cliente::text, 20), v_usuario, left('TARIFA ' || coalesce(v_t.nombre, p_tarifa_id::text) || ' T' || p_tramo || ' (' || v_updated || ' guÃ­as)', 70), current_timestamp);
  end if;

  return jsonb_build_object(
    'tarifa', v_t.nombre,
    'tramo', p_tramo,
    'valor_base', v_base,
    'actualizadas', v_updated,
    'monto_total', v_total
  );
end;
$function$
;

CREATE OR REPLACE FUNCTION public.mercurio_zonificar_guias(p_municipio text DEFAULT NULL::text, p_sobrescribir boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_usuario text := left(coalesce(auth.jwt() ->> 'email', auth.uid()::text, 'SIN ESPECIFICAR'), 70);
  v_row record;
  v_nums text[];
  v_n1 integer;
  v_n2 integer;
  v_zona text;
  v_eval integer := 0;
  v_ok integer := 0;
begin
  if not public.has_mercurio_role(array['admin','operador','facturacion','contabilidad']) then
    raise exception 'No tienes permisos para ejecutar el zonificador' using errcode = '42501';
  end if;

  for v_row in
    select p.guia, p.direccion, coalesce(nullif(btrim(p.municipio), ''), p.ciudad, '') as mun
    from legacy.principal p
    where (coalesce(p_sobrescribir, false) or coalesce(nullif(btrim(p.zona), ''), '0') = '0')
      and (nullif(btrim(p_municipio), '') is null or upper(coalesce(p.municipio, '')) = upper(btrim(p_municipio)))
      and nullif(btrim(p.direccion), '') is not null
    limit 1000
  loop
    v_eval := v_eval + 1;
    select array_agg(m[1]) into v_nums from regexp_matches(v_row.direccion, '([0-9]+)', 'g') as m;
    if coalesce(array_length(v_nums, 1), 0) < 2 then
      continue;
    end if;
    v_n1 := v_nums[1]::integer;
    v_n2 := v_nums[2]::integer;

    select z.zona into v_zona
    from legacy.tbl_zonas z
    where (nullif(btrim(z.municipio), '') is null or upper(btrim(z.municipio)) = upper(btrim(v_row.mun)))
      and (
        (v_n1 between least(z.lim_inf, z.lim_sup) and greatest(z.lim_inf, z.lim_sup)
         and v_n2 between least(z.lim_izq, z.lim_der) and greatest(z.lim_izq, z.lim_der))
        or
        (v_n2 between least(z.lim_inf, z.lim_sup) and greatest(z.lim_inf, z.lim_sup)
         and v_n1 between least(z.lim_izq, z.lim_der) and greatest(z.lim_izq, z.lim_der))
      )
    order by z.id asc
    limit 1;

    if v_zona is not null then
      update legacy.principal set zona = left(v_zona, 20) where guia = v_row.guia;
      v_ok := v_ok + 1;
    end if;
  end loop;

  if v_ok > 0 then
    insert into legacy.acciones (guia, usuario, accion, fecha)
    values ('ZONIFICADOR', v_usuario, left('ZONIFICACION AUTO (' || v_ok || '/' || v_eval || ' guÃ­as)', 70), current_timestamp);
  end if;

  return jsonb_build_object(
    'evaluadas', v_eval,
    'zonificadas', v_ok,
    'sin_coincidencia', v_eval - v_ok
  );
end;
$function$
;

revoke all on function public.mercurio_aplicar_tarifa_guias(integer, integer, integer, date, date, integer, boolean) from public, anon;
grant execute on function public.mercurio_aplicar_tarifa_guias(integer, integer, integer, date, date, integer, boolean) to authenticated;
revoke all on function public.mercurio_zonificar_guias(text, boolean) from public, anon;
grant execute on function public.mercurio_zonificar_guias(text, boolean) to authenticated;

