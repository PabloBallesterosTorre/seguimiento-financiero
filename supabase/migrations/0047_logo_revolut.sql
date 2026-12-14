-- Logo de Revolut en el catálogo de bancos (lo aportó Pablo el 14-12-2026). Hasta ahora
-- salía la ficha con la inicial.
update public.bancos
set logo = '/bancos/revolut.png'
where es_defecto and usuario_id is null and nombre = 'Revolut' and logo is null;
