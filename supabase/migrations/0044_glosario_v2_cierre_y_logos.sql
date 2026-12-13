-- Glosario v2, segunda entrega (13-12-2026). Ver `1. Mejoras y Cambios/glosario-conceptos-financieros-v2.md`.
--
--   Mejora 1: el logo de un banco creado por el usuario es obligatorio y se puede cambiar.
--   Mejora 2: registro de cierres y aperturas de cada cuenta. De él sale la fecha de cierre,
--             y con ella la nueva regla: en una cuenta cerrada, un movimiento con fecha
--             posterior al cierre da error (hay que reabrirla); con fecha anterior o igual,
--             se guarda (la app avisa). Lo mismo vale para traspasos y apuntes.
--
-- Solo añade reglas y una tabla. No escribe datos de nadie: las cuentas que ya estaban
-- cerradas no tienen entrada en el registro (no se inventa su historial) y, mientras no
-- conste su fecha de cierre, se tratan como hasta ahora: no admiten nada.

-- =======================================================================================
-- Mejora 1: logo obligatorio en los bancos del usuario
-- =======================================================================================
-- Hoy no hay ningún banco de usuario (comprobado el 13-12-2026), así que la regla se puede
-- validar sobre todas las filas.
alter table public.bancos drop constraint if exists bancos_logo_obligatorio;
alter table public.bancos add constraint bancos_logo_obligatorio
  check (es_defecto or (logo is not null and length(trim(logo)) > 0));

-- Al cambiar el logo se sube un fichero nuevo y se borra el anterior: cada usuario puede
-- borrar solo los suyos.
drop policy if exists "logos-bancos: borrar propios" on storage.objects;
create policy "logos-bancos: borrar propios" on storage.objects
  for delete using (bucket_id = 'logos-bancos' and (storage.foldername(name))[1] = auth.uid()::text);

