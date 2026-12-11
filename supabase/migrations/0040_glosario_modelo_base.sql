-- Glosario de conceptos financieros (diciembre 2026): modelo base.
--
-- Pablo escribió un glosario con la definición de cada concepto (ingreso, gasto,
-- traspaso, inversión, deuda, activo, dinero disponible, patrimonio…) y pidió dejar la
-- base de la app alineada con él. Ver `1. Mejoras y Cambios/glosario-conceptos-financieros.md`.
-- Esta migración solo AÑADE columnas, valores admitidos y lógica en las funciones: no
-- borra ni reescribe datos. La corrección del histórico va aparte (0041), con copia de
-- seguridad.

-- ---------------------------------------------------------------------------------------
-- Cuentas (puntos 6 y 7 del glosario)
-- ---------------------------------------------------------------------------------------

-- Una cuenta conjunta tiene dos propietarios: el usuario y otra persona, cuyo nombre se
-- pide. La propiedad en sí ya existía como `ambito` (personal / conjunto, migración 0026).
alter table public.cuentas add column if not exists otro_propietario text;

comment on column public.cuentas.otro_propietario is
  'Nombre del otro propietario de una cuenta conjunta (glosario, punto 7). Obligatorio en el formulario cuando ambito = conjunto; vacío en las personales.';

-- El IBAN es obligatorio en la ficha (glosario, punto 6). Pero hay cuentas que no tienen
-- IBAN propio: las "huchas" o subcuentas de Revolut viven dentro de la cuenta principal y
-- comparten su IBAN. En vez de inventarles uno o de imponerlo en silencio, se marcan de
-- forma explícita. El formulario solo deja guardar sin IBAN con esta marca puesta.
alter table public.cuentas add column if not exists sin_iban boolean not null default false;

comment on column public.cuentas.sin_iban is
  'La cuenta no tiene IBAN propio (hucha o subcuenta dentro de otra). Excepción explícita a la regla de IBAN obligatorio.';

-- ---------------------------------------------------------------------------------------
-- Deudas (punto 8): cada deuda cuelga de la cuenta desde la que se paga la cuota, y el
-- banco se deduce de esa cuenta.
-- ---------------------------------------------------------------------------------------
alter table public.deudas
  add column if not exists cuenta_id uuid references public.cuentas (id) on delete set null;

comment on column public.deudas.cuenta_id is
  'Cuenta desde la que se paga la cuota (glosario, punto 8). El banco de la deuda es el de esta cuenta.';

-- ---------------------------------------------------------------------------------------
-- Movimientos (puntos 3 y 9)
-- ---------------------------------------------------------------------------------------

-- Tipo 'inversion': aportaciones a una inversión y rescates. No son ingreso ni gasto
-- (punto 9): no se categorizan, se vinculan a su inversión por `inversion_operaciones`.
alter table public.movimientos drop constraint if exists movimientos_tipo_check;
alter table public.movimientos
  add constraint movimientos_tipo_check check (tipo in ('ingreso', 'gasto', 'traspaso', 'inversion'));

-- IBAN de la contraparte tal como viene en el extracto, y la recomendación de traspaso
-- que la app deduce de él (punto 3): por IBAN la app RECOMIENDA, no decide. Mientras el
-- usuario no la acepta, el movimiento sigue siendo ingreso o gasto sin categorizar.
alter table public.movimientos add column if not exists iban_contraparte text;
alter table public.movimientos
  add column if not exists traspaso_sugerido_cuenta_id uuid references public.cuentas (id) on delete set null;

comment on column public.movimientos.traspaso_sugerido_cuenta_id is
  'Cuenta propia (misma propiedad) cuyo IBAN coincide con el de la contraparte. Es una recomendación de traspaso pendiente de que el usuario la acepte (glosario, punto 3).';

-- ---------------------------------------------------------------------------------------
-- Inversión (punto 9): coste de lo vendido y resultado de cada venta
-- ---------------------------------------------------------------------------------------
-- La plusvalía es lo que entra menos el coste de lo vendido; la pérdida, al revés. En
-- ventas parciales el coste es proporcional a la parte vendida (coste medio). Se guarda
-- por operación para que el cálculo de ingresos y gastos no tenga que reconstruirlo.
alter table public.inversion_operaciones add column if not exists coste_vendido numeric(14, 2);
alter table public.inversion_operaciones add column if not exists resultado numeric(14, 2);

comment on column public.inversion_operaciones.coste_vendido is
  'Coste (lo aportado) de la parte vendida, a coste medio. Solo en ventas y retiradas. Es dinero del usuario que vuelve: suma al dinero disponible pero no es ingreso.';
comment on column public.inversion_operaciones.resultado is
  'Lo cobrado menos el coste de lo vendido. Positivo = plusvalía (ingreso); negativo = pérdida (gasto). Glosario, punto 9.';

