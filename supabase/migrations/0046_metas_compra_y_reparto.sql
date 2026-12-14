-- Glosario v2, mejora 5: Metas de compra y reparto de ingresos por porcentajes (13-12-2026).
--
--   * Reparto: el usuario define sus apartados (nombre, porcentaje y tipo) y tienen que
--     sumar 100 %. Tipos: gasto (necesario, caprichos…), metas (el de las metas de compra),
--     ahorro e inversión. Como mucho uno de metas, uno de ahorro y uno de inversión.
--     Cada guardado deja una foto en `reparto_cambios`: el reparto cuenta desde que se
--     configura y, si cambia, desde que cambia (lo anterior no se recalcula).
--   * Cada categoría lleva su apartado (`categorias.apartado_id`), editable.
--   * Cuentas de caprichos: `cuentas.es_caprichos`. Las marca el usuario; nada se marca solo.
--   * Metas de compra: nombre, precio editable, propiedad (personal o conjunta) y estado.
--     Se compran asociándoles un gasto de una cuenta de caprichos; comprada, no se edita.
--
-- No escribe datos de nadie: ningún reparto, ninguna asignación, ninguna cuenta marcada.

-- =======================================================================================
-- Reparto por porcentajes
-- =======================================================================================
create table if not exists public.reparto_apartados (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references auth.users (id) on delete cascade,
  nombre text not null check (length(trim(nombre)) > 0),
  porcentaje numeric(5, 2) not null check (porcentaje >= 0 and porcentaje <= 100),
  tipo text not null check (tipo in ('gasto', 'metas', 'ahorro', 'inversion')),
  orden integer not null default 0,
  created_at timestamptz not null default now(),
  unique (usuario_id, nombre)
);

create unique index if not exists reparto_apartados_un_metas
  on public.reparto_apartados (usuario_id) where tipo = 'metas';
create unique index if not exists reparto_apartados_un_ahorro
  on public.reparto_apartados (usuario_id) where tipo = 'ahorro';
create unique index if not exists reparto_apartados_un_inversion
  on public.reparto_apartados (usuario_id) where tipo = 'inversion';

comment on table public.reparto_apartados is
  'Apartados del reparto de ingresos por porcentajes (glosario v2, mejora 5). Suman 100 %.';

alter table public.reparto_apartados enable row level security;
drop policy if exists "reparto_apartados: propios" on public.reparto_apartados;
create policy "reparto_apartados: propios" on public.reparto_apartados
  for all using (auth.uid() = usuario_id) with check (auth.uid() = usuario_id);

-- Historial de configuraciones: una foto por cada guardado. No se edita ni se borra.
create table if not exists public.reparto_cambios (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references auth.users (id) on delete cascade,
  vigente_desde timestamptz not null default now(),
  apartados jsonb not null
);

create index if not exists reparto_cambios_usuario_idx on public.reparto_cambios (usuario_id, vigente_desde desc);

alter table public.reparto_cambios enable row level security;
drop policy if exists "reparto_cambios: ver propios" on public.reparto_cambios;
create policy "reparto_cambios: ver propios" on public.reparto_cambios
  for select using (auth.uid() = usuario_id);

-- Guarda el reparto entero de una vez: comprueba que suma 100 %, actualiza los apartados
-- que siguen (por id), crea los nuevos, borra los que ya no están (sus categorías se quedan
-- sin apartado) y deja la foto en el historial. Todo en una transacción.
-- security definer: el historial no tiene política de escritura (nadie puede inventarse una
-- foto), así que solo esta función lo escribe. Todo va filtrado por auth.uid().
create or replace function public.guardar_reparto(p_apartados jsonb)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_usuario uuid := auth.uid();
  v_suma numeric;
  v_ids uuid[];
  a jsonb;
  i integer := 0;