-- =======================================================================================
-- Mejora 2: registro de cambios de estado de la cuenta
-- =======================================================================================
-- Una entrada por cada cierre y cada apertura. No se edita ni se borra desde la app (no hay
-- políticas de insert, update ni delete: lo escribe solo el disparador de abajo).
create table if not exists public.cuentas_estado_log (
  id uuid primary key default gen_random_uuid(),
  cuenta_id uuid not null references public.cuentas (id) on delete cascade,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  accion text not null check (accion in ('cierre', 'apertura')),
  -- Fecha del cambio en hora de España.
  fecha date not null default ((now() at time zone 'Europe/Madrid')::date),
  realizado_por uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists cuentas_estado_log_cuenta_idx on public.cuentas_estado_log (cuenta_id, created_at desc);

comment on table public.cuentas_estado_log is
  'Cierres y aperturas de cada cuenta (glosario v2, mejora 2). Solo cambios de estado. No se edita ni se borra.';

alter table public.cuentas_estado_log enable row level security;
drop policy if exists "cuentas_estado_log: select propias" on public.cuentas_estado_log;
create policy "cuentas_estado_log: select propias" on public.cuentas_estado_log
  for select using (auth.uid() = usuario_id);

create or replace function public.cuentas_registrar_estado()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if new.activa is distinct from old.activa then
    insert into public.cuentas_estado_log (cuenta_id, usuario_id, accion)
    values (new.id, new.usuario_id, case when new.activa then 'apertura' else 'cierre' end);
  end if;
  return new;
end;
$$;

drop trigger if exists cuentas_registrar_estado on public.cuentas;
create trigger cuentas_registrar_estado after update of activa on public.cuentas
  for each row execute function public.cuentas_registrar_estado();

-- Fecha de cierre vigente: el último cierre registrado, si la cuenta está cerrada. Nula si
-- está abierta, o si está cerrada pero no consta cuándo (cerrada antes de este registro).
create or replace function public.fecha_cierre_cuenta(p_cuenta_id uuid)
returns date
language sql
stable
set search_path to 'public'
as $$
  select l.fecha
  from public.cuentas c
  join public.cuentas_estado_log l on l.cuenta_id = c.id and l.accion = 'cierre'
  where c.id = p_cuenta_id and not c.activa
  order by l.created_at desc
  limit 1;
$$;

-- Error común: movimiento, traspaso o apunte con fecha posterior al cierre (o sin fecha de
-- cierre conocida) en una cuenta cerrada.
create or replace function public.validar_fecha_en_cuenta_cerrada(p_cuenta_id uuid, p_fecha date, p_que text)
returns void
language plpgsql
stable
set search_path to 'public'
as $$
declare
  v_cierre date;
  v_nombre text;
begin
  if not public.cuenta_esta_cerrada(p_cuenta_id) then
    return;
  end if;
  v_cierre := public.fecha_cierre_cuenta(p_cuenta_id);
  select banco_nombre || ' — ' || nombre into v_nombre from public.cuentas where id = p_cuenta_id;
  if v_cierre is null then
    raise exception 'La cuenta % está cerrada y no consta su fecha de cierre: no admite %. Si es correcto, reábrela.',
      v_nombre, p_que using errcode = 'P0001';
  end if;
  if p_fecha is null or p_fecha > v_cierre then
    raise exception 'La cuenta % está cerrada desde el %: no admite % con fecha posterior al cierre. Si es correcto, reábrela.',
      v_nombre, to_char(v_cierre, 'DD/MM/YYYY'), p_que using errcode = 'P0001';
  end if;
end;
$$;

-- Movimientos. Sustituye a la versión de 0042: ahora una cuenta cerrada admite movimientos
-- (y traspasos) con fecha anterior o igual a su cierre. Siguen sin poder quitarse
-- movimientos de una cuenta cerrada, cambiarles el importe o moverlos a otra cuenta: para
-- eso se reabre.
create or replace function public.movimientos_cuenta_abierta()
returns trigger
language plpgsql
set search_path to 'public'
as $$
declare
  v_nombre text;
begin
  if tg_op = 'DELETE' then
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
  -- Movimiento que llega a una cuenta cerrada (alta, importación o cambio de cuenta), o
  -- cambio de fecha dentro de una cuenta cerrada.
  if tg_op = 'INSERT'
     or new.cuenta_id is distinct from old.cuenta_id
     or new.fecha is distinct from old.fecha then
    perform public.validar_fecha_en_cuenta_cerrada(new.cuenta_id, new.fecha, 'movimientos');
  end if;
  -- Traspaso nuevo con una cuenta cerrada: misma regla de la fecha.
  if new.traspaso_grupo_id is not null
     and (tg_op = 'INSERT' or new.traspaso_grupo_id is distinct from old.traspaso_grupo_id) then
    perform public.validar_fecha_en_cuenta_cerrada(new.cuenta_id, new.fecha, 'traspasos');
  end if;
  -- Las cuentas cerradas no entran en la recomendación de traspasos por IBAN, aunque la
  -- fecha sea anterior al cierre: ni como la cuenta recomendada ni como la del movimiento.
  if new.traspaso_sugerido_cuenta_id is not null
     and (public.cuenta_esta_cerrada(new.traspaso_sugerido_cuenta_id) or public.cuenta_esta_cerrada(new.cuenta_id)) then
    new.traspaso_sugerido_cuenta_id := null;
  end if;
  return new;
end;
$$;

drop trigger if exists movimientos_cuenta_abierta on public.movimientos;
create trigger movimientos_cuenta_abierta
  before insert or delete or update of cuenta_id, importe, fecha, traspaso_grupo_id, traspaso_sugerido_cuenta_id
  on public.movimientos
  for each row execute function public.movimientos_cuenta_abierta();

-- Apuntes y demás previstos: misma regla de la fecha (la de inicio del previsto).
create or replace function public.previstos_cuenta_abierta()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  if new.cuenta_id is not null
     and (tg_op = 'INSERT' or new.cuenta_id is distinct from old.cuenta_id or new.fecha_inicio is distinct from old.fecha_inicio) then
    perform public.validar_fecha_en_cuenta_cerrada(new.cuenta_id, new.fecha_inicio, 'apuntes');
  end if;
  return new;
end;
$$;

drop trigger if exists previstos_cuenta_abierta on public.movimientos_previstos;
create trigger previstos_cuenta_abierta before insert or update of cuenta_id, fecha_inicio on public.movimientos_previstos
  for each row execute function public.previstos_cuenta_abierta();

-- La importación recalculaba y guardaba `saldo_actual` (un dato de apoyo para pantallas
-- antiguas). El saldo de verdad sale siempre de los movimientos (saldo_segun_movimientos);
-- esta migración no cambia eso.
