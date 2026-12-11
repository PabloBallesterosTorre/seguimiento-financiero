-- Glosario (diciembre 2026): corrección del histórico. YA APLICADA en producción el
-- 2026-12-11, solo sobre los datos de Pablo, tras copia completa en las tablas
-- respaldo_glosario_20261211_* (movimientos, deudas, inversiones, inversion_operaciones,
-- cuentas, inmuebles, configuracion_usuario). Se deja aquí como registro: sustituye
-- :usuario por el id antes de volver a ejecutarla en otro entorno.
--
-- Deshacer: restaurar tipo, categoria_id, traspaso_grupo_id y tipo_original desde
-- respaldo_glosario_20261211_movimientos (join por id), cuenta_id de deudas desde su
-- respaldo, y volver a llamar a recalcular_inversion.

-- 1. Aportaciones y rescates vinculados a una operación -> tipo inversion, sin categoría (86).
update movimientos m set tipo = 'inversion', categoria_id = null
from inversion_operaciones o
where o.movimiento_id = m.id and m.usuario_id = :usuario and m.tipo in ('gasto', 'ingreso');

-- 2. "Traspasos" entre una cuenta personal y una conjunta -> gasto/ingreso por signo,
--    conservando la categoría (25 grupos, 50 movimientos).
with g as (
  select m.traspaso_grupo_id g
  from movimientos m join cuentas c on c.id = m.cuenta_id
  where m.usuario_id = :usuario and m.tipo = 'traspaso' and m.traspaso_grupo_id is not null
  group by 1 having count(*) = 2 and count(distinct c.ambito) = 2)
update movimientos m set tipo = case when m.importe < 0 then 'gasto' else 'ingreso' end,
  traspaso_grupo_id = null, tipo_original = null
from g where m.traspaso_grupo_id = g.g;

-- 3. Traspasos de la misma propiedad: sin categoría (47 grupos, 4 la tenían).
with g as (
  select m.traspaso_grupo_id g
  from movimientos m join cuentas c on c.id = m.cuenta_id
  where m.usuario_id = :usuario and m.tipo = 'traspaso' and m.traspaso_grupo_id is not null
  group by 1 having count(*) = 2 and count(distinct c.ambito) = 1 and count(distinct m.cuenta_id) = 2)
update movimientos m set categoria_id = null from g where m.traspaso_grupo_id = g.g and m.categoria_id is not null;

-- 4. Cuenta de pago de las dos deudas: todas sus cuotas salen de Ibercaja Personal.
-- update deudas set cuenta_id = '<id Ibercaja Personal>' where usuario_id = :usuario and cuenta_id is null;

-- 5. Recalcular coste de lo vendido, resultado y coste neto de todas las inversiones.
select public.recalcular_inversion(id) from inversiones where usuario_id = :usuario;
