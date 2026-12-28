-- =====================================================================
-- Osmos ERP · Especialización en agua
--   1. Laboratorio: normas, fuentes (pozos) y análisis de agua evaluados
--   2. Trabajo de campo: lecturas, lista de verificación, fotos y firma
--   3. Salud de los equipos
--   4. Portal del cliente (enlace privado) y solicitudes de servicio
--   5. Búsqueda general y avisos de agua
-- Se puede ejecutar más de una vez sin duplicar nada.
-- =====================================================================

insert into public.consecutivos (clave, prefijo, relleno) values ('analisis', 'AA-', 4), ('solicitud', 'SS-', 4)
on conflict do nothing;

-- ---------------------------------------------------------------------
-- 1. LABORATORIO
-- ---------------------------------------------------------------------

-- Límites de referencia. Se pueden ajustar en Agua → Normas y límites.
create table if not exists public.parametros_agua (
  clave     text primary key,
  nombre    text not null,
  unidad    text,
  grupo     text not null check (grupo in ('fisico','mineral','metal','nutriente','microbiologico')),
  minimo    numeric,
  maximo    numeric,
  norma     text,           -- de dónde sale el límite
  efecto    text,           -- explicación para el cliente
  basico    boolean not null default false,  -- aparece de entrada en el formulario
  orden     integer not null default 100,
  id        uuid not null unique default gen_random_uuid()
);

insert into public.parametros_agua (clave, nombre, unidad, grupo, minimo, maximo, norma, efecto, basico, orden) values
  ('ph',           'pH',                        null,     'fisico',  6.5, 8.5,  'CAPRE (rango recomendado)', 'Fuera de rango corroe tuberías o deja incrustaciones, y resta eficacia al cloro.', true, 10),
  ('tds',          'Sólidos disueltos (TDS)',   'mg/L',   'fisico',  null, 1000, 'CAPRE', 'Mal sabor y depósitos. Es la medida general de cuántas sales trae el agua.', true, 20),
  ('conductividad','Conductividad',             'µS/cm',  'fisico',  null, null, 'Referencia, sin límite', 'Indica la cantidad de sales disueltas.', false, 25),
  ('turbidez',     'Turbidez',                  'UNT',    'fisico',  null, 5,    'CAPRE', 'Agua turbia. Las partículas protegen a las bacterias de la desinfección.', true, 30),
  ('color',        'Color verdadero',           'Pt-Co',  'fisico',  null, 15,   'CAPRE', 'Agua con tinte por materia orgánica, hierro o manganeso.', false, 35),
  ('dureza',       'Dureza total (CaCO₃)',      'mg/L',   'mineral', null, 400,  'CAPRE (valor recomendado)', 'Sarro en calentadores, duchas y tuberías; gasta más jabón y acorta la vida de los equipos.', true, 40),
  ('calcio',       'Calcio',                    'mg/L',   'mineral', null, null, 'Referencia, sin límite', 'Junto al magnesio forma la dureza.', false, 45),
  ('magnesio',     'Magnesio',                  'mg/L',   'mineral', null, 50,   'CAPRE', 'Aporta dureza y sabor amargo en exceso.', false, 46),
  ('alcalinidad',  'Alcalinidad (CaCO₃)',       'mg/L',   'mineral', null, null, 'Referencia, sin límite', 'Con dureza alta favorece las incrustaciones.', false, 47),
  ('cloruros',     'Cloruros',                  'mg/L',   'mineral', null, 250,  'CAPRE', 'Sabor salado y corrosión. En pozos costeros puede señalar intrusión de agua de mar.', true, 50),
  ('sulfatos',     'Sulfatos',                  'mg/L',   'mineral', null, 250,  'CAPRE', 'Sabor amargo y efecto laxante en exceso.', true, 55),
  ('sodio',        'Sodio',                     'mg/L',   'mineral', null, 200,  'CAPRE', 'Sabor salado; importa a quien lleva dieta baja en sodio.', false, 56),
  ('silice',       'Sílice',                    'mg/L',   'mineral', null, null, 'Referencia, sin límite', 'No afecta la salud, pero ensucia las membranas de ósmosis.', false, 58),
  ('hierro',       'Hierro',                    'mg/L',   'metal',   null, 0.3,  'CAPRE', 'Manchas rojizas, sabor metálico y obstrucción de tuberías y resinas.', true, 60),
  ('manganeso',    'Manganeso',                 'mg/L',   'metal',   null, 0.08, 'OMS 2022 (provisional); CAPRE admite 0.5', 'Manchas negras. En exceso preocupa sobre todo en bebés.', true, 65),
  ('sulfuro',      'Sulfuro de hidrógeno',      'mg/L',   'metal',   null, 0.05, 'CAPRE', 'Olor a huevo podrido y corrosión.', false, 68),
  ('arsenico',     'Arsénico',                  'mg/L',   'metal',   null, 0.01, 'CAPRE / OMS', 'Riesgo para la salud con consumo prolongado.', false, 70),
  ('plomo',        'Plomo',                     'mg/L',   'metal',   null, 0.01, 'CAPRE / OMS', 'Tóxico, en especial para niños.', false, 71),
  ('cromo',        'Cromo total',               'mg/L',   'metal',   null, 0.05, 'CAPRE / OMS', 'Riesgo para la salud con consumo prolongado.', false, 72),
  ('cadmio',       'Cadmio',                    'mg/L',   'metal',   null, 0.003,'CAPRE / OMS', 'Afecta los riñones con consumo prolongado.', false, 73),
  ('mercurio',     'Mercurio',                  'mg/L',   'metal',   null, 0.001,'CAPRE', 'Tóxico para el sistema nervioso.', false, 74),
  ('fluoruro',     'Fluoruro',                  'mg/L',   'metal',   null, 1.5,  'OMS; CAPRE pide 0.7 a 25–30 °C', 'En exceso mancha los dientes y afecta los huesos.', false, 76),
  ('nitratos',     'Nitratos (NO₃)',            'mg/L',   'nutriente', null, 50, 'CAPRE / OMS', 'Contaminación por abonos o aguas negras. Peligroso para bebés.', true, 80),
  ('nitritos',     'Nitritos (NO₂)',            'mg/L',   'nutriente', null, 3,  'OMS; CAPRE pide 0.1 si no se combina con nitratos', 'Señal de contaminación reciente. Peligroso para bebés.', false, 81),
  ('amonio',       'Amonio',                    'mg/L',   'nutriente', null, 0.5,'CAPRE', 'Suele indicar contaminación con aguas negras.', false, 82),
  ('cloro',        'Cloro residual libre',      'mg/L',   'microbiologico', null, 1, 'CAPRE (recomendado 0.5)', 'Protege el agua hasta la llave; en exceso da olor y daña las membranas.', false, 88),
  ('coliformes',   'Coliformes totales',        'por 100 mL', 'microbiologico', null, 0, 'CAPRE (agua tratada)', 'Indica que pueden entrar bacterias al agua.', true, 90),
  ('ecoli',        'E. coli / coliformes fecales','por 100 mL','microbiologico', null, 0, 'CAPRE / OMS', 'Contaminación fecal: el agua no se debe beber sin desinfectar.', true, 91)
