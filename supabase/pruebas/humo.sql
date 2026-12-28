-- Pruebas rápidas después de aplicar migraciones y datos de demostración.
-- Cualquier error detiene la verificación (psql -v ON_ERROR_STOP=1).
\set ON_ERROR_STOP 1
select 'tablero' as prueba, jsonb_typeof(public.tablero_gerencia()) = 'object' as ok;
select 'avisos' as prueba, count(*) >= 0 as ok from public.avisos();
select 'usuarios' as prueba, count(*) >= 0 as ok from public.usuarios_sistema();
do $$
begin
  if (select count(*) from public.clientes) = 0 then raise exception 'Los datos de demostración no cargaron clientes'; end if;
  if not exists (select 1 from pg_trigger where tgname = 'auditar' and tgrelid = 'public.clientes'::regclass) then
    raise exception 'Falta la auditoría en clientes';
  end if;
end $$;

-- Agua, campo y portal
select 'avisos de agua' as prueba, count(*) > 0 as ok from public.avisos_agua();
select 'búsqueda' as prueba, count(*) > 0 as ok from public.buscar_todo('santa');
do $$
declare v_cliente uuid := (select id from public.clientes order by codigo limit 1); v_clave text; v_eq uuid; v_a uuid; v_b uuid; v_id uuid;
begin
  -- Reglas de evaluación
  if public.evaluar_agua('< 0.05', null, 0.3) is not true or public.evaluar_agua('Presencia', null, 0) is not false
     or public.evaluar_agua('<0.05', null, 0.01) is not null or public.evaluar_agua('1,200', null, 1000) is not false then
    raise exception 'evaluar_agua no clasifica bien';
  end if;
  -- Un reintento del teléfono no duplica la orden
  v_eq := (select id from public.equipos_instalados where cliente_id = v_cliente order by serie limit 1);
  v_a := public.completar_visita(jsonb_build_object('clave_local','11111111-1111-1111-1111-111111111111','cliente_id',v_cliente,'trabajo_realizado','Prueba',
          'lecturas', jsonb_build_array(jsonb_build_object('equipo_id',v_eq,'tds_entrada','600','tds_salida','30'))));
  v_b := public.completar_visita(jsonb_build_object('clave_local','11111111-1111-1111-1111-111111111111','cliente_id',v_cliente));
  if v_a <> v_b then raise exception 'completar_visita duplicó la orden'; end if;
  if (select rechazo_pct from public.lecturas_equipo where orden_servicio_id = v_a) <> 95 then raise exception 'rechazo mal calculado'; end if;
  -- El portal solo responde con el enlace correcto y activo
  v_clave := public.activar_portal(v_cliente);
  if public.portal_cliente(v_clave)->>'cliente' is null then raise exception 'El portal no abre'; end if;
  if public.portal_cliente(v_clave)->'facturas' <> 'null'::jsonb then raise exception 'El portal muestra facturas sin permiso'; end if;
  if public.portal_cliente(repeat('a', 64)) is not null then raise exception 'El portal abre con una clave falsa'; end if;
  perform public.activar_portal(v_cliente, false);
  if public.portal_cliente(v_clave) is not null then raise exception 'El portal abre estando desactivado'; end if;
end $$;
-- Un visitante sin sesión no puede leer tablas del portal
do $$ begin
  set local role anon;
  begin
    perform 1 from public.portal_accesos;
    raise exception 'anon puede leer portal_accesos';
  exception when insufficient_privilege then null;
  end;
end $$;
