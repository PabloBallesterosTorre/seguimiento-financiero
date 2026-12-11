-- Glosario de conceptos financieros, v2 (diciembre 2026).
--
-- Ver `1. Mejoras y Cambios/glosario-conceptos-financieros-v2.md`. La v2 se suma a la v1
-- (0040/0041) y trae cuatro mejoras:
--   1. Apartado de Bancos: catálogo por defecto con logo, más los bancos del usuario.
--      Los bancos no se borran, y los de por defecto no se editan.
--   2. Estado de la cuenta (abierta / cerrada). Las cuentas no se borran. Solo se cierra
--      una cuenta con saldo cero que no sea la cuenta de pago de ninguna deuda. Una
--      cuenta cerrada no admite movimientos, traspasos ni apuntes.
--   3 y 4. Datos que necesita la previsión: selector Personal / Conjunta propio en las
--      inversiones (y la cuenta en los activos), coherente con el de su cuenta; marca
--      "no se repite" en categoría y movimiento; e importe fijado en la categoría (bonus).
--
-- Igual que en 0040, esta migración solo AÑADE: no reescribe datos de nadie. La única
-- carga de datos (vincular las cuentas de Pablo a su banco del catálogo) va aparte, con
-- copia de seguridad.

-- =======================================================================================
-- 1. Bancos
-- =======================================================================================
-- `usuario_id` nulo = banco del catálogo por defecto, visible para todos y de solo lectura.
-- Con `usuario_id` = banco creado por ese usuario. El logo de uno por defecto es un fichero
-- estático del proyecto (/bancos/<slug>.png); el de uno del usuario es la ruta del fichero
-- en el almacenamiento privado `logos-bancos`.
create table if not exists public.bancos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid references auth.users (id) on delete cascade,
  nombre text not null check (length(trim(nombre)) > 0),
  logo text,
  es_defecto boolean not null default false,
  -- Posición en el catálogo (por número de clientes en España). Solo en los de por defecto.
  orden smallint,
  created_at timestamptz not null default now(),
  constraint bancos_defecto_sin_usuario check ((es_defecto and usuario_id is null) or (not es_defecto and usuario_id is not null))
);

create unique index if not exists bancos_nombre_defecto_unico on public.bancos (lower(nombre)) where usuario_id is null;
create unique index if not exists bancos_nombre_usuario_unico on public.bancos (usuario_id, lower(nombre)) where usuario_id is not null;

comment on table public.bancos is
  'Bancos (glosario v2, mejora 1). Catálogo por defecto (usuario_id nulo, no editable) más los que crea cada usuario. No se borran.';

alter table public.bancos enable row level security;

drop policy if exists "bancos: select catalogo y propios" on public.bancos;
create policy "bancos: select catalogo y propios" on public.bancos
  for select using (usuario_id is null or auth.uid() = usuario_id);
drop policy if exists "bancos: insert propios" on public.bancos;
create policy "bancos: insert propios" on public.bancos
  for insert with check (auth.uid() = usuario_id and not es_defecto);
-- Solo los propios: los de por defecto (usuario_id nulo) no se pueden editar.
drop policy if exists "bancos: update propios" on public.bancos;
create policy "bancos: update propios" on public.bancos
  for update using (auth.uid() = usuario_id) with check (auth.uid() = usuario_id and not es_defecto);
-- Sin política de borrado: RLS ya lo impide. El disparador lo impide también para
-- cualquier sesión de usuario que no pase por RLS.

create or replace function public.bancos_no_se_borran()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  -- Sin sesión de usuario (borrado en cascada al eliminar un usuario, mantenimiento) sí se
  -- deja: la regla es para el uso de la app.
  if auth.uid() is not null then
    raise exception 'Los bancos no se pueden eliminar.' using errcode = 'P0001';
  end if;
  return old;
end;
$$;

drop trigger if exists bancos_no_se_borran on public.bancos;
create trigger bancos_no_se_borran before delete on public.bancos
  for each row execute function public.bancos_no_se_borran();