on conflict (clave) do nothing;

-- Fuentes de agua del cliente. Para los pozos guarda la ficha técnica.
create table if not exists public.fuentes_agua (
  id                 uuid primary key default gen_random_uuid(),
  cliente_id         uuid references public.clientes(id) on delete cascade,
  prospecto_id       uuid references public.prospectos(id) on delete set null,
  nombre             text not null,
  tipo               text not null default 'pozo' check (tipo in ('pozo','red','cisterna','camion','rio','residual','otro')),
  sector             text,
  ciudad             text,
  latitud            numeric(9,6),
  longitud           numeric(9,6),
  profundidad_pies   numeric(8,1),
  diametro_pulg      numeric(6,2),
  nivel_estatico_pies numeric(8,1),
  nivel_dinamico_pies numeric(8,1),
  caudal_gpm         numeric(8,1),
  bomba              text,
  anio_perforacion   integer,
  perforador         text,
  notas              text,
  activa             boolean not null default true,
  created_at         timestamptz not null default now(),
  constraint fuente_tiene_dueno check (cliente_id is not null or prospecto_id is not null)
);

alter table public.analisis_agua add column if not exists codigo text;
alter table public.analisis_agua add column if not exists fuente_id uuid references public.fuentes_agua(id) on delete set null;
alter table public.analisis_agua add column if not exists equipo_id uuid references public.equipos_instalados(id) on delete set null;
alter table public.analisis_agua add column if not exists tipo text not null default 'laboratorio';
alter table public.analisis_agua add column if not exists uso text not null default 'consumo';
alter table public.analisis_agua add column if not exists diseno jsonb;
alter table public.analisis_agua add column if not exists creado_por uuid references public.perfiles(id) default auth.uid();
update public.analisis_agua set codigo = public.siguiente_codigo('analisis') where codigo is null;
alter table public.analisis_agua alter column codigo set default public.siguiente_codigo('analisis');

alter table public.analisis_parametros add column if not exists clave text references public.parametros_agua(clave) on update cascade;
alter table public.analisis_parametros add column if not exists num_crudo numeric;
alter table public.analisis_parametros add column if not exists num_tratado numeric;
alter table public.analisis_parametros add column if not exists cumple_crudo boolean;

alter table public.cotizaciones add column if not exists analisis_id uuid references public.analisis_agua(id) on delete set null;
alter table public.productos add column if not exists etapa_tratamiento text;
alter table public.clientes add column if not exists latitud numeric(9,6);
alter table public.clientes add column if not exists longitud numeric(9,6);

-- "< 0.05" → 0.05 · "Ausencia" → 0 · "Presencia" → 1 · "1,200" → 1200
create or replace function public.numero_agua(v text)
returns numeric language sql immutable as $$
  select case
    when v is null or btrim(v) = '' then null
    when lower(btrim(v)) in ('ausencia','ausente','negativo','no detectado','no detectable','nd','n.d.','no se detecta') then 0
    when lower(btrim(v)) in ('presencia','presente','positivo') then 1
    else nullif(substring(replace(v, ',', '') from '[0-9]+\.?[0-9]*'), '')::numeric
  end
$$;

-- ¿Cumple el límite? Null cuando no se puede saber (sin dato, sin límite, o "< 1" con límite 0.01).
create or replace function public.evaluar_agua(v text, p_min numeric, p_max numeric)
returns boolean language sql immutable as $$
  select case
    when public.numero_agua(v) is null or (p_min is null and p_max is null) then null
    when btrim(v) like '<%' and p_max is not null and public.numero_agua(v) > p_max
      then case when p_max = 0 and public.numero_agua(v) <= 2 then true end   -- "< 1" o "< 1.8" en microbiología = no detectado
    else (p_min is null or public.numero_agua(v) >= p_min) and (p_max is null or public.numero_agua(v) <= p_max)
  end
$$;

