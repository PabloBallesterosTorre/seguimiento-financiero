# Glosario de conceptos financieros: informe de implementación (11/12/2026)

Fuente de verdad: `glosario-conceptos-financieros.md`. Orden seguido: modelo base →
clasificación de movimientos (nuevos e histórico) → cálculos base. **Informes, Home y
Planificador no se han rehecho**: es la última fase, como dice el glosario.

## 1. Qué ha cambiado en la app

| Área | Cambio |
|---|---|
| **Cuentas** | Tipo solo *Corriente* o *Ahorro / remunerada*. **Propiedad** Personal/Conjunta. IBAN obligatorio y validado (dígito de control), salvo que marques "No tiene IBAN propio" (huchas de Revolut). La conjunta pide el **otro propietario**. La remunerada pide su interés. Aviso de "ficha incompleta" en el listado. |
| **Traspasos** | Solo entre cuentas de **la misma propiedad**. Si intentas uno personal↔conjunta, sale un aviso y se bloquea: eso es gasto en una cuenta e ingreso en la otra. **Los traspasos no llevan categoría** y nunca salen en "Sin categorizar". "¿Es un traspaso?" te deja elegir el movimiento o la **otra cuenta**. |
| **Importación** | Si el IBAN de la contraparte es el de una cuenta tuya, ya **no se convierte solo en traspaso**: entra como gasto/ingreso sin categoría con la recomendación "¿Traspaso con X? Aceptar / No es traspaso". |
| **Inversión** | Las aportaciones y los rescates son ahora tipo **inversión**: no son gasto ni ingreso, no se categorizan y van vinculados a su posición. En cada venta se guarda el **coste de lo vendido** (a coste medio, proporcional) y el **resultado** (plusvalía = ingreso, pérdida = gasto). `coste_neto` es ahora el coste que sigue invertido, así que las posiciones cerradas quedan a 0 (antes salía −1,80 €). |
| **Deuda** | Cada deuda tiene su **cuenta de pago**, y el banco sale de esa cuenta. Se elige al darla de alta y se puede cambiar en su ficha. |
| **Activos** | "Inmuebles" pasa a llamarse **Activos**: vivienda, vehículo, garaje, local, terreno u otro. El valor lo metes tú, el activo se puede vincular a una deuda, y en la ficha hay fecha y precio de venta. Un activo vendido pasa al **Histórico** con valor 0 y deja de sumar. |
| **Cálculos base** | `lib/patrimonio.ts`: **patrimonio** = liquidez (todas las cuentas) + inversión + activos − deuda (con el interruptor). **Dinero disponible** con las líneas ingresos, gastos, aportaciones, rescates y resultado. El interruptor con/sin deuda guarda un valor por defecto (*con deuda*) y tu última elección, por usuario, en base de datos. Lo usará Home cuando se rehaga. |

## 2. Corrección del histórico (producción, solo tus datos)

Antes de tocar nada se hizo una copia completa en `respaldo_glosario_20261211_*`
(movimientos, deudas, inversiones, operaciones, cuentas, activos, configuración). Después
un ensayo con recuentos y luego se aplicó en una transacción. Los importes y los saldos
**no cambian**, y los datos del otro usuario no se han tocado (comprobado).

| Corrección | Cuántos |
|---|---|
| Movimientos de Trade Republic vinculados a una compra o venta → tipo inversión, sin categoría | 86 |
| "Traspasos" personal↔conjunta → gasto/ingreso según el signo, conservando la categoría | 25 grupos (50 mov.) |
| Traspasos de la misma propiedad que tenían categoría → sin categoría | 4 grupos |
| Cuenta de pago de *Hipoteca Pablo* y *Yamaha XMAX* → Ibercaja Personal (todas sus cuotas salen de ahí) | 2 |
| Inversiones recalculadas (coste vendido, resultado, coste neto) | 7 |

Resultado: 490 gastos, 383 ingresos, 98 traspasos y 86 de inversión. Los registros se
pueden deshacer desde las tablas de respaldo (ver `supabase/migrations/0041_…sql`).

## 3. Pendiente de ti (necesita tus datos)

1. **20 gastos/ingresos sin categoría** (10 gastos y 10 ingresos), sobre todo de los 10
   grupos personal↔conjunta que eran "traspasos" sin categoría. Ahora te salen en "Sin
   categorizar": dales su categoría.
2. **2 "traspasos" con las dos patas en la misma cuenta** (personal). No son un
   traspaso según el glosario. Dime qué son, o desvincúlalos y categorízalos.
3. **8 ingresos de "Aportación inversión" sin operación** en Trade Republic (60,77 € en
   total; parece saveback). Dime si son aportaciones (vincúlalos a su fondo con
   "¿es una aportación?") o ingresos.
4. **IBAN que falta**: Revolut *Remunerada IVA*, *Ahorro Conjunto* y *Suscripciones*.
   Si son huchas, marca "No tiene IBAN propio".
5. **Otro propietario** de *Comun* y *Ahorro Conjunto*.
6. **Datos de remuneración**: *Remunerada IVA* está como ahorro pero sin interés, y a
   *Ahorro Conjunto* le falta la periodicidad.
7. **Moto Yamaha XMAX**: no tiene activo. Dime su valor actual para darla de alta y
   vincularla a su deuda.
8. **Plan de amortización**: revisa que el capital pendiente de las dos deudas cuadre
   con su cuadro (143.503,44 € y 4.372,08 €).
9. **Una venta del 02/07/2026 de 3,41 € con coste 0**: se hizo cuando la posición ya
   estaba vendida entera, así que cuenta entera como plusvalía. Revisa si era un ajuste
   o un dividendo.

## 4. Propuestas que necesitan tu OK (no implementadas)

1. **Emparejado automático de movimientos idénticos.** Propuesta: mismo importe con
   signo contrario, entre cuentas de la misma propiedad, a ±3 días, y solo si hay
   **un único** candidato por cada lado. Nunca se empareja dos veces el mismo movimiento,
   se puede deshacer con "Desvincular" y, si falta una pata, queda como recomendación.
   Hoy no se hace solo: solo se recomienda.
2. **Catálogo de los 30 bancos principales de España** para elegir el banco en vez de
   escribirlo. Hace falta una fuente actual (listado del Banco de España). ¿Lo hago?
3. **Categorías** para plusvalía/pérdida (propuesta: *Inversión > Plusvalías* como
   ingreso e *Inversión > Pérdidas* como gasto), cobro de un préstamo (*Ingresos >
   Préstamo recibido*) y compra/venta de un activo (*Activos > Compra* / *Activos >
   Venta*).
4. **Activo ↔ deuda**: propuesta de un activo con como mucho una deuda, y una deuda que
   puede financiar varios activos.
5. **Cuentas sin IBAN** (huchas, monederos, efectivo): propuesta de la marca explícita
   "No tiene IBAN propio", que ya existe. ¿Te vale o prefieres otra cosa?

## 5. Sin tocar a propósito

- Las vistas personal/conjunta y las deudas/activos conjuntos son "puntos aún sin
  definir" en el glosario.
- Informes, Home y Planificador son la última fase. Ojo: sus números ya cambian algo,
  porque las aportaciones ya no cuentan como gasto y los traspasos personal↔conjunta sí
  cuentan como gasto e ingreso.