-- Catálogo por defecto. Orden por número de clientes en España según los informes
-- anuales recogidos por sincomisiones.org (abril 2026) y helpmycash.com (2024); desde el
-- puesto 15 aprox. no hay cifras publicadas comparables y el orden es aproximado (ver el
-- informe de implementación). Incluye los que Pablo ya usa (Ibercaja, Revolut, Trade
-- Republic). Los logos son los iconos oficiales de la web de cada entidad; Revolut y EVO
-- no tienen fichero (no se pudo obtener de su web oficial) y muestran la inicial.
insert into public.bancos (nombre, logo, es_defecto, orden) values
  ('CaixaBank', '/bancos/caixabank.png', true, 1),
  ('Banco Santander', '/bancos/santander.png', true, 2),
  ('BBVA', '/bancos/bbva.png', true, 3),
  ('Banco Sabadell', '/bancos/sabadell.png', true, 4),
  ('Grupo Caja Rural', '/bancos/cajarural.png', true, 5),
  ('Revolut', null, true, 6),
  ('ING', '/bancos/ing.png', true, 7),
  ('Unicaja', '/bancos/unicaja.png', true, 8),
  ('Cajamar', '/bancos/cajamar.png', true, 9),
  ('Openbank', '/bancos/openbank.png', true, 10),
  ('Kutxabank', '/bancos/kutxabank.png', true, 11),
  ('N26', '/bancos/n26.png', true, 12),
  ('Trade Republic', '/bancos/traderepublic.png', true, 13),
  ('Bankinter', '/bancos/bankinter.png', true, 14),
  ('Ibercaja', '/bancos/ibercaja.png', true, 15),
  ('Abanca', '/bancos/abanca.png', true, 16),
  ('Laboral Kutxa', '/bancos/laboralkutxa.png', true, 17),
  ('imagin', '/bancos/imagin.png', true, 18),
  ('EVO Banco', null, true, 19),
  ('MyInvestor', '/bancos/myinvestor.png', true, 20),
  ('Deutsche Bank', '/bancos/deutschebank.png', true, 21),
  ('Banca March', '/bancos/bancamarch.png', true, 22),
  ('Banco Mediolanum', '/bancos/mediolanum.png', true, 23),
  ('Pibank', '/bancos/pibank.png', true, 24),
  ('WiZink', '/bancos/wizink.png', true, 25),
  ('bunq', '/bancos/bunq.png', true, 26),
  ('Self Bank', '/bancos/selfbank.png', true, 27),
  ('Andbank', '/bancos/andbank.png', true, 28),
  ('Caja de Ingenieros', '/bancos/cajaingenieros.png', true, 29),
  ('Arquia Banca', '/bancos/arquia.png', true, 30)
on conflict do nothing;