-- `coste_neto` pasa a ser el coste APORTADO que sigue invertido: compras menos el coste
-- de lo vendido. Antes era la suma de todos los importes, así que una venta con ganancia
-- restaba de más y una posición cerrada con plusvalía quedaba con coste negativo (en los
-- datos reales había un fondo cerrado con -1,80 €).
create or replace function public.recalcular_inversion(p_inversion_id uuid)
returns void
language plpgsql
set search_path to 'public'
as $$
declare
  r record;
  v_coste numeric := 0;
  v_part numeric := 0;
  v_cobrado numeric;
  v_coste_vendido numeric;
begin
  for r in
    select o.id, o.tipo, o.importe, o.participaciones
    from public.inversion_operaciones o
    where o.inversion_id = p_inversion_id
    order by o.fecha, o.created_at, o.id
  loop
    if r.tipo in ('compra', 'aportacion') then
      v_coste := v_coste + r.importe;
      v_part := v_part + coalesce(r.participaciones, 0);
      update public.inversion_operaciones set coste_vendido = null, resultado = null where id = r.id;
    elsif r.tipo in ('venta', 'retirada') then
      -- `importe` de una venta es negativo: dinero que sale de la inversión hacia la cuenta.
      v_cobrado := -r.importe;
      if r.participaciones is not null and r.participaciones <> 0 and v_part > 0 then
        v_coste_vendido := round(v_coste * least(abs(r.participaciones) / v_part, 1), 2);
      else
        -- Retirada sin participaciones: no se sabe qué parte se vende. Se toma como
        -- devolución de lo aportado hasta donde llegue el coste, y lo que pase de ahí es
        -- plusvalía. Es el criterio más prudente: no inventa ganancias.
        v_coste_vendido := least(greatest(v_cobrado, 0), greatest(v_coste, 0));
      end if;
      v_coste := v_coste - v_coste_vendido;
      v_part := v_part + coalesce(r.participaciones, 0);
      update public.inversion_operaciones
      set coste_vendido = v_coste_vendido, resultado = round(v_cobrado - v_coste_vendido, 2)
      where id = r.id;
    else
      -- Dividendos y ajustes no mueven el coste aportado.
      update public.inversion_operaciones set coste_vendido = null, resultado = null where id = r.id;
    end if;
  end loop;

  update public.inversiones i
  set
    participaciones = coalesce(
      (select sum(o.participaciones) from public.inversion_operaciones o where o.inversion_id = i.id), 0),
    coste_neto = round(v_coste, 2),
    valor_actual = coalesce(
      (select v.valor from public.inversion_valoraciones v
        where v.inversion_id = i.id order by v.fecha desc limit 1), i.valor_actual),
    fecha_actualizacion = coalesce(
      (select v.fecha::timestamptz from public.inversion_valoraciones v
        where v.inversion_id = i.id order by v.fecha desc limit 1), i.fecha_actualizacion)
  where i.id = p_inversion_id;
end;
$$;

-- ---------------------------------------------------------------------------------------
-- Activos (punto 12): la tabla `inmuebles` pasa a guardar cualquier activo
-- ---------------------------------------------------------------------------------------
-- Vivienda, coche, moto, garaje… Se reutiliza `inmuebles` (ya tenía valor, porcentaje de
-- propiedad, deuda vinculada, valoraciones y ámbito) en vez de crear otra tabla paralela.
-- La ruta /inmuebles no cambia; en la interfaz se llaman "Activos".
alter table public.inmuebles add column if not exists tipo_activo text not null default 'vivienda';
alter table public.inmuebles drop constraint if exists inmuebles_tipo_activo_check;
alter table public.inmuebles
  add constraint inmuebles_tipo_activo_check check (length(trim(tipo_activo)) > 0);

-- Venta: la ficha se queda a cero y pasa al histórico (no se borra).
alter table public.inmuebles add column if not exists fecha_venta date;
alter table public.inmuebles add column if not exists precio_venta numeric(14, 2);

comment on column public.inmuebles.tipo_activo is
  'Tipo de activo: vivienda, vehiculo, garaje, local, terreno, otro… Lista abierta (glosario, punto 12).';
comment on column public.inmuebles.fecha_venta is
  'Si tiene fecha, el activo está vendido: valor cero, en el histórico, y no suma en el patrimonio.';

-- ---------------------------------------------------------------------------------------
-- Patrimonio (punto 11): interruptor con/sin deuda
-- ---------------------------------------------------------------------------------------
-- Opción por defecto configurable (inicial: con deuda) y la última elección del usuario,
-- que se recuerda entre sesiones y pantallas. Regla: manda la elección recordada; si no
-- hay ninguna, se aplica la configurada.
alter table public.configuracion_usuario
  add column if not exists patrimonio_con_deuda_defecto boolean not null default true;
