-- Glosario v2, mejora 4 (decisión de Pablo, 14-12-2026): la media de la previsión empieza
-- en una fecha fija y no editable (para Pablo, la nómina del 28-08-2026); antes de ella los
-- datos no son fiables. Null: la media de siempre (los 12 meses anteriores a hoy). Se
-- rellena aparte para cada usuario que lo pida, no aquí.
alter table public.configuracion_usuario add column if not exists inicio_media date;