-- Reconoce el parámetro aunque se haya escrito con texto libre.
create or replace function public.clave_parametro(v text)
returns text language sql immutable as $$
  select case
    when v ilike 'TDS%' or v ilike '%lidos disueltos%' then 'tds'
    when v ilike 'dureza%' then 'dureza'
    when v ilike 'hierro%' then 'hierro'
    when v ilike 'mangan%' then 'manganeso'
    when lower(v) = 'ph' then 'ph'
    when v ilike 'coliformes tot%' then 'coliformes'
    when v ilike '%e%coli%' or v ilike 'coliformes fec%' then 'ecoli'
    when v ilike 'nitrato%' then 'nitratos'
    when v ilike 'cloruro%' then 'cloruros'
    when v ilike 'sulfato%' then 'sulfatos'
    when v ilike 'turb%' then 'turbidez' end
$$;

create or replace function public.tg_evaluar_parametro()
returns trigger language plpgsql set search_path = public as $$
declare n parametros_agua%rowtype;
begin
  new.clave := coalesce(new.clave, clave_parametro(new.parametro));
  if new.clave is null then return new; end if;
  select * into n from parametros_agua where clave = new.clave;
  if not found then return new; end if;
  new.parametro := n.nombre;
  new.unidad := n.unidad;
  new.num_crudo := numero_agua(new.valor_crudo);
  new.num_tratado := numero_agua(new.valor_tratado);
  new.cumple_crudo := evaluar_agua(new.valor_crudo, n.minimo, n.maximo);
  new.cumple := evaluar_agua(new.valor_tratado, n.minimo, n.maximo);
  return new;
end $$;

drop trigger if exists evaluar_parametro on public.analisis_parametros;
create trigger evaluar_parametro before insert or update on public.analisis_parametros
  for each row execute function public.tg_evaluar_parametro();

-- Relaciona los análisis anteriores (texto libre) con la tabla de normas.
update public.analisis_parametros set clave = public.clave_parametro(parametro) where clave is null;