begin
  if v_usuario is null then
    raise exception 'Sesión caducada.' using errcode = 'P0001';
  end if;
  if jsonb_typeof(p_apartados) <> 'array' or jsonb_array_length(p_apartados) = 0 then
    raise exception 'El reparto necesita al menos un apartado.' using errcode = 'P0001';
  end if;
  select coalesce(sum((x ->> 'porcentaje')::numeric), 0) into v_suma from jsonb_array_elements(p_apartados) x;
  if abs(v_suma - 100) > 0.001 then
    raise exception 'Los porcentajes tienen que sumar 100 %% (ahora suman % %%).', trim(to_char(v_suma, 'FM990D00')) using errcode = 'P0001';
  end if;

  select coalesce(array_agg((x ->> 'id')::uuid), '{}') into v_ids
  from jsonb_array_elements(p_apartados) x where nullif(x ->> 'id', '') is not null;

  delete from public.reparto_apartados where usuario_id = v_usuario and not (id = any (v_ids));

  -- Se libera el nombre antes de reasignarlo, para poder intercambiar nombres entre apartados.
  update public.reparto_apartados set nombre = id::text where usuario_id = v_usuario;

  for a in select * from jsonb_array_elements(p_apartados) loop
    i := i + 1;
    if nullif(a ->> 'id', '') is not null then
      update public.reparto_apartados
        set nombre = trim(a ->> 'nombre'), porcentaje = (a ->> 'porcentaje')::numeric, tipo = a ->> 'tipo', orden = i
        where id = (a ->> 'id')::uuid and usuario_id = v_usuario;
      if not found then
        raise exception 'Uno de los apartados ya no existe. Recarga la página.' using errcode = 'P0001';
      end if;
    else
      insert into public.reparto_apartados (usuario_id, nombre, porcentaje, tipo, orden)
      values (v_usuario, trim(a ->> 'nombre'), (a ->> 'porcentaje')::numeric, a ->> 'tipo', i);
    end if;
  end loop;

  insert into public.reparto_cambios (usuario_id, apartados)
  select v_usuario, jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'porcentaje', porcentaje, 'tipo', tipo) order by orden)
  from public.reparto_apartados where usuario_id = v_usuario;
exception
  when unique_violation then
    raise exception 'Hay dos apartados con el mismo nombre, o más de uno de metas, de ahorro o de inversión.' using errcode = 'P0001';
end;
$$;

revoke execute on function public.guardar_reparto(jsonb) from anon;

-- =======================================================================================
-- Apartado de cada categoría
-- =======================================================================================
alter table public.categorias
  add column if not exists apartado_id uuid references public.reparto_apartados (id) on delete set null;

comment on column public.categorias.apartado_id is
  'Apartado del reparto por porcentajes (mejora 5). Null: hereda del padre o queda sin apartado.';

-- Solo apartados propios, y solo de gasto o de inversión: el ahorro es lo que queda y las
-- metas se miden con los traspasos a las cuentas de caprichos.
create or replace function public.categorias_validar_apartado()
returns trigger
language plpgsql
set search_path to 'public'
as $$
declare
  v_tipo text;
begin
  if new.apartado_id is null then
    return new;
  end if;
  select tipo into v_tipo from public.reparto_apartados where id = new.apartado_id and usuario_id = new.usuario_id;
  if v_tipo is null then
    raise exception 'El apartado elegido no existe.' using errcode = 'P0001';
  end if;
  if v_tipo not in ('gasto', 'inversion') then
    raise exception 'Una categoría solo puede ir a un apartado de gasto o de inversión: el ahorro es lo que queda y las metas se miden con los traspasos a las cuentas de caprichos.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists categorias_validar_apartado on public.categorias;
create trigger categorias_validar_apartado before insert or update of apartado_id on public.categorias
  for each row execute function public.categorias_validar_apartado();

-- =======================================================================================
-- Cuentas de caprichos
-- =======================================================================================
alter table public.cuentas add column if not exists es_caprichos boolean not null default false;

comment on column public.cuentas.es_caprichos is
  'Cuenta destinada al dinero de las metas de compra (mejora 5). La marca el usuario.';