alter table public.configuracion_usuario
  add column if not exists patrimonio_con_deuda_elegido boolean;

-- ---------------------------------------------------------------------------------------
-- Importación (puntos 3 y 9)
-- ---------------------------------------------------------------------------------------
-- Dos cambios en la importación:
--   1. Las filas con operación de inversión (ISIN + participaciones) entran como tipo
--      'inversion', sin categoría: no son gasto ni ingreso.
--   2. Se guarda el IBAN de la contraparte y, si es de otra cuenta propia con la misma
--      propiedad, la recomendación de traspaso. No se marca como traspaso: lo decide el
--      usuario.
create or replace function public.importar_movimientos(p_cuenta_id uuid, p_filas jsonb)
returns jsonb
language plpgsql
set search_path to 'public'
as $$
declare
  v_usuario uuid := auth.uid();
  v_fila jsonb;
  v_movimiento_id uuid;
  v_importados integer := 0;
  v_conciliados integer := 0;
  v_operaciones integer := 0;
  v_inversiones_nuevas integer := 0;
  v_saldo numeric(14, 2);
  v_isin text;
  v_participaciones numeric(20, 8);
  v_precio numeric(18, 6);
  v_comision numeric(14, 2);
  v_inversion_id uuid;
  v_tocadas uuid[] := '{}';
  v_es_inversion boolean;
  v_iban text;
  v_sugerida uuid;
  v_ambito text;
begin
  if v_usuario is null then
    raise exception 'No autenticado';
  end if;

  select c.ambito into v_ambito
  from public.cuentas c where c.id = p_cuenta_id and c.usuario_id = v_usuario;

  if not found then
    raise exception 'La cuenta % no existe o no pertenece al usuario', p_cuenta_id;
  end if;

  for v_fila in select * from jsonb_array_elements(p_filas)
  loop
    v_isin := nullif(v_fila ->> 'isin', '');
    v_participaciones := nullif(v_fila ->> 'participaciones', '')::numeric;
    v_es_inversion := v_isin is not null and v_participaciones is not null and v_participaciones <> 0;

    v_iban := nullif(upper(regexp_replace(coalesce(v_fila ->> 'iban_contraparte', ''), '\s', '', 'g')), '');
    v_sugerida := null;
    if v_iban is not null and not v_es_inversion then
      select c.id into v_sugerida
      from public.cuentas c
      where c.usuario_id = v_usuario
        and c.id <> p_cuenta_id
        and c.ambito = v_ambito
        and upper(regexp_replace(coalesce(c.iban, ''), '\s', '', 'g')) = v_iban
      limit 1;
    end if;

    insert into public.movimientos
      (usuario_id, cuenta_id, fecha, descripcion, importe, tipo, categoria_id, origen, moneda,
       iban_contraparte, traspaso_sugerido_cuenta_id)
    values (
      v_usuario,
      p_cuenta_id,
      (v_fila ->> 'fecha')::date,
      v_fila ->> 'descripcion',
      (v_fila ->> 'importe')::numeric,
      case when v_es_inversion then 'inversion' else v_fila ->> 'tipo' end,
      -- Con recomendación de traspaso tampoco se categoriza sola: queda pendiente de que
      -- el usuario decida si es traspaso o un gasto/ingreso.
      case when v_es_inversion or v_sugerida is not null then null
           else nullif(v_fila ->> 'categoria_id', '')::uuid end,
      'importado',
      'EUR',
      v_iban,
      v_sugerida
    )
    returning id into v_movimiento_id;

    v_importados := v_importados + 1;

    if nullif(v_fila ->> 'previsto_id', '') is not null then
      insert into public.previsto_conciliaciones
        (usuario_id, previsto_id, periodo, movimiento_real_id)
      values (
        v_usuario,
        (v_fila ->> 'previsto_id')::uuid,
        (v_fila ->> 'fecha')::date,
        v_movimiento_id
      )
      on conflict (previsto_id, periodo)
        do update set movimiento_real_id = excluded.movimiento_real_id;

      v_conciliados := v_conciliados + 1;
    end if;

    if v_es_inversion then
      v_precio := nullif(v_fila ->> 'precio', '')::numeric;
      v_comision := coalesce(nullif(v_fila ->> 'comision', '')::numeric, 0);

      select i.id into v_inversion_id
      from public.inversiones i
      where i.usuario_id = v_usuario and i.isin = v_isin;

      if v_inversion_id is null then
        insert into public.inversiones
          (usuario_id, tipo_activo, nombre, valor_actual, moneda, origen, isin, cuenta_id)
        values (
          v_usuario,
          coalesce(nullif(v_fila ->> 'tipo_activo', ''), 'Fondo indexado'),
          coalesce(nullif(v_fila ->> 'nombre_activo', ''), v_isin),
          0,
          'EUR',
          'manual',
          v_isin,
          p_cuenta_id
        )
        returning id into v_inversion_id;

        v_inversiones_nuevas := v_inversiones_nuevas + 1;
      end if;

      insert into public.inversion_operaciones
        (usuario_id, inversion_id, fecha, tipo, importe, participaciones, precio, comision, movimiento_id, origen)
      values (
        v_usuario,
        v_inversion_id,
        (v_fila ->> 'fecha')::date,
        case when v_participaciones > 0 then 'compra' else 'venta' end,
        -(v_fila ->> 'importe')::numeric,
        v_participaciones,
        v_precio,
        v_comision,
        v_movimiento_id,
        'importado'
      );

      v_operaciones := v_operaciones + 1;
      if not (v_inversion_id = any(v_tocadas)) then
        v_tocadas := array_append(v_tocadas, v_inversion_id);
      end if;

      if v_precio is not null then
        perform public.revalorizar_inversion(v_inversion_id, (v_fila ->> 'fecha')::date, v_precio);
      end if;
    end if;
  end loop;

  for v_inversion_id in select unnest(v_tocadas)
  loop
    perform public.recalcular_inversion(v_inversion_id);
  end loop;

  update public.cuentas c
  set saldo_actual = c.saldo_inicial + coalesce(
    (select sum(m.importe) from public.movimientos m where m.cuenta_id = c.id), 0)
  where c.id = p_cuenta_id
  returning c.saldo_actual into v_saldo;

  return jsonb_build_object(
    'importados', v_importados,
    'conciliados', v_conciliados,
    'operaciones', v_operaciones,
    'inversiones_nuevas', v_inversiones_nuevas,
    'saldo', v_saldo
  );
