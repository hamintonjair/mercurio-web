create or replace function public.mercurio_preliquidar_nomina(
  p_desde date default null,
  p_hasta date default null,
  p_mensajero integer default null,
  p_solo_entregadas boolean default true
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_desde date := coalesce(p_desde, current_date - 15);
  v_hasta date := coalesce(p_hasta, current_date);
  v_rows jsonb;
  v_total_guias integer;
  v_total_bruto bigint;
  v_total_ded bigint;
  v_total_neto bigint;
begin
  if not public.has_mercurio_access() then
    raise exception 'Acceso Mercurio requerido' using errcode = '42501';
  end if;

  with base as (
    select
      p.cod_mensa,
      coalesce(nullif(btrim(p.mensajero), ''), concat_ws(' ', m.nombre1, m.apellido1), 'Mensajero ' || p.cod_mensa::text) as mensajero,
      p.estado,
      coalesce(p.valor_mensa, 0)::bigint as valor_mensa
    from legacy.principal p
    left join legacy.mensajero m on m.cod_mensa = p.cod_mensa
    where p.cod_mensa is not null and p.cod_mensa > 0
      and coalesce(p.fechaentrega, p.f_descargue::date, p.f_cargue::date, p.fechaingreso) between v_desde and v_hasta
      and (p_mensajero is null or p.cod_mensa = p_mensajero)
      and (not coalesce(p_solo_entregadas, true) or p.estado in ('ENTREGA','ENTREGA EFECTIVA','ENTREGA BAJO PUERTA','Ent. Bajo Puerta'))
  ),
  por_mensajero as (
    select
      cod_mensa,
      max(mensajero) as mensajero,
      count(*)::integer as guias,
      count(*) filter (where estado in ('ENTREGA','ENTREGA EFECTIVA','ENTREGA BAJO PUERTA','Ent. Bajo Puerta'))::integer as entregadas,
      count(*) filter (where estado = 'DEVOLUCION')::integer as devoluciones,
      coalesce(sum(valor_mensa), 0)::bigint as bruto
    from base
    group by cod_mensa
  ),
  costos as (
    select
      cf.cod_mensa,
      coalesce(sum(cf.valor), 0)::bigint as fijo_valor,
      coalesce(sum(cf.porcentaje), 0)::integer as fijo_pct
    from legacy.tbl_costos_fijos cf
    group by cf.cod_mensa
  ),
  final_rows as (
    select
      pm.cod_mensa,
      pm.mensajero,
      pm.guias,
      pm.entregadas,
      pm.devoluciones,
      pm.bruto,
      (coalesce(c.fijo_valor, 0) + round(pm.bruto * coalesce(c.fijo_pct, 0) / 100.0))::bigint as costos_fijos,
      (pm.bruto - (coalesce(c.fijo_valor, 0) + round(pm.bruto * coalesce(c.fijo_pct, 0) / 100.0)))::bigint as neto
    from por_mensajero pm
    left join costos c on c.cod_mensa = pm.cod_mensa
    order by pm.bruto desc, pm.mensajero asc
  )
  select
    coalesce(jsonb_agg(row_to_json(final_rows)), '[]'::jsonb),
    coalesce(sum(guias), 0)::integer,
    coalesce(sum(bruto), 0)::bigint,
    coalesce(sum(costos_fijos), 0)::bigint,
    coalesce(sum(neto), 0)::bigint
  into v_rows, v_total_guias, v_total_bruto, v_total_ded, v_total_neto
  from final_rows;

  return jsonb_build_object(
    'desde', v_desde,
    'hasta', v_hasta,
    'solo_entregadas', coalesce(p_solo_entregadas, true),
    'total_guias', v_total_guias,
    'total_bruto', v_total_bruto,
    'total_deducciones', v_total_ded,
    'total_neto', v_total_neto,
    'mensajeros', v_rows
  );
end;
$$;

create or replace function public.mercurio_generar_nomina(
  p_desde date default null,
  p_hasta date default null,
  p_mensajero integer default null,
  p_solo_entregadas boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario text := left(coalesce(auth.jwt() ->> 'email', auth.uid()::text, 'SIN ESPECIFICAR'), 70);
  v_pre jsonb;
  v_nomina_id integer;
  v_total_guias integer;
begin
  if not public.has_mercurio_role(array['admin','facturacion','contabilidad']) then
    raise exception 'Requiere rol admin, facturacion o contabilidad para liquidar nómina' using errcode = '42501';
  end if;

  v_pre := public.mercurio_preliquidar_nomina(p_desde, p_hasta, p_mensajero, p_solo_entregadas);
  v_total_guias := coalesce((v_pre ->> 'total_guias')::integer, 0);
  if v_total_guias = 0 then
    raise exception 'No hay guías para liquidar en el rango seleccionado' using errcode = '22023';
  end if;

  insert into legacy.tbl_nomina (usuario, "fechaInicial", "fechaFinal", fecha)
  values (v_usuario, (v_pre ->> 'desde')::date, (v_pre ->> 'hasta')::date, current_timestamp)
  returning id into v_nomina_id;

  insert into legacy.acciones (guia, usuario, accion, fecha)
  values (left('NOM-' || v_nomina_id::text, 20), v_usuario, left('NOMINA #' || v_nomina_id::text || ' (' || v_total_guias || ' guías)', 70), current_timestamp);

  return jsonb_build_object(
    'id', v_nomina_id,
    'desde', v_pre ->> 'desde',
    'hasta', v_pre ->> 'hasta',
    'total_guias', v_total_guias,
    'total_bruto', (v_pre ->> 'total_bruto')::bigint,
    'total_deducciones', (v_pre ->> 'total_deducciones')::bigint,
    'total_neto', (v_pre ->> 'total_neto')::bigint,
    'mensajeros_liquidados', jsonb_array_length(v_pre -> 'mensajeros')
  );
end;
$$;

revoke all on function public.mercurio_preliquidar_nomina(date, date, integer, boolean) from public, anon;
grant execute on function public.mercurio_preliquidar_nomina(date, date, integer, boolean) to authenticated;

revoke all on function public.mercurio_generar_nomina(date, date, integer, boolean) from public, anon;
grant execute on function public.mercurio_generar_nomina(date, date, integer, boolean) to authenticated;