-- =======================================================================================
-- Metas de compra
-- =======================================================================================
create table if not exists public.metas_compra (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references auth.users (id) on delete cascade,
  nombre text not null check (length(trim(nombre)) > 0),
  precio numeric(14, 2) not null check (precio > 0),
  ambito text not null default 'personal' check (ambito in ('personal', 'conjunto')),
  estado text not null default 'activa' check (estado in ('activa', 'comprada', 'cancelada')),
  movimiento_id uuid unique references public.movimientos (id) on delete restrict,
  importe_compra numeric(14, 2),
  comprada_en date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists metas_compra_usuario_idx on public.metas_compra (usuario_id, estado);

comment on table public.metas_compra is
  'Metas de compra (mejora 5). Se compran con un gasto de una cuenta de caprichos; comprada, no se edita.';

alter table public.metas_compra enable row level security;
drop policy if exists "metas_compra: propias" on public.metas_compra;
create policy "metas_compra: propias" on public.metas_compra
  for all using (auth.uid() = usuario_id) with check (auth.uid() = usuario_id);

create or replace function public.metas_compra_validar()
returns trigger
language plpgsql
set search_path to 'public'
as $$
declare
  v_mov record;
begin
  if tg_op = 'DELETE' then
    if old.estado = 'comprada' then
      raise exception 'Una meta comprada no se puede borrar.' using errcode = 'P0001';
    end if;
    return old;
  end if;

  if tg_op = 'UPDATE' then
    if old.estado = 'comprada' then
      raise exception 'Una meta comprada no se puede editar.' using errcode = 'P0001';
    end if;
    if old.estado = 'cancelada' then
      raise exception 'Una meta cancelada no se puede editar.' using errcode = 'P0001';
    end if;
  end if;

  if new.estado = 'comprada' then
    if new.movimiento_id is null then
      raise exception 'Para marcar la meta como comprada hay que asociarle el gasto de la compra.' using errcode = 'P0001';
    end if;
    select m.importe, m.fecha, m.tipo, m.usuario_id, c.es_caprichos
      into v_mov
      from public.movimientos m join public.cuentas c on c.id = m.cuenta_id
      where m.id = new.movimiento_id;
    if not found or v_mov.usuario_id <> new.usuario_id then
      raise exception 'El gasto elegido no existe.' using errcode = 'P0001';
    end if;
    if v_mov.tipo <> 'gasto' or v_mov.importe >= 0 then
      raise exception 'La compra tiene que ser un gasto.' using errcode = 'P0001';
    end if;
    if not v_mov.es_caprichos then
      raise exception 'El gasto de la compra tiene que salir de una cuenta de caprichos.' using errcode = 'P0001';
    end if;
    -- Si el gasto cuesta distinto del precio, manda el gasto.
    new.importe_compra := -v_mov.importe;
    new.comprada_en := v_mov.fecha;
  else
    new.movimiento_id := null;
    new.importe_compra := null;
    new.comprada_en := null;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists metas_compra_validar on public.metas_compra;
create trigger metas_compra_validar before insert or update or delete on public.metas_compra
  for each row execute function public.metas_compra_validar();

-- El gasto con que se compró una meta no se puede borrar (la meta comprada queda bloqueada).
-- La FK ya lo impide; este trigger solo da un mensaje que se entienda.
create or replace function public.movimientos_proteger_compra_meta()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if exists (select 1 from public.metas_compra where movimiento_id = old.id) then
    raise exception 'Este gasto es la compra de una meta («%»): no se puede borrar.',
      (select nombre from public.metas_compra where movimiento_id = old.id limit 1)
      using errcode = 'P0001';
  end if;
  return old;
end;
$$;

drop trigger if exists movimientos_proteger_compra_meta on public.movimientos;
create trigger movimientos_proteger_compra_meta
  before delete on public.movimientos
  for each row execute function public.movimientos_proteger_compra_meta();