-- Guarda un análisis con sus parámetros.
-- p = { id?, cliente_id?, prospecto_id?, oportunidad_id?, fuente_id?, equipo_id?, fecha, tipo, uso, laboratorio, fuente,
--       archivo_url, notas, diseno, parametros: [{ clave, crudo, tratado }] }
create or replace function public.guardar_analisis(p jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid := nullif(p->>'id','')::uuid; x jsonb;
begin
  if not tiene_rol('ventas','tecnico') then raise exception 'Sin permiso'; end if;
  if nullif(p->>'cliente_id','') is null and nullif(p->>'prospecto_id','') is null then
    raise exception 'Seleccione el cliente o prospecto';
  end if;
  if not exists (select 1 from jsonb_array_elements(coalesce(p->'parametros','[]')) e
                  where coalesce(e->>'crudo','') <> '' or coalesce(e->>'tratado','') <> '') then
    raise exception 'Escriba al menos un resultado';
  end if;
  if v_id is null then
    insert into analisis_agua (cliente_id) values (null) returning id into v_id;
  elsif not exists (select 1 from analisis_agua where id = v_id) then
    raise exception 'Análisis no encontrado';
  end if;
  update analisis_agua set
    cliente_id = nullif(p->>'cliente_id','')::uuid, prospecto_id = nullif(p->>'prospecto_id','')::uuid,
    oportunidad_id = nullif(p->>'oportunidad_id','')::uuid, fuente_id = nullif(p->>'fuente_id','')::uuid,
    equipo_id = nullif(p->>'equipo_id','')::uuid, fecha = coalesce(nullif(p->>'fecha','')::date, current_date),
    tipo = coalesce(nullif(p->>'tipo',''), 'laboratorio'), uso = coalesce(nullif(p->>'uso',''), 'consumo'),
    laboratorio = nullif(p->>'laboratorio',''), fuente = nullif(p->>'fuente',''),
    archivo_url = nullif(p->>'archivo_url',''), notas = nullif(p->>'notas',''),
    diseno = coalesce(p->'diseno', diseno)
  where id = v_id;
  delete from analisis_parametros where analisis_id = v_id and clave is not null;
  for x in select * from jsonb_array_elements(p->'parametros') loop
    continue when coalesce(x->>'crudo','') = '' and coalesce(x->>'tratado','') = '';
    insert into analisis_parametros (analisis_id, clave, parametro, valor_crudo, valor_tratado)
    values (v_id, x->>'clave', x->>'clave', nullif(btrim(x->>'crudo'),''), nullif(btrim(x->>'tratado'),''));
  end loop;
  return v_id;
end $$;

-- Guarda solo el dimensionamiento del sistema.
create or replace function public.guardar_diseno_analisis(p_id uuid, p_diseno jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not tiene_rol('ventas','tecnico') then raise exception 'Sin permiso'; end if;
  update analisis_agua set diseno = p_diseno where id = p_id;
end $$;

create or replace view public.v_analisis_agua with (security_invoker = true) as
select a.id, a.codigo, a.fecha, a.tipo, a.uso, a.laboratorio, a.cliente_id, a.prospecto_id, a.equipo_id, a.fuente_id,
       coalesce(c.nombre, p.empresa, p.nombre) as cliente,
       coalesce(f.nombre, a.fuente) as fuente, f.sector, coalesce(f.ciudad, c.ciudad, p.ciudad) as ciudad,
       count(ap.id) as parametros,
       count(*) filter (where ap.cumple_crudo = false) as fuera_crudo,
       count(*) filter (where ap.cumple = false) as fuera_tratado,
       count(*) filter (where ap.valor_tratado is not null) as con_tratada,
       case when count(*) filter (where ap.valor_tratado is not null) > 0
            then case when bool_or(ap.cumple = false) then 'no_cumple' else 'cumple' end
            when bool_or(ap.cumple_crudo = false) then 'requiere_tratamiento'
            else 'dentro_de_limites' end as resultado
  from public.analisis_agua a
  left join public.clientes c on c.id = a.cliente_id
  left join public.prospectos p on p.id = a.prospecto_id
  left join public.fuentes_agua f on f.id = a.fuente_id
  left join public.analisis_parametros ap on ap.analisis_id = a.id
 group by a.id, c.nombre, c.ciudad, p.empresa, p.nombre, p.ciudad, f.nombre, f.sector, f.ciudad;

-- Cómo es el agua cruda en cada zona: sirve para vender sabiendo qué se va a encontrar.
create or replace view public.v_agua_por_zona with (security_invoker = true) as
select coalesce(f.ciudad, c.ciudad, p.ciudad, 'Sin ciudad') as ciudad,
       coalesce(f.sector, '—') as sector,
       count(distinct a.id) as analisis,
       round(avg(ap.num_crudo) filter (where ap.clave = 'dureza'), 0) as dureza,
       round(avg(ap.num_crudo) filter (where ap.clave = 'tds'), 0) as tds,
       round(avg(ap.num_crudo) filter (where ap.clave = 'hierro'), 2) as hierro,
       round(avg(ap.num_crudo) filter (where ap.clave = 'nitratos'), 1) as nitratos,
       round(100.0 * count(distinct a.id) filter (where ap.clave in ('coliformes','ecoli') and ap.cumple_crudo = false)
             / nullif(count(distinct a.id) filter (where ap.clave in ('coliformes','ecoli') and ap.valor_crudo is not null), 0), 0) as con_bacterias_pct
  from public.analisis_agua a
  join public.analisis_parametros ap on ap.analisis_id = a.id and ap.valor_crudo is not null
  left join public.fuentes_agua f on f.id = a.fuente_id
  left join public.clientes c on c.id = a.cliente_id
  left join public.prospectos p on p.id = a.prospecto_id
 group by 1, 2;

-- ---------------------------------------------------------------------
-- 2. TRABAJO DE CAMPO
-- ---------------------------------------------------------------------

alter table public.equipos_instalados add column if not exists tipo text;
create or replace function public.tipo_equipo(v text)
returns text language sql immutable as $$
  select case
    when v ilike '%smosis%' then 'osmosis'
    when v ilike '%suaviz%' or v ilike '%ablandad%' then 'suavizador'
    when v ~* '\mUV\M' or v ilike '%ultravioleta%' then 'uv'
    when v ilike '%clor%' then 'clorador'
    when v ilike '%filtro%' or v ilike '%carb%' or v ilike '%lecho%' then 'filtro'
    when v ilike '%bomba%' then 'bomba'
    else 'otro' end
$$;
create or replace function public.tg_tipo_equipo()
returns trigger language plpgsql set search_path = public as $$
begin
  new.tipo := coalesce(new.tipo, tipo_equipo(new.descripcion));
  return new;
end $$;
drop trigger if exists tipo_equipo on public.equipos_instalados;
create trigger tipo_equipo before insert or update on public.equipos_instalados
  for each row execute function public.tg_tipo_equipo();
update public.equipos_instalados set tipo = public.tipo_equipo(descripcion) where tipo is null;

alter table public.ordenes_servicio add column if not exists clave_local uuid;
alter table public.ordenes_servicio add column if not exists hora_inicio timestamptz;
alter table public.ordenes_servicio add column if not exists hora_fin timestamptz;
alter table public.ordenes_servicio add column if not exists verificacion jsonb;
alter table public.ordenes_servicio add column if not exists recibido_por text;
create unique index if not exists ordenes_clave_local on public.ordenes_servicio (clave_local);

create table if not exists public.lecturas_equipo (
  id                  uuid primary key default gen_random_uuid(),
  equipo_id           uuid not null references public.equipos_instalados(id) on delete cascade,
  orden_servicio_id   uuid references public.ordenes_servicio(id) on delete cascade,
  fecha               date not null default current_date,
  tds_entrada         numeric(10,1),
  tds_salida          numeric(10,1),
  presion_entrada     numeric(8,1),   -- psi antes de los prefiltros
  presion_salida      numeric(8,1),   -- psi después de los prefiltros
  presion_membrana    numeric(8,1),
  caudal_producto     numeric(8,2),   -- gpm
  caudal_rechazo      numeric(8,2),   -- gpm
  ph                  numeric(5,2),
  cloro               numeric(6,2),
  dureza_salida       numeric(8,1),
  rechazo_pct         numeric generated always as (case when tds_entrada > 0 and tds_salida is not null then round(100 * (1 - tds_salida / tds_entrada), 1) end) stored,
  recuperacion_pct    numeric generated always as (case when coalesce(caudal_producto,0) + coalesce(caudal_rechazo,0) > 0 and caudal_producto is not null and caudal_rechazo is not null
                                                        then round(100 * caudal_producto / (caudal_producto + caudal_rechazo), 1) end) stored,
  caida_presion       numeric generated always as (presion_entrada - presion_salida) stored,
  created_at          timestamptz not null default now()
);
create index if not exists lecturas_por_equipo on public.lecturas_equipo (equipo_id, fecha desc);

insert into public.parametros (clave, valor, descripcion) values
  ('rechazo_minimo_osmosis_pct', 90, 'Ósmosis: rechazo de sales mínimo antes de alertar'),
  ('caida_presion_maxima_psi',   15, 'Prefiltros: caída de presión máxima antes de cambiarlos'),
  ('dureza_maxima_suavizada',    17, 'Suavizador: dureza máxima a la salida (mg/L; 17 = 1 grano)'),
  ('dias_max_sin_lectura',       90, 'Días sin mediciones antes de alertar')
on conflict do nothing;

-- Empleado del usuario que está conectado.
create or replace function public.mi_empleado()
returns uuid language sql stable security definer set search_path = public as $$
  select id from empleados where perfil_id = auth.uid() limit 1
$$;

-- Cierra una visita desde el teléfono: orden de servicio + insumos + lecturas + fotos + firma.
-- "clave_local" evita duplicados si el teléfono reintenta el envío.
create or replace function public.completar_visita(p jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_os uuid; v_clave uuid := nullif(p->>'clave_local','')::uuid; l jsonb; v_cliente uuid := nullif(p->>'cliente_id','')::uuid;
  n numeric[]; v_fecha date := coalesce(nullif(p->>'fecha','')::date, current_date);
begin
  if not tiene_rol('ventas','tecnico') then raise exception 'Sin permiso'; end if;
  if v_clave is not null then
    select id into v_os from ordenes_servicio where clave_local = v_clave;
    if found then return v_os; end if;
  end if;

  v_os := registrar_orden_servicio(p || jsonb_build_object('tecnico_id', coalesce(nullif(p->>'tecnico_id',''), mi_empleado()::text)));

  update ordenes_servicio set
    clave_local = v_clave, recibido_por = nullif(p->>'recibido_por',''), verificacion = p->'verificacion',
    hora_inicio = nullif(p->>'hora_inicio','')::timestamptz, hora_fin = coalesce(nullif(p->>'hora_fin','')::timestamptz, now()),
    firma_url = nullif(p->>'firma',''),
    fotos = (select array_agg(value) from jsonb_array_elements_text(coalesce(p->'fotos','[]')))
  where id = v_os;

  for l in select * from jsonb_array_elements(coalesce(p->'lecturas','[]')) loop
    if not exists (select 1 from equipos_instalados where id = (l->>'equipo_id')::uuid and cliente_id = v_cliente) then
      raise exception 'El equipo no pertenece a este cliente';
    end if;
    insert into lecturas_equipo (equipo_id, orden_servicio_id, fecha, tds_entrada, tds_salida, presion_entrada, presion_salida,
                                 presion_membrana, caudal_producto, caudal_rechazo, ph, cloro, dureza_salida)
    values ((l->>'equipo_id')::uuid, v_os, v_fecha,
      nullif(l->>'tds_entrada','')::numeric, nullif(l->>'tds_salida','')::numeric, nullif(l->>'presion_entrada','')::numeric,
      nullif(l->>'presion_salida','')::numeric, nullif(l->>'presion_membrana','')::numeric, nullif(l->>'caudal_producto','')::numeric,
      nullif(l->>'caudal_rechazo','')::numeric, nullif(l->>'ph','')::numeric, nullif(l->>'cloro','')::numeric, nullif(l->>'dureza_salida','')::numeric);
  end loop;

  if nullif(p->>'latitud','') is not null then
    update clientes set latitud = (p->>'latitud')::numeric, longitud = (p->>'longitud')::numeric where id = v_cliente and latitud is null;
  end if;
  return v_os;
end $$;

-- Mueve o reasigna una visita.
create or replace function public.mover_visita(p_visita uuid, p_fecha date, p_tecnico uuid default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not tiene_rol('ventas','tecnico') then raise exception 'Sin permiso'; end if;
  update visitas set fecha_programada = coalesce(p_fecha, fecha_programada), tecnico_id = coalesce(p_tecnico, tecnico_id)
   where id = p_visita and estado = 'programada';
  if not found then raise exception 'Solo se pueden mover visitas programadas'; end if;
end $$;

-- ---------------------------------------------------------------------
-- 3. SALUD DE LOS EQUIPOS
-- ---------------------------------------------------------------------
create or replace view public.v_salud_equipos with (security_invoker = true) as
with p as (
  select coalesce(max(valor) filter (where clave = 'rechazo_minimo_osmosis_pct'), 90) as rechazo,
         coalesce(max(valor) filter (where clave = 'caida_presion_maxima_psi'), 15) as caida,
         coalesce(max(valor) filter (where clave = 'dureza_maxima_suavizada'), 17) as dureza,
         coalesce(max(valor) filter (where clave = 'dias_max_sin_lectura'), 90) as dias
    from public.parametros
), x as (
  select e.id as equipo_id, e.serie, e.descripcion as equipo, e.tipo, e.estado, e.cliente_id, c.nombre as cliente, c.telefono, c.email,
         l.fecha as ultima_lectura, l.rechazo_pct, l.caida_presion, l.dureza_salida, l.tds_salida,
         (select count(*) from public.equipo_componentes k where k.equipo_id = e.id and k.proximo_reemplazo < current_date) as vencidos,
         array_remove(array[
           case when e.tipo = 'osmosis' and l.rechazo_pct < p.rechazo then 'Rechazo de sales bajo (' || l.rechazo_pct || '%): revisar membranas' end,
           case when l.caida_presion >= p.caida then 'Prefiltros tapados: caída de ' || l.caida_presion || ' psi' end,
           case when e.tipo = 'suavizador' and l.dureza_salida > p.dureza then 'Sale agua dura (' || l.dureza_salida || ' mg/L): revisar sal y regeneración' end,
           case when l.fecha is not null and l.fecha < current_date - p.dias::int then 'Sin mediciones desde ' || to_char(l.fecha, 'DD/MM/YYYY') end
         ], null) as hallazgos
    from public.equipos_instalados e
    cross join p
    join public.clientes c on c.id = e.cliente_id
    left join lateral (select * from public.lecturas_equipo q where q.equipo_id = e.id order by q.fecha desc, q.created_at desc limit 1) l on true
   where e.estado <> 'retirado'
)
select *,
       greatest(0, 100 - 30 * cardinality(hallazgos) - least(vencidos, 3) * 15)::int as salud,
       case when ultima_lectura is null and vencidos = 0 then 'sin_datos'
            when 100 - 30 * cardinality(hallazgos) - least(vencidos, 3) * 15 > 85 then 'buena'
            when 100 - 30 * cardinality(hallazgos) - least(vencidos, 3) * 15 >= 60 then 'atencion'
            else 'critica' end as condicion
  from x;

-- ---------------------------------------------------------------------
-- 4. PORTAL DEL CLIENTE
-- Enlace privado, sin contraseña, que el equipo de Osmos activa por cliente
-- y puede revocar cuando quiera. Solo expone lo que devuelve portal_cliente().
-- ---------------------------------------------------------------------
create table if not exists public.portal_accesos (
  cliente_id    uuid primary key references public.clientes(id) on delete cascade,
  clave         text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  activo        boolean not null default true,
  ver_facturas  boolean not null default false,
  ultimo_uso    timestamptz,
  creado_en     timestamptz not null default now()
);

create table if not exists public.solicitudes_servicio (
  id          uuid primary key default gen_random_uuid(),
  codigo      text not null unique default public.siguiente_codigo('solicitud'),
  cliente_id  uuid not null references public.clientes(id) on delete cascade,
  tipo        text not null check (tipo in ('averia','mantenimiento','analisis','cotizacion','consulta')),
  mensaje     text not null,
  contacto    text,
  telefono    text,
  estado      text not null default 'nueva' check (estado in ('nueva','en_proceso','atendida','descartada')),
  respuesta   text,
  creado_en   timestamptz not null default now()
);

create or replace function public.activar_portal(p_cliente uuid, p_activo boolean default true, p_facturas boolean default false, p_renovar boolean default false)
returns text language plpgsql security definer set search_path = public as $$
declare v text;
begin
  if not tiene_rol('ventas') then raise exception 'Sin permiso'; end if;
  insert into portal_accesos (cliente_id, activo, ver_facturas) values (p_cliente, p_activo, p_facturas)
  on conflict (cliente_id) do update set activo = excluded.activo, ver_facturas = excluded.ver_facturas,
    clave = case when p_renovar then replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') else portal_accesos.clave end
  returning clave into v;
  return v;
end $$;

create or replace function public.portal_cliente(p_clave text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a portal_accesos%rowtype; r jsonb;
begin
  if length(coalesce(p_clave,'')) < 40 then return null; end if;
  select * into a from portal_accesos where clave = p_clave and activo;
  if not found then return null; end if;
  update portal_accesos set ultimo_uso = now() where cliente_id = a.cliente_id;

  select jsonb_build_object(
    'cliente', c.nombre, 'ciudad', c.ciudad,
    'empresa', (select jsonb_build_object('nombre', razon_social, 'telefono', telefono, 'whatsapp', whatsapp, 'email', email) from empresa where id = 1),
    'iguala', (select jsonb_build_object('codigo', codigo, 'descripcion', descripcion, 'frecuencia', frecuencia_visita, 'vence', fecha_fin)
                 from igualas where cliente_id = c.id and estado in ('vigente','por_renovar') order by fecha_inicio desc limit 1),
    'proxima_visita', (select min(fecha_programada) from visitas where cliente_id = c.id and estado = 'programada' and fecha_programada >= current_date),
    'equipos', coalesce((select jsonb_agg(jsonb_build_object('equipo', s.equipo, 'serie', s.serie, 'condicion', s.condicion, 'ultima_lectura', s.ultima_lectura,
                           'tds_salida', s.tds_salida, 'rechazo', case when s.tipo = 'osmosis' then s.rechazo_pct end,
                           'proximo_cambio', (select jsonb_build_object('nombre', k.descripcion, 'fecha', k.proximo_reemplazo) from equipo_componentes k
                                               where k.equipo_id = s.equipo_id and k.proximo_reemplazo is not null order by k.proximo_reemplazo limit 1)) order by s.equipo)
                         from v_salud_equipos s where s.cliente_id = c.id), '[]'),
    'analisis', coalesce((select jsonb_agg(y order by y->>'fecha' desc) from (
                  select jsonb_build_object('codigo', q.codigo, 'fecha', q.fecha, 'laboratorio', q.laboratorio, 'tipo', q.tipo,
                         'parametros', (select jsonb_agg(jsonb_build_object('nombre', ap.parametro, 'unidad', ap.unidad, 'crudo', ap.valor_crudo, 'tratado', ap.valor_tratado,
                                                 'maximo', n.maximo, 'minimo', n.minimo, 'cumple', coalesce(ap.cumple, case when ap.valor_tratado is null then ap.cumple_crudo end), 'efecto', n.efecto) order by n.orden)
                                          from analisis_parametros ap left join parametros_agua n on n.clave = ap.clave where ap.analisis_id = q.id)) as y
                    from analisis_agua q where q.cliente_id = c.id order by q.fecha desc limit 6) t), '[]'),
    'servicios', coalesce((select jsonb_agg(y) from (
                  select jsonb_build_object('numero', o.numero, 'fecha', o.fecha, 'tipo', o.tipo, 'trabajo', o.trabajo_realizado, 'observaciones', o.observaciones) as y
                    from ordenes_servicio o where o.cliente_id = c.id and o.estado <> 'cancelada' order by o.fecha desc limit 12) t), '[]'),
    'facturas', case when a.ver_facturas then coalesce((select jsonb_agg(jsonb_build_object('numero', f.numero, 'ncf', f.ncf, 'fecha', f.fecha, 'vence', f.vence, 'saldo', f.saldo) order by f.vence)
                  from facturas f where f.cliente_id = c.id and f.saldo > 0 and f.estado not in ('anulada','borrador')), '[]') end,
    'solicitudes', coalesce((select jsonb_agg(y) from (select jsonb_build_object('codigo', s.codigo, 'fecha', s.creado_en, 'tipo', s.tipo, 'mensaje', s.mensaje, 'estado', s.estado, 'respuesta', s.respuesta) as y
                  from solicitudes_servicio s where s.cliente_id = c.id order by s.creado_en desc limit 5) t), '[]')
  ) into r from clientes c where c.id = a.cliente_id;
  return r;
end $$;

create or replace function public.portal_solicitar(p_clave text, p_tipo text, p_mensaje text, p_contacto text default null, p_telefono text default null)
returns text language plpgsql security definer set search_path = public as $$
declare v_cliente uuid; v text;
begin
  if length(coalesce(p_clave,'')) < 40 then raise exception 'Enlace no válido'; end if;
  select cliente_id into v_cliente from portal_accesos where clave = p_clave and activo;
  if v_cliente is null then raise exception 'Enlace no válido'; end if;
  if length(btrim(coalesce(p_mensaje,''))) < 5 then raise exception 'Cuéntenos qué necesita'; end if;
  if (select count(*) from solicitudes_servicio where cliente_id = v_cliente and creado_en > now() - interval '1 day') >= 8 then
    raise exception 'Ya recibimos varias solicitudes hoy. Llámenos y le atendemos.';
  end if;
  insert into solicitudes_servicio (cliente_id, tipo, mensaje, contacto, telefono)
  values (v_cliente, p_tipo, left(btrim(p_mensaje), 1500), left(p_contacto, 120), left(p_telefono, 40)) returning codigo into v;
  return v;
end $$;

-- ---------------------------------------------------------------------
-- 5. BÚSQUEDA GENERAL Y AVISOS
-- ---------------------------------------------------------------------
create or replace function public.buscar_todo(q text)
returns table (tipo text, titulo text, detalle text, enlace text)
language sql stable set search_path = public as $$
  with b as (select '%' || replace(replace(btrim(q), '%', ''), '_', '\_') || '%' as t where length(btrim(q)) >= 2)
  (select 'Cliente', c.nombre, concat_ws(' · ', c.codigo, c.ciudad, c.telefono), '/cliente/?id=' || c.id from clientes c, b
    where c.nombre ilike t or c.codigo ilike t or c.rnc_cedula ilike t or c.telefono ilike t order by c.nombre limit 6)
  union all
  (select 'Prospecto', coalesce(p.empresa, p.nombre), concat_ws(' · ', p.codigo, p.interes), '/prospectos/?id=' || p.id from prospectos p, b
    where p.estado not in ('convertido') and (p.nombre ilike t or p.empresa ilike t or p.codigo ilike t or p.telefono ilike t) limit 4)
  union all
  (select 'Equipo', e.descripcion, concat_ws(' · ', e.serie, c.nombre), '/equipo/?id=' || e.id from equipos_instalados e join clientes c on c.id = e.cliente_id, b
    where e.serie ilike t or e.descripcion ilike t limit 5)
  union all
  (select 'Cotización', o.numero, concat_ws(' · ', coalesce(c.nombre, p.empresa, p.nombre), to_char(o.fecha, 'DD/MM/YYYY')), '/cotizacion/?id=' || o.id
     from cotizaciones o left join clientes c on c.id = o.cliente_id left join prospectos p on p.id = o.prospecto_id, b
    where o.numero ilike t or c.nombre ilike t or p.empresa ilike t order by o.fecha desc limit 4)
  union all
  (select 'Factura', f.numero, concat_ws(' · ', f.ncf, c.nombre), '/imprimir/?doc=factura&id=' || f.id from facturas f join clientes c on c.id = f.cliente_id, b
    where f.numero ilike t or f.ncf ilike t order by f.fecha desc limit 4)
  union all
  (select 'Iguala', i.codigo, concat_ws(' · ', c.nombre, i.descripcion), '/iguala/?id=' || i.id from igualas i join clientes c on c.id = i.cliente_id, b
    where i.codigo ilike t or c.nombre ilike t limit 3)
  union all
  (select 'Orden', o.numero, concat_ws(' · ', c.nombre, to_char(o.fecha, 'DD/MM/YYYY')), '/orden/?id=' || o.id from ordenes_servicio o join clientes c on c.id = o.cliente_id, b
    where o.numero ilike t order by o.fecha desc limit 3)
  union all
  (select 'Análisis', a.codigo, concat_ws(' · ', a.cliente, to_char(a.fecha, 'DD/MM/YYYY')), '/analisis/?id=' || a.id from v_analisis_agua a, b
    where a.codigo ilike t or a.cliente ilike t order by a.fecha desc limit 3)
  union all
  (select 'Producto', p.nombre, p.codigo, '/editar/?f=compras/catalogo&id=' || p.id from productos p, b
    where p.activo and (p.nombre ilike t or p.codigo ilike t) limit 4)
$$;

create or replace function public.avisos_agua()
returns table (categoria text, prioridad int, titulo text, detalle text, fecha date, monto numeric,
               enlace text, cliente text, telefono text, email text, registro_id uuid)
language sql stable set search_path = public as $$
  select 'solicitud', case when s.tipo = 'averia' then 1 else 2 end,
         case s.tipo when 'averia' then 'Avería reportada: ' else 'Solicitud del portal: ' end || c.nombre,
         left(s.mensaje, 140), s.creado_en::date, null::numeric, '/editar/?f=igualas/solicitudes&id=' || s.id, c.nombre, coalesce(s.telefono, c.telefono), c.email, s.id
    from solicitudes_servicio s join clientes c on c.id = s.cliente_id where s.estado = 'nueva'
  union all
  select 'equipo', case when v.condicion = 'critica' then 1 else 2 end, v.equipo || ' · ' || v.serie,
         v.cliente || ' · ' || array_to_string(v.hallazgos, ' · '), coalesce(v.ultima_lectura, current_date), null, '/equipo/?id=' || v.equipo_id, v.cliente, v.telefono, v.email, v.equipo_id
    from v_salud_equipos v where cardinality(v.hallazgos) > 0
  union all
  select 'calidad', 1, 'Agua tratada fuera de norma: ' || a.cliente,
         a.codigo || ' · ' || a.fuera_tratado || ' parámetro(s) no cumplen', a.fecha, null, '/analisis/?id=' || a.id, a.cliente, c.telefono, c.email, a.id
    from v_analisis_agua a left join clientes c on c.id = a.cliente_id
   where a.fuera_tratado > 0
     and not exists (select 1 from v_analisis_agua b where b.cliente_id = a.cliente_id and b.con_tratada > 0 and (b.fecha, b.codigo) > (a.fecha, a.codigo))
$$;

-- ---------------------------------------------------------------------
-- PERMISOS
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['parametros_agua','fuentes_agua','lecturas_equipo','portal_accesos','solicitudes_servicio'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists lectura on public.%I', t);
    execute format('drop policy if exists escritura on public.%I', t);
  end loop;
  foreach t in array array['fuentes_agua','lecturas_equipo','solicitudes_servicio'] loop
    execute format('create policy lectura on public.%I for select to authenticated using (public.tiene_rol(''ventas'',''tecnico'',''cobros'',''contabilidad'',''consulta''))', t);
    execute format('create policy escritura on public.%I for all to authenticated using (public.tiene_rol(''ventas'',''tecnico'')) with check (public.tiene_rol(''ventas'',''tecnico''))', t);
    if not exists (select 1 from pg_trigger where tgname = 'auditar' and tgrelid = ('public.' || t)::regclass) then
      execute format('create trigger auditar after insert or update or delete on public.%I for each row execute function public.tg_auditar()', t);
    end if;
  end loop;
end $$;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'auditar' and tgrelid = 'public.analisis_agua'::regclass) then
    create trigger auditar after insert or update or delete on public.analisis_agua for each row execute function public.tg_auditar();
  end if;
end $$;
create policy lectura on public.parametros_agua for select to authenticated using (true);
create policy escritura on public.parametros_agua for all to authenticated using (public.tiene_rol('gerencia')) with check (public.tiene_rol('gerencia'));
create policy lectura on public.portal_accesos for select to authenticated using (public.tiene_rol('ventas'));

grant select, insert, update, delete on public.parametros_agua, public.fuentes_agua, public.lecturas_equipo, public.solicitudes_servicio to authenticated;
grant select on public.portal_accesos, public.v_analisis_agua, public.v_agua_por_zona, public.v_salud_equipos to authenticated;
revoke all on public.parametros_agua, public.fuentes_agua, public.lecturas_equipo, public.portal_accesos, public.solicitudes_servicio,
  public.v_analisis_agua, public.v_agua_por_zona, public.v_salud_equipos from anon;

revoke execute on function public.guardar_analisis(jsonb), public.guardar_diseno_analisis(uuid, jsonb), public.completar_visita(jsonb), public.mover_visita(uuid, date, uuid),
  public.activar_portal(uuid, boolean, boolean, boolean), public.buscar_todo(text), public.avisos_agua(), public.mi_empleado(),
  public.portal_cliente(text), public.portal_solicitar(text, text, text, text, text) from public, anon;
grant execute on function public.guardar_analisis(jsonb), public.guardar_diseno_analisis(uuid, jsonb), public.completar_visita(jsonb), public.mover_visita(uuid, date, uuid),
  public.activar_portal(uuid, boolean, boolean, boolean), public.buscar_todo(text), public.avisos_agua(), public.mi_empleado() to authenticated;
-- Lo único que puede hacer un visitante sin sesión, y solo con un enlace válido:
grant execute on function public.portal_cliente(text), public.portal_solicitar(text, text, text, text, text) to anon, authenticated;

-- Fotos de servicio, firmas y PDF de laboratorio: carpeta PRIVADA.
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('servicio', 'servicio', false, 8388608, array['image/jpeg','image/png','image/webp','application/pdf'])
    on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
    drop policy if exists "servicio: ver" on storage.objects;
    drop policy if exists "servicio: subir" on storage.objects;
    create policy "servicio: ver" on storage.objects for select to authenticated using (bucket_id = 'servicio' and public.tiene_rol('ventas','tecnico','cobros','contabilidad'));
    create policy "servicio: subir" on storage.objects for insert to authenticated with check (bucket_id = 'servicio' and public.tiene_rol('ventas','tecnico'));
  end if;
end $$;

notify pgrst, 'reload schema';
