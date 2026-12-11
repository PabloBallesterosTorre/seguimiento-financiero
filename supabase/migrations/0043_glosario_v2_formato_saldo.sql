-- Glosario v2: el mensaje al no poder cerrar una cuenta mostraba el saldo como "1,091,50"
-- (separadores de miles y decimales del servidor mezclados). Ahora sale "1091,50".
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
