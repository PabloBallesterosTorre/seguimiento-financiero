-- Glosario v2, mejora 7 (decisión de Pablo, 14-12-2026): exportar los movimientos a Excel y
-- volver a subirlos para editar su categoría, subcategoría y descripción.
--
-- Cada edición guarda el estado anterior y el nuevo de cada movimiento, agrupados por lote
-- (una subida). Es la copia de seguridad y el registro para poder revertir. No se edita ni
-- se borra desde la app.
create table if not exists public.movimientos_ediciones_excel (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lote uuid not null,
  movimiento_id uuid not null references public.movimientos (id) on delete cascade,
  antes jsonb not null,
  despues jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists movimientos_ediciones_excel_usuario_idx
  on public.movimientos_ediciones_excel (usuario_id, created_at desc);

alter table public.movimientos_ediciones_excel enable row level security;
drop policy if exists "movimientos_ediciones_excel: ver propias" on public.movimientos_ediciones_excel;
create policy "movimientos_ediciones_excel: ver propias" on public.movimientos_ediciones_excel
  for select using (auth.uid() = usuario_id);
drop policy if exists "movimientos_ediciones_excel: crear propias" on public.movimientos_ediciones_excel;
create policy "movimientos_ediciones_excel: crear propias" on public.movimientos_ediciones_excel
  for insert with check (auth.uid() = usuario_id);

-- Aplica una subida entera en una sola transacción: o entran todos los cambios, o ninguno.
-- Cada cambio trae el estado que se le enseñó al usuario (`antes`): si el movimiento ha
-- cambiado entretanto, no se pisa y se deshace todo. Solo toca descripción, categoría y
-- subcategoría. Con los permisos del usuario (RLS): solo puede tocar sus movimientos.
create or replace function public.aplicar_ediciones_excel(p_cambios jsonb)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_lote uuid := gen_random_uuid();
  v_cambio jsonb;
  v_mov record;
  v_aplicados integer := 0;
begin
  if auth.uid() is null then
    raise exception 'Sesión caducada.' using errcode = 'P0001';
  end if;

  for v_cambio in select * from jsonb_array_elements(coalesce(p_cambios, '[]'::jsonb)) loop
    select id, descripcion, categoria_id, subcategoria_id, tipo
      into v_mov
      from movimientos
     where id = (v_cambio ->> 'id')::uuid and usuario_id = auth.uid()
       for update;

    if not found then
      raise exception 'Un movimiento del Excel ya no existe. No se ha aplicado nada.' using errcode = 'P0001';
    end if;

    if v_mov.descripcion is distinct from (v_cambio -> 'antes' ->> 'descripcion')
       or v_mov.categoria_id is distinct from (v_cambio -> 'antes' ->> 'categoria_id')::uuid
       or v_mov.subcategoria_id is distinct from (v_cambio -> 'antes' ->> 'subcategoria_id')::uuid then
      raise exception 'Algún movimiento ha cambiado desde que se preparó el resumen. No se ha aplicado nada: vuelve a subir el Excel.'
        using errcode = 'P0001';
    end if;

    if v_mov.tipo in ('traspaso', 'inversion') and (v_cambio -> 'despues' ->> 'categoria_id') is not null then
      raise exception 'Los traspasos y los movimientos de inversión no llevan categoría. No se ha aplicado nada.'
        using errcode = 'P0001';
    end if;

    insert into movimientos_ediciones_excel (usuario_id, lote, movimiento_id, antes, despues)
    values (
      auth.uid(),
      v_lote,
      v_mov.id,
      jsonb_build_object('descripcion', v_mov.descripcion, 'categoria_id', v_mov.categoria_id, 'subcategoria_id', v_mov.subcategoria_id),
      v_cambio -> 'despues'
    );

    update movimientos
       set descripcion = v_cambio -> 'despues' ->> 'descripcion',
           categoria_id = (v_cambio -> 'despues' ->> 'categoria_id')::uuid,
           subcategoria_id = (v_cambio -> 'despues' ->> 'subcategoria_id')::uuid
     where id = v_mov.id;

    -- Como al categorizar en la pantalla: con categoría, deja de ser un traspaso sugerido.
    -- Aparte y solo si hace falta: tocar esa columna dispara la comprobación de cuentas
    -- cerradas, y editar la categoría o la descripción no debe pasar por ella.
    if (v_cambio -> 'despues' ->> 'categoria_id') is not null then
      update movimientos set traspaso_sugerido_cuenta_id = null
       where id = v_mov.id and traspaso_sugerido_cuenta_id is not null;
    end if;

    v_aplicados := v_aplicados + 1;
  end loop;

  return v_aplicados;
end;
$$;

revoke all on function public.aplicar_ediciones_excel(jsonb) from public, anon;
grant execute on function public.aplicar_ediciones_excel(jsonb) to authenticated;
