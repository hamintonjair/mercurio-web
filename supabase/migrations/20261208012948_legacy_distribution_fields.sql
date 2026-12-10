drop function if exists public.mercurio_cambiar_estado_guia(text, text, text);

create function public.mercurio_cambiar_estado_guia(
  p_guia text,
  p_estado text,
  p_motivo text default null,
  p_documento integer default null,
  p_fecha date default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actual text;
  v_usuario text := left(coalesce(auth.jwt() ->> 'email', auth.uid()::text, 'SIN ESPECIFICAR'), 70);
  v_motivo text := left(coalesce(nullif(btrim(p_motivo), ''), 'SIN MOTIVO'), 70);
  v_permitido boolean := false;
begin
  if not public.has_mercurio_access() then
    raise exception 'Acceso Mercurio requerido' using errcode = '42501';
  end if;
  if p_guia is null or p_estado not in ('VERIFICADO','LIBERADO','ENTREGA','DEVOLUCION','RETENIDO','FALTANTE') then
    raise exception 'Guía o estado inválido' using errcode = '22023';
  end if;

  select estado into v_actual from legacy.principal where guia = p_guia for update;
  if not found then
    raise exception 'No existe la guía %', p_guia using errcode = 'P0002';
  end if;

  v_permitido := case p_estado
    when 'VERIFICADO' then v_actual = 'BASE DE DATOS'
    when 'RETENIDO' then v_actual in ('BASE DE DATOS','VERIFICADO','LIBERADO')
    when 'FALTANTE' then v_actual = 'BASE DE DATOS'
    when 'ENTREGA' then v_actual in ('EN ZONA','DEVOLUCION')
    when 'DEVOLUCION' then v_actual in ('EN ZONA','DEVOLUCION','ENTREGA','ENTREGA EFECTIVA','ENTREGA BAJO PUERTA')
    when 'LIBERADO' then v_actual in ('EN ZONA','DEVOLUCION','ENTREGA','ENTREGA EFECTIVA','FALTANTE','RETENIDO')
    else false
  end;
  if not v_permitido then
    raise exception 'Transición no permitida: % → %', v_actual, p_estado using errcode = '22023';
  end if;
  if p_estado in ('RETENIDO','FALTANTE') and (p_documento is null or p_documento <= 0 or p_fecha is null) then
    raise exception 'Documento y fecha son obligatorios para retener o registrar faltante' using errcode = '22023';
  end if;
  if p_estado in ('ENTREGA','DEVOLUCION') and p_fecha is null then
    raise exception 'La fecha es obligatoria para entrega o devolución' using errcode = '22023';
  end if;
  if p_estado = 'ENTREGA' and v_actual = 'EN ZONA' and (p_documento is null or p_documento <= 0) then
    raise exception 'El documento de descargue es obligatorio para entregar desde zona' using errcode = '22023';
  end if;
  if p_estado = 'DEVOLUCION' and v_actual = 'EN ZONA' and (p_documento is null or p_documento <= 0) then
    raise exception 'El documento de descargue es obligatorio para devolver desde zona' using errcode = '22023';
  end if;

  update legacy.principal set
    estado_ant = v_actual,
    estado = p_estado,
    devolucion = case when p_estado = 'VERIFICADO' then 'N/A' else v_motivo end,
    f_verificacion = case when p_estado = 'VERIFICADO' then current_timestamp else f_verificacion end,
    f_liberacion = case when p_estado = 'LIBERADO' then current_timestamp else f_liberacion end,
    f_retorno = case when p_estado = 'DEVOLUCION' then current_timestamp else f_retorno end,
    fechaentrega = case when p_estado in ('ENTREGA','DEVOLUCION','FALTANTE','RETENIDO') then p_fecha else fechaentrega end,
    doc_descargue = case when p_documento is not null then p_documento else doc_descargue end,
    f_descargue = case when p_estado in ('FALTANTE','RETENIDO') or (p_estado in ('ENTREGA','DEVOLUCION') and v_actual = 'EN ZONA') then current_timestamp else f_descargue end
  where guia = p_guia;

  insert into legacy.gestion (guia, id_destinatario, estado, motivo, f_ingreso, f_estado, usuario, accion, cod_mensa)
  select p_guia, id_destinatario, p_estado, v_motivo, current_timestamp, current_timestamp,
    v_usuario, 'CAMBIO ESTADO WEB', coalesce(cod_mensa::text, '0')
  from legacy.principal where guia = p_guia;
  insert into legacy.acciones (guia, usuario, accion, fecha)
  values (p_guia, v_usuario, 'CAMBIO ESTADO WEB', current_timestamp);
end;
$$;

revoke all on function public.mercurio_cambiar_estado_guia(text, text, text, integer, date) from public, anon;
grant execute on function public.mercurio_cambiar_estado_guia(text, text, text, integer, date) to authenticated;
