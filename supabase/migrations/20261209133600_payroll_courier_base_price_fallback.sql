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
      case
        when coalesce(p.valor_mensa, 0) > 0 then p.valor_mensa::bigint
        when coalesce(m.precio, 0) > 0 then round(m.precio)::bigint
        else 0::bigint
      end as valor_mensa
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
      count(*) filter (where estado in ('DEVOLUCION','RETORNO FISICO'))::integer as devoluciones,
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
