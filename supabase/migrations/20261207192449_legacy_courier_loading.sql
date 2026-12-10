create or replace function public.mercurio_cargar_guia(
  p_guia text,
  p_cod_mensa integer,
  p_documento integer,
  p_zona text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actual text;
  v_mensajero text;
  v_usuario text := left(coalesce(auth.jwt() ->> 'email', auth.uid()::text, 'SIN ESPECIFICAR'), 70);
begin
  if not public.has_mercurio_access() then
    raise exception 'Acceso Mercurio requerido' using errcode = '42501';
  end if;
  if p_guia is null or p_cod_mensa is null or p_documento is null or p_documento <= 0
      or nullif(btrim(p_zona), '') is null or length(p_zona) > 10 then
    raise exception 'Guía, mensajero, documento y zona son obligatorios para el cargue' using errcode = '22023';
  end if;

  select coalesce(nullif(nombre, ''), concat_ws(' ', nombre1, nombre2, apellido1, apellido2))
    into v_mensajero
  from legacy.mensajero
  where cod_mensa = p_cod_mensa and activo = 's';
  if not found then
    raise exception 'El mensajero activo % no existe', p_cod_mensa using errcode = 'P0002';
  end if;

  select estado into v_actual from legacy.principal where guia = p_guia for update;
  if not found then
    raise exception 'No existe la guía %', p_guia using errcode = 'P0002';
  end if;
  if v_actual not in ('BASE DE DATOS', 'VERIFICADO', 'LIBERADO') then
    raise exception 'No se puede cargar una guía en estado %', v_actual using errcode = '22023';
  end if;

  update legacy.principal set
    estado_ant = v_actual,
    estado = 'EN ZONA',
    devolucion = 'N/A',
    cod_mensa = p_cod_mensa,
    mensajero = v_mensajero,
    doc_cargue = p_documento,
    f_cargue = current_timestamp,
    zona_cargue = p_zona
  where guia = p_guia;

  insert into legacy.gestion (guia, id_destinatario, estado, motivo, f_ingreso, f_estado, usuario, accion, cod_mensa)
  select p_guia, id_destinatario, 'EN ZONA', 'N/A', current_timestamp, current_timestamp,
    v_usuario, 'CARGUE MENSAJERO', p_cod_mensa::text
  from legacy.principal where guia = p_guia;
  insert into legacy.acciones (guia, usuario, accion, fecha)
  values (p_guia, v_usuario, 'CARGUE MENSAJERO', current_timestamp);
end;
$$;

revoke all on function public.mercurio_cargar_guia(text, integer, integer, text) from public, anon;
grant execute on function public.mercurio_cargar_guia(text, integer, integer, text) to authenticated;