-- Logos de los bancos que crea el usuario: almacenamiento privado, una carpeta por
-- usuario (`<usuario_id>/<banco_id>.<ext>`), solo imágenes PNG, JPEG o WebP de hasta 512 KB.
-- SVG no se admite: puede llevar código.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos-bancos', 'logos-bancos', false, 524288, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "logos-bancos: ver propios" on storage.objects;
create policy "logos-bancos: ver propios" on storage.objects
  for select using (bucket_id = 'logos-bancos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "logos-bancos: subir propios" on storage.objects;
create policy "logos-bancos: subir propios" on storage.objects
  for insert with check (bucket_id = 'logos-bancos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "logos-bancos: cambiar propios" on storage.objects;
create policy "logos-bancos: cambiar propios" on storage.objects
  for update using (bucket_id = 'logos-bancos' and (storage.foldername(name))[1] = auth.uid()::text);

-- La cuenta apunta a su banco. `banco_nombre` se mantiene (lo leen muchas pantallas) y se
-- rellena solo desde el banco elegido, para que nunca diga otra cosa.
alter table public.cuentas add column if not exists banco_id uuid references public.bancos (id) on delete restrict;

comment on column public.cuentas.banco_id is
  'Banco de la cuenta (glosario v1 punto 6 y v2 mejora 1). banco_nombre se copia de aquí.';

create or replace function public.cuentas_sincronizar_banco()
returns trigger
language plpgsql
set search_path to 'public'
as $$
declare
  v_nombre text;
begin
  if new.banco_id is not null then
    select nombre into v_nombre from public.bancos
    where id = new.banco_id and (usuario_id is null or usuario_id = new.usuario_id);
    if v_nombre is null then
      raise exception 'El banco elegido no existe.' using errcode = 'P0001';
    end if;
    new.banco_nombre := v_nombre;
  end if;
  return new;
end;
$$;

drop trigger if exists cuentas_sincronizar_banco on public.cuentas;
create trigger cuentas_sincronizar_banco before insert or update of banco_id on public.cuentas
  for each row execute function public.cuentas_sincronizar_banco();

-- Si el usuario cambia el nombre de un banco suyo, sus cuentas lo reflejan.
create or replace function public.bancos_propagar_nombre()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  if new.nombre is distinct from old.nombre then
    update public.cuentas set banco_nombre = new.nombre where banco_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists bancos_propagar_nombre on public.bancos;
create trigger bancos_propagar_nombre after update of nombre on public.bancos
  for each row execute function public.bancos_propagar_nombre();

-- =======================================================================================
-- 2. Estado de la cuenta: abierta o cerrada. Las cuentas no se borran.
-- =======================================================================================
-- El estado ya existía como `activa` (true = abierta, false = cerrada). Son dos valores y
-- no hay un tercero, que es lo que pide la v2; se reutiliza en vez de duplicar el dato.
comment on column public.cuentas.activa is
  'Estado de la cuenta: true = abierta, false = cerrada (glosario v2, mejora 2). Solo se cierra a mano, con saldo cero y sin deudas que se paguen desde ella.';

drop policy if exists "cuentas: delete propias" on public.cuentas;

create or replace function public.cuentas_no_se_borran()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  if auth.uid() is not null then
    raise exception 'Las cuentas no se pueden eliminar. Si ya no la usas, ciérrala.' using errcode = 'P0001';
  end if;
  return old;
end;
$$;

drop trigger if exists cuentas_no_se_borran on public.cuentas;
create trigger cuentas_no_se_borran before delete on public.cuentas
  for each row execute function public.cuentas_no_se_borran();

-- Saldo real de una cuenta: el inicial más todos sus movimientos. Se suma en numeric, sin
-- errores de redondeo.
create or replace function public.saldo_segun_movimientos(p_cuenta_id uuid)
returns numeric
language sql
stable
set search_path to 'public'
as $$
  select round(coalesce(c.saldo_inicial, 0) + coalesce((select sum(m.importe) from public.movimientos m where m.cuenta_id = c.id), 0), 2)
  from public.cuentas c where c.id = p_cuenta_id;
$$;

create or replace function public.cuentas_validar_cambios()
returns trigger
language plpgsql
set search_path to 'public'
as $$
declare
  v_saldo numeric;
  v_deudas text;
  v_desajustes text;
begin
  -- Cerrar: saldo a cero y ninguna deuda pagándose desde ella.
  if old.activa and not new.activa then
    v_saldo := public.saldo_segun_movimientos(new.id);
    if v_saldo <> 0 then
      raise exception 'No se puede cerrar la cuenta: su saldo es % € y tiene que estar a cero.',
        replace(to_char(v_saldo, 'FM999999999990.00'), '.', ',') using errcode = 'P0001';
    end if;
    select string_agg(nombre, ', ' order by nombre) into v_deudas from public.deudas where cuenta_id = new.id;
    if v_deudas is not null then
      raise exception 'No se puede cerrar la cuenta: es la cuenta de pago de %. Cambia antes la cuenta de pago de esa deuda.',
        v_deudas using errcode = 'P0001';
    end if;
  end if;

  -- Cambiar la propiedad: la deuda, la inversión y el activo que cuelgan de la cuenta
  -- tienen que tener la misma (v2, mejora 4).
  if new.ambito is distinct from old.ambito then
    select string_agg(n, ', ' order by n) into v_desajustes from (
      select nombre n from public.deudas where cuenta_id = new.id and ambito is distinct from new.ambito
      union all select nombre from public.inversiones where cuenta_id = new.id and ambito is not null and ambito is distinct from new.ambito
      union all select nombre from public.inmuebles where cuenta_id = new.id and ambito is distinct from new.ambito
    ) x;
    if v_desajustes is not null then
      raise exception 'No se puede cambiar la propiedad de la cuenta: % tiene otra propiedad. Cámbiala antes allí.',
        v_desajustes using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists cuentas_validar_cambios on public.cuentas;
create trigger cuentas_validar_cambios before update of activa, ambito on public.cuentas
  for each row execute function public.cuentas_validar_cambios();

-- Una cuenta cerrada no admite movimientos nuevos ni traspasos nuevos. Los que ya tenía
-- se pueden seguir editando (categoría, notas…): solo se mira cuando el movimiento llega a
-- la cuenta o cuando se empareja como traspaso. Una recomendación de traspaso hacia una
-- cuenta cerrada se descarta sin más.
create or replace function public.cuenta_esta_cerrada(p_cuenta_id uuid)
returns boolean
language sql
stable
set search_path to 'public'
as $$
  select exists (select 1 from public.cuentas where id = p_cuenta_id and not activa);
$$;

create or replace function public.movimientos_cuenta_abierta()
returns trigger
language plpgsql
set search_path to 'public'
as $$
declare
  v_nombre text;
begin
  -- Con estas reglas una cuenta cerrada tiene siempre saldo cero: tampoco se le quitan
  -- movimientos ni se cambia su importe, porque el saldo dejaría de ser cero.
  if tg_op = 'DELETE' then
    -- Sin sesión de usuario (borrado en cascada al eliminar un usuario) sí se deja.
    if auth.uid() is not null and public.cuenta_esta_cerrada(old.cuenta_id) then
      select banco_nombre || ' — ' || nombre into v_nombre from public.cuentas where id = old.cuenta_id;
      raise exception 'La cuenta % está cerrada: no se le pueden quitar movimientos. Reábrela antes.', v_nombre using errcode = 'P0001';
    end if;
    return old;
  end if;
  if tg_op = 'UPDATE' and new.importe is distinct from old.importe and public.cuenta_esta_cerrada(old.cuenta_id) then
    select banco_nombre || ' — ' || nombre into v_nombre from public.cuentas where id = old.cuenta_id;
    raise exception 'La cuenta % está cerrada: no se puede cambiar el importe de sus movimientos. Reábrela antes.', v_nombre using errcode = 'P0001';
  end if;
  if tg_op = 'UPDATE' and new.cuenta_id is distinct from old.cuenta_id and public.cuenta_esta_cerrada(old.cuenta_id) then
    raise exception 'El movimiento está en una cuenta cerrada: no se puede mover a otra. Reábrela antes.' using errcode = 'P0001';
  end if;
  if (tg_op = 'INSERT' or new.cuenta_id is distinct from old.cuenta_id) and public.cuenta_esta_cerrada(new.cuenta_id) then
    select banco_nombre || ' — ' || nombre into v_nombre from public.cuentas where id = new.cuenta_id;
    raise exception 'La cuenta % está cerrada: no admite movimientos.', v_nombre using errcode = 'P0001';
  end if;
  if new.traspaso_grupo_id is not null
     and (tg_op = 'INSERT' or new.traspaso_grupo_id is distinct from old.traspaso_grupo_id)
     and public.cuenta_esta_cerrada(new.cuenta_id) then
    select banco_nombre || ' — ' || nombre into v_nombre from public.cuentas where id = new.cuenta_id;
    raise exception 'La cuenta % está cerrada: no se pueden hacer traspasos con ella.', v_nombre using errcode = 'P0001';
  end if;
  if new.traspaso_sugerido_cuenta_id is not null and public.cuenta_esta_cerrada(new.traspaso_sugerido_cuenta_id) then
    new.traspaso_sugerido_cuenta_id := null;
  end if;
  return new;
end;
$$;

drop trigger if exists movimientos_cuenta_abierta on public.movimientos;
create trigger movimientos_cuenta_abierta
  before insert or delete or update of cuenta_id, importe, traspaso_grupo_id, traspaso_sugerido_cuenta_id on public.movimientos
  for each row execute function public.movimientos_cuenta_abierta();

-- Apuntes futuros y demás previstos: llevan cuenta como cualquier movimiento, y una
-- cuenta cerrada no los admite.
create or replace function public.previstos_cuenta_abierta()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  if new.cuenta_id is not null
     and (tg_op = 'INSERT' or new.cuenta_id is distinct from old.cuenta_id)
     and public.cuenta_esta_cerrada(new.cuenta_id) then
    raise exception 'La cuenta elegida está cerrada: no admite apuntes.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists previstos_cuenta_abierta on public.movimientos_previstos;
create trigger previstos_cuenta_abierta before insert or update of cuenta_id on public.movimientos_previstos
  for each row execute function public.previstos_cuenta_abierta();

-- =======================================================================================
-- 4. Selector Personal / Conjunta propio en deuda, inversión y activo
-- =======================================================================================
-- Las deudas y los activos ya tenían `ambito`. La inversión lo estrena, vacío: las
-- inversiones que ya existen no se clasifican solas (lo decide Pablo). El activo estrena
-- la cuenta a la que pertenece.
alter table public.inversiones add column if not exists ambito text;
alter table public.inversiones drop constraint if exists inversiones_ambito_check;
alter table public.inversiones add constraint inversiones_ambito_check check (ambito is null or ambito in ('personal', 'conjunto'));
comment on column public.inversiones.ambito is
  'Personal o conjunta (glosario v2, mejora 4). Tiene que coincidir con la de su cuenta. Nulo = pendiente de que el usuario la elija.';

alter table public.inmuebles add column if not exists cuenta_id uuid references public.cuentas (id) on delete set null;
comment on column public.inmuebles.cuenta_id is
  'Cuenta a la que pertenece el activo (glosario v2, mejora 4). Su propiedad tiene que coincidir con la del activo.';

-- Mismo disparador para las tres tablas. Solo se mira cuando cambia la propiedad o la
-- cuenta, así las fichas que ya no coinciden hoy no bloquean otras operaciones (por
-- ejemplo recalcular una inversión) hasta que Pablo las corrija.
create or replace function public.validar_propiedad_con_cuenta()
returns trigger
language plpgsql
set search_path to 'public'
as $$
declare
  v_cuenta record;
begin
  if new.cuenta_id is null then
    return new;
  end if;
  select ambito, activa, banco_nombre || ' — ' || nombre as nombre into v_cuenta
  from public.cuentas where id = new.cuenta_id;
  if new.ambito is not null and v_cuenta.ambito is distinct from new.ambito then
    raise exception 'La propiedad (%) no coincide con la de su cuenta % (%). Tienen que ser iguales.',
      case new.ambito when 'conjunto' then 'conjunta' else 'personal' end,
      v_cuenta.nombre,
      case v_cuenta.ambito when 'conjunto' then 'conjunta' else 'personal' end
      using errcode = 'P0001';
  end if;
  -- La cuenta de pago de una deuda no puede ser una cuenta cerrada.
  if tg_table_name = 'deudas' and not v_cuenta.activa
     and (tg_op = 'INSERT' or new.cuenta_id is distinct from old.cuenta_id) then
    raise exception 'La cuenta % está cerrada: no puede ser la cuenta de pago de una deuda.', v_cuenta.nombre using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists deudas_propiedad_cuenta on public.deudas;
create trigger deudas_propiedad_cuenta before insert or update of ambito, cuenta_id on public.deudas
  for each row execute function public.validar_propiedad_con_cuenta();
drop trigger if exists inversiones_propiedad_cuenta on public.inversiones;
create trigger inversiones_propiedad_cuenta before insert or update of ambito, cuenta_id on public.inversiones
  for each row execute function public.validar_propiedad_con_cuenta();
drop trigger if exists inmuebles_propiedad_cuenta on public.inmuebles;
create trigger inmuebles_propiedad_cuenta before insert or update of ambito, cuenta_id on public.inmuebles
  for each row execute function public.validar_propiedad_con_cuenta();

-- =======================================================================================
-- 4. Previsión: "no se repite" e importe fijado en la categoría
-- =======================================================================================
-- Marca en la categoría: lo habitual de la categoría. Marca en el movimiento, con tres
-- valores: como su categoría (normal), no se repite, sí se repite. Manda el movimiento.
alter table public.categorias add column if not exists no_se_repite boolean not null default false;
alter table public.movimientos add column if not exists repeticion text not null default 'categoria';
alter table public.movimientos drop constraint if exists movimientos_repeticion_check;
alter table public.movimientos
  add constraint movimientos_repeticion_check check (repeticion in ('categoria', 'no_se_repite', 'se_repite'));

comment on column public.categorias.no_se_repite is
  'La categoría no se repite: la previsión no la proyecta hacia el futuro (glosario v2, mejora 4). Un movimiento puede decir lo contrario.';
comment on column public.movimientos.repeticion is
  'Para la previsión: categoria = como su categoría; no_se_repite / se_repite = excepción de este movimiento, que manda sobre la categoría.';

-- Importe fijado por el usuario en la categoría (el bonus): la previsión usa este importe
-- en ese mes de cada año, en esa cuenta, en lugar del histórico de la categoría.
alter table public.categorias add column if not exists importe_fijo numeric(14, 2);
alter table public.categorias add column if not exists tipo_importe_fijo text;
alter table public.categorias add column if not exists mes_importe_fijo smallint;
alter table public.categorias
  add column if not exists cuenta_importe_fijo_id uuid references public.cuentas (id) on delete set null;
alter table public.categorias drop constraint if exists categorias_importe_fijo_check;
alter table public.categorias add constraint categorias_importe_fijo_check check (
  (importe_fijo is null and tipo_importe_fijo is null and mes_importe_fijo is null and cuenta_importe_fijo_id is null)
  or (importe_fijo > 0 and tipo_importe_fijo in ('ingreso', 'gasto') and mes_importe_fijo between 1 and 12
      and cuenta_importe_fijo_id is not null)
);
comment on column public.categorias.importe_fijo is
  'Importe que fija el usuario (p. ej. el bonus). La previsión lo pone en mes_importe_fijo de cada año, en cuenta_importe_fijo_id, en vez de usar el histórico.';
