-- Glosario v2, mejora 2 (decisión de Pablo, 13-12-2026): el nombre y el tipo de una cuenta no
-- cambian. Se fijan al crearla; la app ya no los ofrece al editar y aquí se impide cambiarlos
-- por cualquier otra vía. No toca ningún dato.
create or replace function public.cuentas_nombre_tipo_fijos()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  if new.nombre is distinct from old.nombre then
    raise exception 'El nombre de una cuenta no se puede cambiar.' using errcode = 'P0001';
  end if;
  if new.tipo is distinct from old.tipo then
    raise exception 'El tipo de una cuenta no se puede cambiar.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists cuentas_nombre_tipo_fijos on public.cuentas;
create trigger cuentas_nombre_tipo_fijos before update of nombre, tipo on public.cuentas
  for each row execute function public.cuentas_nombre_tipo_fijos();