end;
$$;

-- Los traspasos que se registran de golpe (con sus dos patas) solo valen entre cuentas
-- con la MISMA propiedad (punto 3). Personal ↔ conjunta es un gasto y un ingreso.
-- Además, los traspasos no se categorizan: la categoría que llegue se ignora.
create or replace function public.importar_traspasos(p_cuenta_id uuid, p_filas jsonb)
returns jsonb
language plpgsql
set search_path to 'public'
as $$
declare
  v_usuario uuid := auth.uid();
  v_fila jsonb;
  v_contraparte uuid;
  v_importe numeric(14, 2);
  v_grupo uuid;
  v_importados integer := 0;
  v_ambito text;
begin
  if v_usuario is null then
    raise exception 'No autenticado';
  end if;

  select c.ambito into v_ambito
  from public.cuentas c where c.id = p_cuenta_id and c.usuario_id = v_usuario;

  if not found then
    raise exception 'La cuenta % no existe o no pertenece al usuario', p_cuenta_id;
  end if;

  for v_fila in select * from jsonb_array_elements(p_filas)
  loop
    v_contraparte := (v_fila ->> 'cuenta_contraparte_id')::uuid;
    v_importe := (v_fila ->> 'importe')::numeric;

    if v_contraparte = p_cuenta_id then
      raise exception 'Un traspaso no puede tener la misma cuenta de origen y destino';
    end if;

    if not exists (
      select 1 from public.cuentas c where c.id = v_contraparte and c.usuario_id = v_usuario
    ) then
      raise exception 'La cuenta contraparte % no existe o no pertenece al usuario', v_contraparte;
    end if;

    if not exists (
      select 1 from public.cuentas c where c.id = v_contraparte and c.ambito = v_ambito
    ) then
      raise exception 'Un traspaso solo puede ir entre cuentas con la misma propiedad (personal o conjunta)';
    end if;

    v_grupo := gen_random_uuid();

    insert into public.movimientos
      (usuario_id, cuenta_id, fecha, descripcion, importe, tipo, categoria_id, origen, moneda, traspaso_grupo_id)
    values
      (v_usuario, p_cuenta_id, (v_fila ->> 'fecha')::date, v_fila ->> 'descripcion',
       v_importe, 'traspaso', null, 'importado', 'EUR', v_grupo),
      (v_usuario, v_contraparte, (v_fila ->> 'fecha')::date, v_fila ->> 'descripcion',
       -v_importe, 'traspaso', null, 'importado', 'EUR', v_grupo);

    v_importados := v_importados + 1;
  end loop;

  update public.cuentas c
  set saldo_actual = c.saldo_inicial + coalesce(
    (select sum(m.importe) from public.movimientos m where m.cuenta_id = c.id), 0)
  where c.id = p_cuenta_id
     or c.id in (
       select (f ->> 'cuenta_contraparte_id')::uuid from jsonb_array_elements(p_filas) f
     );

  return jsonb_build_object('importados', v_importados);
end;
$$;
