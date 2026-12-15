# Glosario v2: informe de implementación (11-12-2026)

Encargo: `glosario-conceptos-financieros-v2.md`, que se suma a la v1 (`glosario-conceptos-financieros.md`,
informe en `glosario-informe-implementacion.md`). Se han seguido las reglas de la v1: copia de seguridad,
simulacro, aplicar solo lo indudable y dejar lo demás en la lista para Pablo. Lo marcado como
"Pendiente de Pablo" no se ha implementado. Informes, Home y El Planificador no se han tocado (fase final).

## Copia de seguridad y cambios en la base de datos real

- Tablas de respaldo (con RLS, sin acceso desde la app): `respaldo_glosario_v2_20261211_cuentas`,
  `respaldo_glosario_v2_20261211_categorias` y `respaldo_glosario_v2_20261211_inversiones`.
- Migraciones `0042_glosario_v2` y `0043_glosario_v2_formato_saldo`, aplicadas en producción y en
  desarrollo. Solo añaden tablas, columnas, reglas y disparadores; no reescriben datos.
- Única carga de datos: las 7 cuentas de Pablo se vincularon a su banco del catálogo (Ibercaja, Revolut,
  Trade Republic). El simulacro dio 7 coincidencias exactas por nombre y ninguna dudosa. No se ha tocado
  ninguna cuenta de otro usuario (siguen sin banco vinculado y la app les pedirá elegirlo).
- Comprobado en producción dentro de una transacción que se deshizo después (sin dejar cambios):
  - no se puede cerrar Ibercaja Personal (saldo 1091,50 €);
  - no se puede añadir un movimiento a Ahorro Conjunto, que está cerrada;
  - no se puede borrar una cuenta ni un banco;
  - una deuda conjunta no se puede pagar desde una cuenta personal.

## Mejora 1: Bancos

- Hay una pantalla nueva, **Bancos**, en el menú (grupo Patrimonio). Muestra dos bloques de tarjetas
  con logo y nombre: "Tus bancos" y "Catálogo". Cada tarjeta dice cuántas cuentas tienes en ese banco y
  tiene un botón "+ Crear cuenta" que abre el alta de cuenta con ese banco ya elegido.
- **Catálogo**: 30 bancos por defecto con su logo. No se pueden editar (ni el nombre ni el logo), y se
  impide tanto en la pantalla como en la base de datos.
- **Bancos del usuario**: se crean y se editan (nombre). El logo se sube al crearlo y se guarda en un
  almacenamiento privado (`logos-bancos`): solo PNG, JPEG o WebP de hasta 512 KB, y cada usuario solo
  ve y sube lo suyo. SVG no se admite porque puede llevar código.
- Ningún banco se puede borrar ni ocultar.
- La cuenta guarda ahora el banco elegido (`banco_id`), y el nombre del banco se copia solo desde él.
  En el alta de cuenta el banco es obligatorio.

**Lista del catálogo y orden**: el criterio es el número de clientes en España. Fuentes:
[sincomisiones.org 2026](https://sincomisiones.org/blog/bancos-con-mas-clientes-en-espana-en-2026),
[sincomisiones.org 2025](https://sincomisiones.org/blog/bancos-con-mas-clientes-2025) y
[helpmycash.com 2024](https://www.helpmycash.com/blog/cuales-son-los-bancos-con-mas-clientes-en-espana-en-2024/).

Solo hay cifras comparables publicadas para los primeros:

| Banco | Clientes |
|---|---|
| CaixaBank | 18,9 M |
| Santander | 15,4 M |
| BBVA | 11 M |
| Sabadell | 6,5 M |
| Grupo Caja Rural | 6,5 M |
| Revolut | 6,3 M |
| ING | 4,6 M |
| Unicaja | 4,5 M |
| Cajamar | 3,9 M |
| Kutxabank | 2,3 M |
| Openbank | 2,3 M |
| N26 | 2 M |
| Trade Republic | 2 M |
| Ibercaja | 1,6 M |
| Laboral Kutxa | 1,15 M |
| Bankinter | ~1-2 M |

**El resto del orden (del puesto 15 en adelante) es aproximado**: Abanca, imagin, EVO, MyInvestor,
Deutsche Bank, Banca March, Mediolanum, Pibank, WiZink, bunq, Self Bank, Andbank, Caja de Ingenieros y
Arquia. Los tres que Pablo ya usa (Ibercaja, Revolut, Trade Republic) están dentro de los 30.

**Logos**: son el icono oficial que publica la web de cada entidad (favicon o icono de móvil),
descargados de su dominio oficial e incluidos en el proyecto (`public/bancos/`). **Faltan dos, para
Pablo**:
- **Revolut**: su web rechazó todas las descargas.
- **EVO Banco**: su web devolvía el icono de Bankinter (su matriz), así que se descartó.

Mientras falten, sus tarjetas muestran la inicial. Si Pablo nos pasa un logo de origen fiable, se añade.

## Mejora 2: estado de la cuenta (abierta o cerrada)

- Se reutiliza el campo que ya existía (`activa`): verdadero = abierta, falso = cerrada. No hay un
  tercer estado. Ninguna cuenta ha cambiado de estado: Ahorro Conjunto ya estaba cerrada (la cerró
  Pablo) y el resto siguen abiertas.
- **Las cuentas no se borran**: el botón "Eliminar" se ha quitado y la base de datos lo impide.
- **Ficha de la cuenta** (`/cuentas/[id]`, a la que se llega desde el nombre o desde "Ficha"):
  - muestra sus datos, las deudas que se pagan desde ella y la estimación de intereses;
  - tiene el estado con los botones "Cerrar cuenta" (pide confirmación) y "Reabrir".
- **Cerrar** solo se permite con saldo 0 y sin deudas que se paguen desde la cuenta. El saldo se
  calcula en la base de datos con el saldo inicial más todos los movimientos, en decimal exacto (sin
  errores de redondeo). Si no se puede, se explica por qué: el saldo que tiene, o qué deuda hay que
  mover antes de cuenta. Reabrir no tiene condiciones.
> **Actualizado en la segunda entrega (13-12-2026)**: las reglas de cuenta cerrada, los selectores y
> la importación han cambiado. Lo vigente está en la sección «Segunda entrega» al final. Lo que sigue
> es lo que se hizo el 11-12-2026.

- **Una cuenta cerrada**:
  - rechaza con error los movimientos nuevos (alta manual, importación y movimientos movidos a ella);
  - rechaza los traspasos nuevos, como origen o como destino;
  - rechaza los apuntes y los previstos;
  - no se puede elegir como cuenta de pago de una deuda;
  - tampoco permite quitar movimientos, cambiar su importe ni moverlos a otra cuenta, para que su saldo
    siga siendo 0;
  - queda fuera de la recomendación por IBAN y del emparejamiento automático.

  Los traspasos antiguos no se tocan.
- **Selectores**: las cuentas cerradas siguen apareciendo, al final y con "(cerrada)", y dan error si
  se eligen (como dijo Pablo).
- **Importación**: si la cuenta del archivo está cerrada, la importación falla con un mensaje claro. En
  la importación de traspasos, las filas cuya cuenta de la otra parte está cerrada se rechazan y se
  listan, y el resto se importa.

**Para Pablo: movimientos que llegan tarde a una cuenta cerrada**. Con los datos reales, la única
cuenta cerrada es Revolut Ahorro Conjunto, con saldo 0 y 69 movimientos; el último es del 08-12-2026,
el del vaciado antes de cerrarla. Hoy no hay ninguno pendiente. Si llegara uno tarde, se rechazaría con
error (la regla de Pablo) y habría que reabrir la cuenta para meterlo.

## Mejora 3: estimación de intereses de las cuentas remuneradas

Cálculo en `lib/proyeccion.ts`, el mismo motor que usa la previsión. Funciona así:
- El saldo de partida es el saldo actual.
- Cada mes se suman los movimientos previstos de esa cuenta: los ingresos y gastos estimados (ver
  mejora 4), las cuotas de deuda que se pagan desde ella y los apuntes futuros.
- Interés del mes = saldo × TIN / 12. Se acumula y **se abona en la cuenta según su periodicidad de
  pago**: mensual cada mes, trimestral en marzo, junio, septiembre y diciembre, anual en diciembre.
  Desde que se abona, produce interés (interés compuesto).
- Se usa el **TIN** (el campo de la ficha se llama "TIN, % anual"), nunca la TAE.
- Se usa el tipo vigente de la ficha, sin cambios futuros (los tipos variables están pendientes de
  Pablo).
- Un saldo negativo no genera interés.

La ficha de la cuenta muestra los 12 primeros meses: saldo previsto, interés del mes, abonado y total.
El cálculo interno llega a 30 años.

Si falta un dato (tipo o periodicidad), no se inventa: se avisa de qué falta. La periodicidad es ahora
obligatoria en las cuentas remuneradas.

**Para Pablo**, sobre los datos reales:
- **Trade Republic Personal** (2,25 %, mensual) tiene estimación.
- **Revolut Ahorro Conjunto** está cerrada, así que no necesita estimación. Además le falta la
  periodicidad.
- **Revolut Remunerada IVA** no está marcada como remunerada, aunque su nombre lo sugiere. ¿Lo es?
- Hay que confirmar el supuesto de abono: trimestral en marzo, junio, septiembre y diciembre, y anual
  en diciembre. Si el banco abona en otros meses, se ajusta.

## Mejora 4: la previsión (cálculo base, sin pantallas)

**Qué había**: la previsión anterior partía de los "movimientos previstos" (recurrentes que se dan de
alta a mano) y de sugerencias. No hacía medias del histórico, no llegaba a 30 años ni calculaba
inversión, activos y deuda por mes. Esas pantallas (Previsión, El Planificador) siguen como estaban:
rehacerlas es la fase final.

**Qué hay ahora**: un motor puro y probado (`lib/proyeccion.ts`, con 18 pruebas) y su lectura de datos
(`lib/proyeccionDatos.ts`). Para cada uno de los 360 meses siguientes (30 años) da, en las vistas
personal, conjunta y total:
- liquidez, inversión, activos y deuda;
- patrimonio con y sin deuda;
- ingresos, gastos y aportaciones del mes.

Reglas aplicadas:

- **Por categoría**: se cuentan sus ingresos y gastos del año natural (el mayor de este año y del
  anterior, para no quedar a cero en enero).
  - **Con 4 o menos**, cada movimiento se repite literal: mismo mes, mismo importe y misma cuenta.
  - **Con más de 4**, se usa la media de los últimos 12 meses, por cuenta. Si la categoría tiene menos
    de 12 meses de historia, la media se hace sobre los meses que tiene.
  - Sin inflación ni ponderaciones.
- **Quedan fuera** los traspasos, las aportaciones y los rescates de inversión.
- **Importe fijado en la categoría** (el bonus): en la ficha de la categoría, el bloque "Previsión"
  permite fijar importe, ingreso o gasto, mes y cuenta. Ese importe sustituye al histórico de la
  categoría y entra en la vista de esa cuenta.
- **Cuotas de deuda**: salen del plan de amortización de cada deuda (cuota mensual con el método
  francés, más el valor residual cuando toca). Su categoría queda fuera de la media para no contarla
  dos veces. La deuda deja de aparecer cuando termina.
- **Intereses de las cuentas remuneradas**: salen de la estimación de la mejora 3. La categoría de
  intereses de esas cuentas queda fuera de la media.
- **Inversiones**: valor actual, más su rentabilidad esperada (mensualizada), más su aportación
  recurrente. La aportación resta liquidez pero no es gasto. Sin rentabilidad, la inversión se queda en
  su valor y se avisa.
- **Activos**: se mantienen en su valor actual, sin revalorización. La ficha tiene "Valor de
  adquisición" y "Valor actual".
- **Apuntes futuros**: los previstos de una sola vez, que ahora exigen cuenta.
- **"No se repite"**: casilla en la ficha de la categoría, y en cada movimiento un interruptor de tres
  posiciones en su fila (como su categoría, no se repite, sí se repite). Manda el movimiento. Solo
  afecta a la previsión.
- **Selector Personal / Conjunta propio en deuda, inversión y activo**: tiene que coincidir con el de
  su cuenta. Se comprueba en la pantalla y en la base de datos. Tampoco se puede cambiar la propiedad de
  una cuenta mientras algo ligado a ella no coincida. Los activos tienen ahora un campo de cuenta.

**Propuesta para Pablo: qué pasa con un apunte cuando llega el movimiento real.** Hoy el apunte solo
cuenta si su fecha es igual o posterior a hoy, así que deja de contar en cuanto pasa su fecha. Si el
movimiento real llega antes de esa fecha, se contaría dos veces durante unos días. Propuesta: al
importar o crear el movimiento real, ofrecer "este movimiento es el apunte X" y, si se acepta, marcar el
apunte como cumplido. Es lo mismo que ya hace la conciliación de previstos. Espera tu OK.

## Datos reales: lista para Pablo (no se ha cambiado nada de esto)

1. **Inversiones sin datos de previsión**: las 7 inversiones no tienen cuenta, propiedad (personal o
   conjunta) ni rentabilidad esperada, y ninguna está marcada como recurrente.
   - Hoy la previsión las deja en su valor y las cuenta como personales, con aviso.
   - Las aportaciones semanales a Vanguard existen como movimientos previstos, pero no están vinculadas
     a sus inversiones.
   - Hace falta que Pablo ponga a cada una su cuenta, su propiedad y su rentabilidad, y que vincule las
     aportaciones.
2. **Activos**: no hay ninguno dado de alta.
3. **Deudas**: Yamaha XMAX e Hipoteca Pablo son personales, se pagan desde Ibercaja Personal (personal)
   y coinciden. Sus categorías (Cuota XMAX y Pago Hipoteca Pablo) solo tienen las cuotas, sin otros
   gastos mezclados.
4. **Apunte duplicado**: el apunte "Pago final Yamaha XMAX (valor residual)" (3073,15 €) repite el
   valor residual que la previsión ya saca del plan de la deuda, así que se contaría dos veces.
   **Hecho (12-12-2026, con el OK de Pablo)**: borrado. Copia en
   `respaldo_glosario_v2_20261212_previsto_xmax`. El pago final sigue en la previsión porque sale de la
   ficha de la deuda (valor residual 3073,15 € el 25-06-2028). La cuota mensual prevista no se ha
   tocado.
5. **Categorías que mezclan partidas**:
   - **Nómina**: 8 cobros en 7 meses, de 2137,83 a 2353,02 €. Un mes tiene dos cobros, probablemente
     paga extra o atrasos. Si hay paga extra, conviene una categoría propia para que vaya literal en su
     mes.
   - **Vacaciones**: 19 movimientos en noviembre y diciembre, con un gasto de -2197,81 € y un ingreso
     de +3000 €.
   - **Hogar, Compras y Alimentación**: tienen ingresos grandes sueltos (+1000, +500, +180) que
     probablemente sean devoluciones o reparto de gastos.
6. **"Pago Hipoteca Marta"** (5 cuotas de 363 €) no es una deuda dada de alta, así que la previsión la
   trata con la media como un gasto más. Si es una hipoteca que paga Pablo, conviene darla de alta como
   deuda (conjunta o personal, según la cuenta).
7. **Categorías de una sola vez**, candidatas a "no se repite" (sin marcar; lo decides tú). Con la
   regla de 4 o menos se repetirían literales cada año:

   | Categoría | Importe | Mes |
   |---|---|---|
   | Vivienda | -1800 | julio |
   | IBI | -129,21 | julio |
   | Basuras | -51,17 | julio |
   | Futbol | -118 | octubre |
   | Microsoft | -99 | noviembre |
   | Entradas | -83,99 | septiembre |
   | Colonias | -80 | julio |
   | American Express | -16 | junio |
   | Hostinger | -210,41 | septiembre |
   | Vuelos | -570 y +570 | septiembre |
   | Boda | -470 | junio y septiembre |

   IBI, Basuras, Microsoft y Hostinger parecen anuales: lo correcto es dejarlos repetir.
8. **Movimientos grandes y puntuales sin categoría** (no hay altas de deuda ni compras o ventas de
   activos en el histórico):
   - Común: -6499,60 y +6000.
   - Personal: -8177,20 y +7916,15.

   Hay 117 movimientos sin categoría desde enero. Mientras no tengan categoría, la previsión no los
   proyecta y lo avisa. Propuesta: si son traspasos o compras puntuales, categorizarlos y marcarlos
   "no se repite".
9. **"Aportación inversión"** (saveback de Trade Republic, 7 ingresos pequeños): hoy cuentan como
   ingreso y entran en la media.
10. **Intereses**: una sola categoría para todas las cuentas. En Trade Republic queda fuera de la media
    porque lo calcula la estimación. En las demás cuentas entra en la media.

## Decisiones pendientes de Pablo (no implementadas)

- ~~**Bancos**: logo obligatorio y cambio al editar~~ → resuelto en la segunda entrega.
- ~~**Selector del movimiento nuevo**~~ → resuelto en la segunda entrega.
- **Tipos de interés**: tipos variables con fecha, y tramos de saldo.
- **Propuestas de este informe**: el apunte al llegar el movimiento real y el tratamiento de los
  movimientos grandes.

## Notas técnicas

- Los errores de reglas de la base de datos (código P0001) se muestran al usuario tal cual; el resto se
  sustituye por un mensaje genérico (`lib/errores.ts`).
- Pruebas: 471 en verde, `tsc` sin errores y `npm run build` correcto.

---

# Segunda entrega (13-12-2026)

Pablo mandó la v2 actualizada (la v1 no cambia). Esto es lo que se ha hecho con ella.

## Copia de seguridad y cambios en la base de datos real

- **Copia**: antes de tocar nada, la definición de las dos reglas que se sustituyen
  (`movimientos_cuenta_abierta` y `previstos_cuenta_abierta`) quedó guardada en la tabla
  `respaldo_glosario_v2_20261213_funciones`.
- **Migración `0044_glosario_v2_cierre_y_logos.sql`**, primero en desarrollo y luego en la base real.
  Solo añade reglas y una tabla; no cambia ningún dato.
- **Comprobación en la base real**, dentro de una transacción deshecha al terminar:
  - Ahorro Conjunto rechaza movimientos;
  - cerrar y reabrir queda registrado;
  - un movimiento anterior al cierre entra; uno posterior da error;
  - un banco sin logo se rechaza;
  - el registro no se puede borrar.

## Mejora 1: Bancos

- **Logo obligatorio** en los bancos propios. El formulario no deja crear uno sin logo, y la base de
  datos tampoco (regla `bancos_logo_obligatorio`). El logo se sube primero y el banco se crea ya con
  él; si el alta falla, el fichero subido se borra.
- **Cambiar el logo al editar**. Si no se sube otro, se mantiene el actual, así que nunca queda vacío.
  El fichero anterior se borra.
- **Los bancos del catálogo** siguen sin poder editarse (ni nombre ni logo).
- **Bancos propios sin logo**: no hay ninguno. Hoy no existe ningún banco creado por un usuario, así
  que no hay nada que listar.

## Mejora 2: cuentas cerradas

- **Registro de cierres y aperturas** (tabla `cuentas_estado_log`):
  - Cada vez que una cuenta se cierra o se reabre, la base de datos anota la cuenta, la acción, la
    fecha (hora de España) y quién lo hizo.
  - Desde la app no se puede editar ni borrar.
  - Se ve en la ficha de la cuenta, apartado «Historial de estado».
  - Las cuentas que ya existían no tienen historial: no se inventa.
- **Fecha de cierre vigente**: la del último cierre mientras la cuenta siga cerrada.
- **Movimientos en una cuenta cerrada**, en el alta manual y en la importación:
  - **Fecha posterior al cierre (o sin fecha)**: error, que dice desde cuándo está cerrada y que hay
    que reabrirla.
  - **Fecha igual o anterior al cierre**: se guarda con un aviso. El aviso dice que la cuenta está
    cerrada y qué saldo calculado le queda.
  - Solo se guarda el movimiento: no se regulariza nada.
- **Traspasos**, con la misma regla de la fecha en cada una de las dos cuentas:
  - con una cuenta cerrada y fecha anterior o igual al cierre, el traspaso se guarda con el aviso
    «situación anómala»;
  - las cuentas cerradas nunca entran en la recomendación por IBAN ni en el emparejamiento
    automático, aunque la fecha sea anterior al cierre (ni como la otra cuenta ni como la del
    movimiento): con ellas el traspaso solo se crea a mano, con «Nuevo traspaso»;
  - los traspasos ya emparejados no se tocan.
- **Apuntes**: misma regla, con la fecha de inicio del apunte.
- **Importación**: entra lo válido, y aparecen dos listas aparte:
  - «Importadas con aviso»: cuenta cerrada y fecha anterior o igual al cierre;
  - «No importadas», con su motivo, por ejemplo «cuenta cerrada: reábrela para importarlo».

  Antes de confirmar, la vista previa ya avisa de cuántas filas entrarán con aviso. En el selector de
  la importación las cuentas cerradas siguen apareciendo con su fecha de cierre, porque un archivo trae
  muchas fechas y el reparto se hace fila a fila.
- **Selector del movimiento nuevo y del traspaso nuevo**: una cuenta cerrada solo sale si la fecha
  elegida es igual o anterior a su cierre, y lleva la marca «cerrada». Se vuelve a comprobar cada vez
  que cambia la fecha.
- **Resto de selectores** (deudas, inversiones, activos, apuntes, categorías): las cerradas ya no
  salen. Sustituye al «(cerrada)» de la primera entrega.
  - La excepción es la cuenta que ya está elegida en esa ficha, para no perder el dato al editar.
  - Hoy no hay ninguna en ese caso.
- **Lista de cuentas**: por defecto muestra las abiertas. El filtro «Cerradas (n)» muestra las otras.
  Se reabren desde la ficha, y la apertura queda registrada.
- **Informes**: las cuentas cerradas en informes pasados (hasta su fecha de cierre) van con la fase
  de informes. Hoy los informes ya cuentan solo las cuentas abiertas.

### Para Pablo: fecha de cierre de Revolut Ahorro Conjunto

Ahorro Conjunto se cerró antes de que existiera el registro, así que **no consta su fecha de cierre**.
No se ha inventado. Mientras no la confirmes, la cuenta rechaza cualquier movimiento, traspaso o
apunte, sea de la fecha que sea, como hasta ahora.

Su último movimiento es del 08-12-2026 (el vaciado). Si confirmas que se cerró ese día, se registra
ese cierre y a partir de ahí se aplica la regla normal.

**Resuelto (13-12-2026)**: Pablo confirmó que se cerró el 08-12-2026. Ese cierre se ha anotado en el
registro de la cuenta, a nombre de Pablo. No tiene ningún movimiento posterior a esa fecha. Desde
ahora admite, con aviso, lo que sea de esa fecha o anterior, y rechaza lo posterior.

### Para Pablo: el nombre y el tipo de una cuenta SÍ se pueden cambiar hoy

Lo pediste comprobar antes de bloquear nada, y **no se ha bloqueado nada**.

- **Hoy se puede cambiar**, desde Cuentas → Editar:
  - el nombre (texto libre);
  - el tipo (corriente o ahorro);
  - también el banco, la propiedad (con la regla de que no choque con sus deudas, inversiones o
    activos), el IBAN y los datos de remuneración.
- **Si cambias el nombre**, se ve el nuevo en todas partes: los movimientos guardan la cuenta, no su
  nombre.
- **Si quieres bloquear el nombre y el tipo**, dímelo y se quitan del formulario de edición y de la
  base de datos.

**Resuelto (13-12-2026)**: Pablo pidió bloquearlos, y ya no se pueden cambiar.
- **Formulario**: al editar una cuenta, el nombre y el tipo solo se ven. Al crearla se avisa de que
  después no se podrán cambiar.
- **Servidor**: la acción de editar ya no los envía.
- **Base de datos**: la migración `0045_cuentas_nombre_tipo_fijos.sql` rechaza cualquier cambio. No
  toca datos: las 11 cuentas ya tenían un tipo válido (corriente o ahorro).
- **El resto de la ficha** sigue editable: banco, propiedad, IBAN y remuneración.

## Mejora 3: tipos variables y tramos

Pendiente de que lo confirmes más adelante, como dice la v2. No se ha hecho nada.

## Mejora 5: Metas de compra y reparto en porcentajes (solo revisión, no se ha implementado nada)

1. **¿Existe ya un reparto tipo 50-30-20?** Sí.
   - **Dónde**: `lib/regla503020.ts`, pintado por `components/Regla503020.tsx` en Inicio y en Informes.
   - **Apartados y porcentajes**:

     | Nombre | Porcentaje |
     |---|---|
     | Necesario | 50 % |
     | Caprichos | 30 % |
     | Ahorro | 20 % |

   - **Los porcentajes son fijos** en el código (`REFERENCIA_503020`): no se configuran.
   - **Cómo se reparte**: cada categoría lleva un **bloque** (campo `bloque`: `ingreso`, `necesario` o
     `capricho`). Una subcategoría sin bloque hereda el de su madre.
   - **El ahorro no se marca**: es lo que sobra de los ingresos. Las categorías de inversión cuentan
     dentro del ahorro.
   - Lo que no tiene bloque sale como «sin clasificar».
   - **Tus categorías hoy**:

     | Bloque | Categorías |
     |---|---|
     | Sin bloque | 32 |
     | Necesario | 10 |
     | Caprichos | 9 |
     | Ingreso | 5 |

     Además, 1 categoría es de inversión.
2. **¿Metas, huchas o listas de la compra?**
   - No existe nada de metas de compra ni listas de la compra.
   - «Hucha» solo aparece como tipo de cuenta sin IBAN propio (subcuentas de Revolut): es una cuenta
     normal, sin objetivo ni importe meta.
   - La antigua tabla `objetivos_ahorro` sigue en el esquema, pero está vacía y ya no se usa.
3. **Configuración de Perfil**: pestañas General, Objetivo de ahorro, Meses, Claude e Invitaciones.
   - **General**: email, nombre, moneda base e idioma.
   - **Objetivo de ahorro**: un único importe mensual, igual para todos los meses. El tuyo es 500 €.
   - **El interruptor `incluir_inversion_en_ahorro`**: decide si la aportación a inversión del mes
     cuenta como ahorro. **Lo tienes desactivado**, así que tu ahorro es ingresos − gastos −
     inversión.
   - **Dónde se usan los dos**: en Inicio (cumplimiento del objetivo) y en Informes.
4. **Atributos de la ficha de una cuenta**: son columnas sueltas de la tabla `cuentas`:
   - `nombre`, `tipo`, `banco_id` y `banco_nombre`, `ambito` (personal o conjunta),
     `otro_propietario`;
   - `iban` y `sin_iban`;
   - `es_remunerada`, `tipo_interes` y `periodicidad_pago_interes`;
   - `moneda`, `saldo_inicial` y `saldo_actual`, `activa`.

   No hay una tabla genérica de atributos. Un futuro selector «caprichos» en la ficha sería una columna
   más, como estas.
5. **¿Las categorías tienen apartado o tipo de gasto?** Sí, el `bloque` del punto 1. Las demás
   columnas de la categoría no son de apartado:
   - `no_se_repite`;
   - el importe fijo con su tipo, su mes y su cuenta;
   - `es_categoria_inversion`.
6. **¿Cómo se categorizan hoy los movimientos de inversión importados?**
   - **Si la fila trae ISIN y participaciones** (extracto de bróker): la importación la guarda como
     tipo «inversión», **sin categoría**, y además registra la operación en la posición. Hoy tienes 89
     movimientos así, todos sin categoría.
   - **Si la fila no trae esos datos**: entra como gasto o ingreso normal y se categoriza como
     cualquier otro movimiento.
   - **En el 50-30-20**: si su categoría es de inversión, cuenta como ahorro.

## Comprobaciones

- Pruebas: 481 en verde, entre ellas las nuevas de `lib/cuentasCerradas.test.ts`.
- `tsc` sin errores y `npm run build` correcto.

# Tercera entrega (14-12-2026): Mejora 5, Metas de compra y reparto en porcentajes

Implementada a petición de Pablo («Sí, implementa la mejora 5»).

## Lo que había antes y se ha quitado (para no perderlo)

- **Tu objetivo de ahorro fijo era 500,00 € al mes**, con el interruptor «incluir la inversión en el
  ahorro» **desactivado**.
- Se ha copiado en la tabla `respaldo_glosario_v2_20261214_objetivo` antes de tocar nada.
- Las columnas siguen en la base de datos, pero la app ya no las usa:
  - el objetivo fijo lo sustituye el porcentaje del apartado de ahorro;
  - el interruptor desaparece, porque la inversión ya es su propio apartado.
- La pestaña «Objetivo de ahorro» de Configuración pasa a llamarse **Reparto** y recuerda el importe
  antiguo como referencia.

## Cambios en la base de datos (migración 0046)

- `reparto_apartados`: tus apartados, cada uno con nombre, porcentaje y tipo.
  - Los tipos son gasto, metas de compra, ahorro e inversión.
  - Los porcentajes tienen que sumar 100 %.
  - Como mucho hay un apartado de metas, uno de ahorro y uno de inversión.
- `reparto_cambios`: el historial de cada reparto guardado, con la fecha desde la que vale. Así, un
  cambio cuenta desde ese momento y no recalcula nada anterior.
- `categorias.apartado_id`: el apartado de cada categoría. Solo puede ser un apartado de gasto o de
  inversión.
- `cuentas.es_caprichos`: el selector «cuenta de caprichos».
- `metas_compra`: cada meta, con estos campos:
  - nombre, precio y propiedad (personal o conjunta);
  - estado (activa, comprada o cancelada);
  - el gasto de la compra.

**Reglas que la base de datos hace cumplir:**

- Solo se compra con un gasto de una cuenta de caprichos.
- Una meta comprada no se puede editar ni borrar.
- El gasto de una compra no se puede borrar.

## Qué hace la app

### Configuración → Reparto

- Creas tus apartados con su porcentaje.
  - Mientras no hay ninguno, la pantalla propone el 50/30/20 de siempre.
  - **No se ha guardado ninguno por ti.**
- Una vez guardado, aparece la tabla de categorías con el apartado propuesto para cada una.
  - **No se aplica hasta que pulses «Guardar asignación»**: así revisas la lista antes.
  - Cada fila se puede cambiar.
- Las categorías de ingreso no llevan apartado: son la base del reparto, y cuentan todos los
  ingresos.
- Una categoría nueva nace ya con su apartado propuesto.

**Criterio de la propuesta:**

1. Categoría de ingreso: sin apartado (es la base).
2. Categoría de inversión: el apartado de inversión.
3. Bloque «necesario» o «caprichos»: el apartado de gasto cuyo nombre lo recuerde.
   - Para necesario: «necesari», «básic», «fij», «esencial».
   - Para caprichos: «capricho», «desea», «ocio», «gusto».
   - Si ninguno lo recuerda, el primer apartado de gasto.
4. Sin bloque: sin apartado, hasta que lo elijas tú.
5. Una subcategoría sin bloque propio sigue a su madre.

### Inicio e Informes

- Con un reparto guardado, el bloque del 50/30/20 se sustituye por **«Reparto»**.
- Para cada apartado enseña:
  - la referencia, que es su porcentaje de lo que entra en el mes;
  - lo real hasta hoy;
  - la previsión al cierre.
- **Ahorro**: es lo que queda. Tu objetivo de ahorro es su porcentaje, y se dice si se cumple.
- **Inversión**: aportaciones menos rescates, incluidos los movimientos del bróker sin categoría.
- **Metas de compra**: lo traspasado neto a tus cuentas de caprichos. No dice si se cumple, tal como
  pedía el documento; eso queda para los informes.
- Sin reparto guardado, se sigue viendo el 50/30/20, con un enlace a Configuración → Reparto.

### Cuentas

- En la ficha hay una sección **Caprichos** para marcar o desmarcar la cuenta.
  - Desmarcar avisa siempre.
  - Una cuenta cerrada no se puede marcar.
  - **No se ha marcado ninguna por ti.**
- En la lista de cuentas, las de caprichos llevan una etiqueta.

### Futuro → Metas de compra (pantalla nueva)

- **El fondo personal y el conjunto**: la suma de los saldos de tus cuentas de caprichos abiertas de
  cada propiedad.
- **Cuánto toca traspasar a caprichos cada mes**, en total y por propiedad.
  - Se calcula como el % del apartado de metas × los ingresos medios previstos, que son la media de
    los 12 primeros meses de la previsión de esa propiedad.
  - Nunca se reparte por cuenta, y la app no mueve dinero.
- **Alta de metas**: nombre, precio y propiedad.
- **Cada meta activa** muestra:
  - «Aprobada» si el fondo de su propiedad cubre el precio, o «Faltan X €»;
  - el **mes estimado** en que se llegaría, según la previsión más el objetivo mensual.
- **Acciones sobre cada meta:**
  - Editar.
  - Cancelar: solo la quita de la lista, y pide confirmación.
  - **Marcar como comprada**: eliges el gasto de la compra entre los de tus cuentas de caprichos de
    los últimos 6 meses. Si el gasto no coincide con el precio, manda el gasto y se avisa. Después,
    la meta queda bloqueada.
- **Las compradas** se ven aparte: precio, gasto real y fecha.

## Interpretaciones mías (revísalas)

- **El apartado de metas solo mide traspasos a caprichos.**
  - Las compras, intereses y demás movimientos dentro de una cuenta de caprichos no cuentan en el
    reparto, para no contar dos veces el mismo dinero.
  - Un traspaso entre dos cuentas de caprichos se anula.
- **A un apartado de ahorro o de metas no se le pueden asignar categorías**: el ahorro es lo que
  sobra, y metas se mide por traspasos.
- **Los ingresos medios se calculan por propiedad** (personal o conjunta), igual que el fondo.
- **Una meta conjunta puede comprarse con un gasto de una cuenta de caprichos personal** (o al revés):
  se permite, pero avisa. Lo normal es que sea de su misma propiedad.
- **Inicio e Informes usan el reparto vigente hoy.**
  - Los porcentajes cuentan desde que los guardas.
  - El historial queda registrado para los informes futuros.
- **Cuenta de caprichos cerrada**: deja de sumar al fondo. Si no queda ninguna de esa propiedad, sus
  metas siguen activas pero no se pueden aprobar.

## Lo que tienes que hacer tú

1. **Guardar tu reparto en Configuración → Reparto**: tus apartados y porcentajes, incluido uno de
   metas de compra si lo quieres.
2. **Revisar la asignación de categorías propuesta** y pulsar «Guardar asignación».
3. **Marcar tus cuentas de caprichos** desde su ficha. Si aún no existen, créalas primero.
4. **Crear tus metas** en Futuro → Metas de compra.

## Comprobaciones (tercera entrega)

- Pruebas: 495 en verde, entre ellas las nuevas de `lib/reparto.test.ts`.
- `tsc` sin errores y `npm run build` correcto.
- Migración 0046 aplicada en desarrollo y en producción.
- Probada en producción como Pablo dentro de una transacción deshecha:
  - un reparto que suma 90 % se rechaza;
  - uno de 4 apartados se guarda con su foto en el historial;
  - se crea una meta.
- Después no quedó nada guardado: 0 apartados, 0 metas y 0 cuentas de caprichos.

# Cuarta entrega (14-12-2026): saldos netos en el reparto

Aplica la decisión de Pablo del glosario v2 actualizado: el reparto se calcula con saldos netos.

## Lo que se ha cambiado

- **Cálculo por categoría**: cada categoría y cada subcategoría se netea dentro del periodo. Neto positivo,
  ingreso por ese importe; neto negativo, gasto de su apartado. El tipo de la categoría ya no decide.
- **Previsión al cierre**: lo real y lo pendiente se netean juntos, en un solo periodo. Antes se sumaban dos
  repartos, cada uno neteado por su lado.
- **Inversión**: las categorías del apartado de inversión y los movimientos de inversión sin categoría siguen
  yendo a ese apartado con su signo. Aportar suma y rescatar resta; nunca cuentan como ingreso.
- **Sin categoría**: un movimiento sin categoría va a «sin apartado» con su signo, porque no se sabe si es
  ingreso o gasto.
- **Configuración → Reparto**: las categorías de ingreso ya pueden llevar apartado. Solo se usa los meses en
  que su neto sale negativo.

## Lo visto en la pantalla de reparto de diciembre: causas

Periodo del 26-11 al 24-12 de 2026, movimientos reales hasta el 14-12.

**1. La base de ingresos de unos 10.940 € no venía de sumar en bruto.**
- Lo entrado hasta hoy ya era neto: 6.771,20 €.
  - Paga Extra: 2.348,26 €.
  - Nómina: 2.169,83 €.
  - Alquiler: 1.800 €.
  - Viaje Trabajo: 435 €.
  - Intereses: 18,11 €.
  - Los reembolsos de Alimentación (139,77 €) y Ocio (80 €) ya restaban de su gasto.
- Los unos 4.170 € de más son **dos previstos que se cuentan dos veces**. Ya llegaron de verdad, pero no
  están vinculados («conciliados») a su movimiento real en este periodo:
  - **Paga Extra**: previsto semestral de 2.350 €, sin ninguna conciliación.
  - **Alquiler**: previsto de 1.800 €. Su última conciliación es la del 05-11, que cae en el periodo
    anterior.
- La Nómina sí está conciliada (26-11) y no se duplica.
- Los saldos netos no lo arreglan: se arregla vinculando esos movimientos con su previsto en Previsión, o
  con la conciliación automática propuesta más abajo.

**2. «Ocio y demás» marcaba 0 €.**
- No hay ninguna categoría asignada a ese apartado.
- La propuesta llevó todas las de «caprichos» a «Caprichos», porque su nombre coincide.
- Ahora tienen apartado todas las categorías salvo las 5 de ingreso: Nómina, Paga Extra, Alquiler Casa
  Pablo, Viaje Trabajo e Intereses.
- Si quieres que algunas (Ocio, Restaurantes, Vacaciones…) cuenten en «Ocio y demás», cámbialas en
  Configuración → Reparto.

**3. La inversión prevista salía a unos 750 €.** Es la misma duplicación que en el punto 1.
- Lo ejecutado hasta hoy son 254,20 €: dos semanas de 125 € más 4,20 € de saveback.
- La previsión añade las aportaciones semanales del mes entero (unos 500 €).
- Las ejecuciones del bróker no están conciliadas con los tres previstos de Vanguard, así que esas dos
  semanas cuentan dos veces.

## Aportación a la cuenta común (datos reales; no se ha recategorizado nada)

**Sí se usan subcategorías:** la nota de la v2 decía que no, pero «Pablo» y «Marta» son subcategorías de
«Aportación comun».

**Cómo se registra cada aportación:**
- En la cuenta Personal, como gasto en «Aportación comun › Pablo».
- En la cuenta Comun, como ingreso en la misma subcategoría.
- No están registradas como traspaso.

**Efecto en cada vista:**
- En la vista total, los dos lados se anulan.
- En la personal, cuentan como gasto de Necesario.
- En la conjunta, como ingreso.

**Lo aportado por Pablo desde Personal:**

| Mes | Aportación |
|---|---|
| Agosto | −631,75 € |
| Septiembre | −2.270 € |
| Octubre | −765 € |
| Noviembre | −919 € |

En noviembre, −419 € van en «Aportación comun › Pablo» y −500 € en la madre «Aportación comun». **Esos 500 €
no tienen ingreso equivalente en Comun en noviembre**: hay que comprobar dónde está su otra mitad.

**Marta aporta en Comun** con «Aportación comun › Marta»:

| Mes | Aportación de Marta |
|---|---|
| Agosto | 900 € |
| Septiembre | 2.100 € |
| Octubre | 550 € − 115 € |
| Noviembre | 150 € |

Además, en julio hay un ingreso de 106 € en «Aportación comun» en la cuenta Personal.

## ¿Se puede quitar el tipo ingreso de la categoría?

**No hay una columna «tipo» en las categorías.** El único rastro es el valor «ingreso» del campo `bloque`
(ingreso, necesario, capricho).

**Dónde se usa hoy:**
1. **La regla 50/30/20 antigua** (`lib/regla503020.ts`): solo se ve si no hay reparto configurado. Tú ya
   lo tienes, así que en tu caso no se ve.
2. **La propuesta de apartado**: una categoría de ingreso no recibe propuesta, y las de «necesario» y
   «capricho» se proponen al apartado de gasto con ese nombre.
3. **La pantalla de Reparto**: solo para la nota «Ingreso: solo cuenta como gasto si su neto del mes sale
   negativo».
4. **El formulario y la lista de categorías.**

**Qué no lo usa:** la previsión, el reparto por apartados, Inicio (con reparto) ni Informes (con reparto).

**Conclusión:** se puede quitar sin romper los cálculos actuales.
- Haría falta decidir qué pasa con la regla 50/30/20 para quien no configure reparto, o quitarla también.
- La propuesta de apartado pasaría a basarse solo en «necesario» y «capricho».
- **No se ha quitado nada:** queda a tu decisión.

## Conciliación automática de previstos (implementada a petición de Pablo)

**El problema:** los puntos 1 y 3 vienen de previstos que no se marcan como cumplidos cuando llega el
movimiento real. Hoy eso solo se hace a mano en Previsión.

**La propuesta:** dar por cumplida una ocurrencia de un previsto cuando en el mismo periodo haya un
movimiento real con:
- la misma cuenta;
- la misma categoría (o una hija);
- el mismo signo.

Para las aportaciones del bróker (sin categoría), se usaría el mismo importe en la misma cuenta.

**Implementada (14-12-2026), con estas reglas:**
- **Se calcula al leer y no guarda nada**: cubre también los movimientos que se categorizan después y no
  cambia ningún dato.
- **Las conciliaciones manuales van primero**: la automática solo rellena las ocurrencias del mes que siguen
  sin conciliar.
- **El criterio** es el mismo que ya se usaba para proponer la vinculación al importar:
  - mismo tipo, misma categoría (o una hija) y misma cuenta;
  - importe parecido: ±30 %, con un mínimo de 20 €, o dentro de su horquilla si la tiene.
- **Las ejecuciones del bróker sin categoría** cumplen un previsto de una categoría de inversión de la misma
  cuenta y por el mismo importe exacto.
- **Límites**: cada movimiento cumple como mucho un previsto, y cada previsto como mucho sus ocurrencias del
  mes. Los presupuestos de categoría no se concilian, porque ya se apagan solos con el gasto real.
- **Dónde se usa**: Inicio, Informes, Planificador, Previsión y el calendario de Movimientos.
- **En Previsión** salen como «Vinculado automáticamente», sin botón de desvincular porque no hay nada
  guardado.

**Resultado con tus datos de diciembre:**
- Se concilian solos la Paga Extra (2.348,26 €), el Alquiler (1.800 €) y las ejecuciones de Vanguard del
  9 y 10 de diciembre. Las del 2 y 3 ya estaban vinculadas a mano.
- Lo pendiente de ingresos en diciembre baja de 4.150 € a 0 €.
- La base de ingresos al cierre baja de unos 10.940 € a unos 6.790 €.

**Lo que queda en la inversión prevista:** sale a unos 629 €, que son 254 € reales más 375 € pendientes.
- Los previstos semanales cuentan las ocurrencias del mes **natural** (5 miércoles en diciembre), no las del
  periodo de nómina a nómina.
- El miércoles 30-12 cae ya en el periodo siguiente.
- Es un desajuste que ya existía, aparte de la conciliación.

**Corregido después (14-12-2026):**
- **La cuenta del previsto ya no se exige**, solo se prefiere. La hipoteca de Marta del 11-12, pagada desde
  Trade Republic, y la aportación común del 30-11 seguían saliendo como pendientes porque sus previstos están
  en otra cuenta. Las ejecuciones del bróker sin categoría siguen exigiendo la misma cuenta.
- **Los previstos semanales cuentan las semanas del periodo de nómina a nómina**, no las del mes natural. La
  inversión prevista de diciembre pasa a 500 € (4 semanas × 125 €).
- Con las dos correcciones, el ahorro previsto al cierre de diciembre queda en unos 3.105 €.

## Quinta entrega (14-12-2026): glosario v2 actualizado

Pablo subió otra versión del glosario v2. Esto es lo que trae de nuevo y lo que se ha hecho con cada cosa.

### Mejora 4: la hipoteca de Marta no es deuda de Pablo

**No hay nada que cambiar.** Las deudas de Pablo en la app son la Hipoteca Pablo y la Yamaha XMAX. La
hipoteca de Marta solo existe como categoría de gasto («Pago Hipoteca Marta»), así que en la previsión ya se
trata como cualquier otro gasto, con la media y sin plan de amortización.

### Mejora 4: la media empieza en la nómina del 28-08-2026 (implementada)

- **La media de la previsión** usa solo los meses **completos** de nómina a nómina desde la nómina del
  28-08-2026. El mes en curso no entra hasta que termina.
- **Llega hasta un máximo de 12 meses**: cuando hay más, deja fuera el más antiguo.
- **Usa saldos netos** por categoría (una devolución resta).
- **Hoy son 3 meses**: del 28-08 al 25-11 (28-08 a 28-09, 29-09 a 27-10 y 28-10 a 25-11). Coincide con el
  glosario.
- **La fecha se guarda en tu configuración** (`inicio_media`). No es editable desde la app. Los datos
  anteriores no se borran ni se tocan.
- **Por confirmar**: el glosario marca «solo meses completos» como propuesta de Claude por confirmar. Se ha
  aplicado así porque es lo que pide la parte «Para Claude Code».
- **Sobre el neto por subcategoría** (el glosario dice que hoy sale a cero): ningún movimiento usa el campo
  aparte de subcategoría. En la app la subcategoría se guarda como la categoría del movimiento, así que la
  media ya la trata como su propia categoría.

### Mejora 5: el fallo de la previsión de ingresos (comprobado)

1. **¿Se da por cumplido un previsto aunque el movimiento real no llegue en la fecha exacta?** Sí, desde la
   conciliación automática. Basta con que llegue en el mismo periodo, con la misma categoría (o una hija) y
   un importe parecido. No hace falta la fecha exacta.
2. **¿Los previstos ya cumplidos siguen sumando como ingreso pendiente?** Ya no. En diciembre, lo pendiente
   de ingresos es 0 €.
3. **¿La nómina de finales de mes cuenta en el periodo siguiente?** Sí. Los periodos van de nómina a nómina.
   La nómina del 26-11 es la de diciembre, y el previsto de la nómina se da por cumplido con ella. La de
   finales de diciembre será la de enero.
4. **¿De dónde salían los 10.941,62 €?** De los 6.771,20 € reales más la Paga Extra (2.350 €) y el Alquiler
   (1.800 €) contados otra vez como pendientes, porque sus previstos no estaban vinculados. Reproducido con
   los datos: 10.921,20 €. Los ~20 € de diferencia serán algún movimiento posterior.

### Mejora 6: qué muestra cada pantalla (no implementada)

Es de la fase final y el glosario dice que no se implemente todavía. **No se ha tocado nada**, ni siquiera
quitar «Importar» del menú.

### Mejora 7: exportar los movimientos a Excel y volver a subirlos (implementada)

**Dónde está:** Movimientos → botón «Revisar en Excel» (`/movimientos/excel`).

**Exportar:**
- Todos los movimientos, o los de los filtros: cuenta, categoría (con sus subcategorías), rango de fechas y
  tipo.
- Columnas: ID, Fecha, Cuenta, Tipo, Importe, Descripción, Categoría y Subcategoría. En «Categoría» va siempre
  la madre y en «Subcategoría» la hija, si la tiene.

**Volver a subir:**
- **Solo edita movimientos que ya existen**, identificados por su ID. Una fila sin ID, o con un ID que no es
  tuyo, no crea nada. Quitar una fila no borra nada.
- **Solo se editan la categoría, la subcategoría y la descripción.** Si se cambia la fecha, la cuenta, el tipo
  o el importe, no se aplica y se avisa fila a fila.
- **Antes de aplicar** se ve un resumen con el valor anterior y el nuevo de cada movimiento que cambia, y la
  lista de filas que no se pueden aplicar con su motivo:
  - categoría que no existe;
  - subcategoría de otra madre;
  - categoría puesta a un traspaso o a un movimiento de inversión;
  - descripción vacía;
  - ID repetido.
- **Al aplicar:**
  - Se vuelve a comparar en el servidor y se aplica todo en una sola transacción.
  - Si algún movimiento ha cambiado entretanto, no se aplica nada.
  - El estado anterior de cada movimiento se guarda en `movimientos_ediciones_excel`, agrupado por subida.
    Es la copia de seguridad para poder revertir.
- **Dejar la categoría vacía la quita.** Se ve en el resumen antes de confirmar.
- **No se aprenden reglas de categorización** con los cambios del Excel, a diferencia de cuando se categoriza
  en la pantalla. Si quieres que aprenda de ellos, dímelo.

## Sexta entrega

### Mejora 6: qué información muestra cada pantalla (implementada)

Implementado lo que decidió Pablo. Las propuestas de Claude marcadas «por confirmar» no se han tocado.

**Home, «cómo va el mes»** (arriba de la tarjeta, solo si hay reparto configurado):
- **«Puedes gastar X €»**, en grande, hasta la nómina, sin reparto por días.
  - Cuenta solo los ingresos que ya han entrado; los previstos no entran.
  - Es lo que sobra en los apartados de gasto que no son «necesario», sin pasar de lo que queda tras pagar
    los gastos pendientes del mes y cumplir el ahorro y la inversión.
- **Una línea por apartado** con solo lo que sobra o falta frente a su objetivo (porcentaje × ingresos ya
  entrados), con saldos netos (mejora 5):
  - verde y con «+» cuando sobra;
  - rojo y con «−» cuando se ha pasado;
  - ámbar en ahorro, inversión y metas mientras falta por aportar.
- **Avisos de pendientes**: movimientos sin categoría y posibles traspasos por confirmar, con enlace a
  Movimientos. Si no hay nada pendiente no sale nada.

**Movimientos**: filtros por cuenta, categoría (incluye sus subcategorías), fechas y tipo. Los pendientes
de categoría siguen arriba. Cada gasto o ingreso lleva su etiqueta de tipo.

**Menú**: quitada la entrada «Importar». La pantalla se mantiene: se llega desde el botón «Importar CSV»
de Movimientos, que abre la misma pantalla con sus avisos y rechazados (mejora 2).

**Cuentas**: en las remuneradas, la estimación de intereses a 12 meses con el saldo de hoy.

**Categorías**:
- el apartado del reparto de cada categoría (en lugar del bloque 50/30/20 cuando hay reparto);
- su neto del periodo en curso;
- la marca «No se repite».

Los movimientos al abrirla ya estaban.

**Inversiones**: la rentabilidad esperada y el importe de la aportación recurrente. El valor, lo aportado y
la rentabilidad real ya estaban.

**Deudas**: el fin previsto y cuánto baja en los próximos 12 meses (solo capital), con su total. El
pendiente y la cuota ya estaban.

**Inmuebles**: la rentabilidad neta y bruta en cada tarjeta. El valor y el flujo mensual ya estaban.

**Metas de compra**: no faltaba nada (precio, fondo, aprobada y fecha estimada).

**Previsión**: nueva sección «Previsión a 30 años», arriba de la pantalla. Lo que ya había debajo (el flujo
de caja de los próximos meses y la conciliación) no se ha tocado.
- Tabla y gráfica de líquido, inversión, deuda y patrimonio al cierre de cada año.
- Los años se despliegan a meses.
- Se puede elegir con o sin deuda, y la vista personal, conjunta o total.
- Usa el cálculo de la mejora 4, con sus avisos.

**Configuración** (pestaña Reparto): además de los porcentajes, la fecha de inicio de la media (solo
lectura) y la lista de cuentas de caprichos, que se marcan en el detalle de cada cuenta.

**Sin tocar, por ser propuestas por confirmar:**
- el Reparto en el menú;
- el solape entre Previsión y Planificador (descripción para Pablo en el resumen de la entrega);
- los inmuebles dentro de Activos.

La Configuración sí está en el menú: al final del menú lateral, separada de las demás entradas.

### Mejora 6: Previsión y Planificador unificados (decisión de Pablo, 14-12-2026: "Unificarlas")

- **Queda una sola pantalla, Previsión**, con dos partes:
  1. **Patrimonio a 30 años**: líquido, inversión, deuda y patrimonio, más la columna «Ingresos − gastos».
     - La primera fila es **Hoy** (real), que antes estaba arriba en el Planificador.
     - Los años se despliegan a meses; con o sin deuda; vista personal, conjunta o total.
     - «Cómo se calcula» explica las reglas.
  2. **Flujo de caja de los próximos meses**: lo que ya había en Previsión (previstos y conciliación), sin
     cambios.
- **El Planificador desaparece del menú.** Su dirección lleva a Previsión, para que los enlaces antiguos
  sigan funcionando. El enlace de Informes apunta ahora a Previsión.
- **Su proyección usaba el cálculo antiguo** (previstos dados de alta a mano, a 5, 10 o 20 años). La de
  Previsión usa el cálculo de la mejora 4: medias del histórico, deudas, intereses e inversiones.
- **Su vista hacia atrás** (meses pasados reconstruidos) no se ha llevado a Previsión. Esa evolución ya se
  ve en Informes y en la Home.

## Séptima entrega (glosario v2 del 15-12-2026)

### Asignación de apartados revisada por Pablo (aplicada en producción)

Copia de seguridad: tabla `respaldo_categorias_apartados_20261215`, con el apartado y la marca «no se repite»
de las 56 categorías antes del cambio.

**Cambios:**
- **Transporte**: de Caprichos a **Necesario**.
- De Caprichos a **Ocio y demás**: Ocio, Tabaco, Deporte, Regalos, Suscripciones y Compras (las compras sin
  subcategoría).
- **Compras > Peluquería** (antes Necesario) y **Compras > Tintorería** (antes Caprichos) ahora heredan **Ocio y
  demás** de Compras.
- **Impuestos > IVA**: sin apartado y marcada como «no se repite». La app no permite que una subcategoría quede
  sin apartado si su madre tiene uno. Por eso se quitó el apartado de Impuestos y se puso **Necesario**
  directamente en IBI y Basuras, que quedan como estaban.

**Cómo queda:**

| Apartado | Categorías |
|---|---|
| Necesario | Vivienda (todas sus subcategorías), Aportación común, Seguros, Moto, Compras > Alimentación, Salud, Hogar, Peluquería y Tintorería, Transporte, IBI, Basuras |
| Ocio y demás | Ocio, Tabaco, Deporte, Regalos, Suscripciones (también IA, Hostinger y Microsoft), Compras > Ropa, Colonias y las compras sin subcategoría |
| Caprichos | Vacaciones (con Vuelos y Entradas) y **Efectivo** (ver abajo) |
| Inversión | Aportación inversión |
| Sin apartado | Nómina (con Paga Extra), Alquiler Casa Pablo, Viaje Trabajo, Intereses, IVA |

**Lo que no encaja en la lista de Pablo** (para que lo revise; no se ha cambiado):
- **Efectivo** sigue en **Caprichos**, como estaba: la lista no le pone apartado. Sus movimientos:

  | Fecha | Importe | Descripción | Cuenta |
  |---|---:|---|---|
  | 29-08-2024 | −5.000,00 | (sin descripción legible) | Trade Republic |
  | 22-06-2026 | −500,00 | Cajero automático | Ibercaja |
  | 25-06-2026 | +500,00 | Transferencia de Marta | Trade Republic |
  | 30-07-2026 | −500,00 | Cajero automático | Ibercaja |
  | 23-09-2026 | +500,00 | Transferencia de Marta | Trade Republic |

  - Ninguno se ha convertido en traspaso. Pablo decide cuáles son ingresos en efectivo y cuáles retiradas.
  - Las dos entradas de 500 € son **transferencias de Marta, no ingresos en efectivo**. Pablo debe decir
    qué son.
- **Compras > Colonias** no sale en la lista: hereda Ocio y demás de Compras.

**IVA:**
- Sus movimientos antiguos no se han tocado por esta entrega. Son 4: −378,00 el 25-07, dos de −378,00 el
  08-10 y −8,51 el 12-11.
- El 14-12 Pablo pidió por chat marcar esos 4 movimientos como «no se repite», y ya estaban así.
- Sigue pendiente de Pablo si el histórico de IVA se excluye también de los cálculos del pasado. Por
  defecto, no se toca.

**Paga extra como subcategoría de Nómina (nota de Claude, por confirmar):** no hace falta cambiar nada. La
previsión ya cuenta los movimientos por subcategoría, así que la paga extra se repite tal cual en su mes y
no se mezcla con la nómina.

### Datos marcados como «no se repite» a petición de Pablo (14-12-2026)

Pablo lo pidió por chat:
- **21 movimientos del viaje a Perú.** Copia de seguridad: `respaldo_repeticion_peru_20261214`.
- **Otros 9:**
  - el pago de vivienda de 1.800 € del 06-07;
  - los 4 pagos de IVA;
  - el vuelo de Iberia del 14-09 con sus dos traspasos de 570 €;
  - el Pullman Lima.

  Copia de seguridad: `respaldo_repeticion_puntuales_20261214`.
- No se han tocado el gimnasio (UPGYMS IBERIA) ni la cuota de Iberia Cards.

**Corrección de Pablo (15-12-2026):** Compras > Peluquería y Compras > Tintorería van a **Necesario**. Aplicado en producción.

## Octava entrega (glosario v2 actualizado, 15-12-2026)

### Limpieza de previstos, fase 1

Antes de borrar se hizo copia de seguridad en `respaldo_previstos_20261215` (5 previstos) y `respaldo_previsto_conciliaciones_20261215` (14 conciliaciones). Ninguna inversión estaba vinculada a ellos.

**Borrados (5):**

| Previsto | Importe | Qué lo sustituye |
|---|---|---|
| Media mensual — Gimnasio | 47,00 € | La media de la categoría |
| Media mensual — Spotify | 20,99 € | La media de la categoría |
| Cuota Hipoteca Pablo | 591,83 € | La deuda «Hipoteca Pablo» genera la cuota sola (`lib/previstosDeDeudas`) |
| Cuota Yamaha XMAX | 76,25 € | La deuda «Yamaha XMAX» genera la cuota sola |
| Viaje a Perú | 2.735,94 € | Nada: estaba desfasado, el viaje ya está pagado |

Las cuotas de deuda se calculan ahora desde la propia deuda en Home, Informes, Previsión, Diagnóstico y Calendario. Crear una deuda ya no crea un previsto «Cuota X».

**Se quedan (22), con su motivo:**
- **Fuera de la limpieza por orden de Pablo:** Alquiler, Nómina, Paga Extra, Hipoteca Marta, Comunidad Pablo, Comunidad Marta, Seguro Médico, Seguros Ibercaja, Aportación Común.
- **IBI y Basuras (7 cuotas):** son anuales y no hay 12 meses de historial, así que la media no las cubre.
- **Las 3 aportaciones a Vanguard / FTSE:** alimentan las aportaciones de inversión.
- **Claude (22 €) e iCloud (2,99 €):** son suscripciones que no estaban en la lista de Pablo. Son candidatas a quitar, pero lo decide Pablo.
- **Ocio (incluye día a día), 500 € de presupuesto:** el flujo de caja de Previsión depende de él. No se quita hasta que Pablo decida.

### Comprobaciones

- **«Compra semanal supermercado» y «Media mensual — Vivienda»** son de otro usuario, no de Pablo. No se han tocado; el glosario se equivoca con ellos.
- **Previstos sin cuenta:** Pablo no tiene ninguno.
- **Metas de compra:** no tienen columna de fecha. Un pago puntual futuro no puede ser todavía una meta con fecha.
- **Categorías de deuda** (Cuota XMAX, Pago Hipoteca Pablo): ya están fuera de la media en `lib/proyeccion`.

### Colores

Ahorro e Inversión tenían el mismo verde. Ahora:
- Ahorro es turquesa.
- Inversión es morada.
- El resto de apartados tiene otros tonos, ninguno verde ni rojo.

Se usan los mismos colores en el reparto y en «Cómo va el mes» (`lib/coloresApartados.ts`).

### Lo pendiente en «Cómo va el mes»: solo gastos fijos (decisión de Pablo, 15-12-2026)

Aplicar la media a todas las categorías restaba ≈1.683 € en la vista Todo y ≈475 € en la Personal. Pablo decidió que «Puedes gastar» solo descuente los **gastos fijos**: lo variable (hogar, compras, salud, regalos) se puede aplazar al mes siguiente.

- **Regla automática, aceptada por Pablo.** Una categoría es fija si cumple dos condiciones en la ventana de la media (al menos 2 meses completos):
  - tiene gasto todos los meses;
  - ningún mes se separa más de un 15 % de su media.
- **Lo pendiente** = su media − lo ya gastado en el periodo, sin bajar de 0.
- **Qué categorías no entran:**
  - las que tienen previsto activo o son de una deuda, que siguen por su previsto;
  - lo marcado como «no se repite».
- **Resultado con los datos actuales:**
  - Personal: Gimnasio y Spotify (≈68 €).
  - Conjunta: Internet.
- Código: `lib/pendientePorMedia.ts`.

### Ingresos al cierre con la media: descartado de momento (decisión de Pablo, 15-12-2026)

La propuesta era estimar lo que falta por entrar en las categorías de ingreso sin previsto como su media menos lo ya entrado. **Descartado de momento**, por tres motivos:
- **No aporta casi nada.** Nómina, Alquiler y Paga Extra tienen previsto. Las dietas (Viaje Trabajo) son lo único que se estimaría, y este mes ya superan su media. Los intereses ya se calculan aparte.
- **Inflaría los ingresos en la vista Personal.** Muchos gastos de ocio se pagan desde la cuenta Común y las devoluciones llegan a la Personal (por ejemplo, la transferencia de 250 € de Discoteca del 20-09). En esa vista, Ocio y Restaurantes salen en neto positivo más de la mitad de los meses, y la media daría por hecho unos 97 €/mes de ingreso que no es real.
- **Nómina y Alquiler deben seguir con su previsto.** Con la media, un cambio de sueldo o el fin del alquiler tardarían meses en notarse.

«Puedes gastar» no cambia: solo cuenta lo ya entrado. La previsión a 30 años ya usa la media de ingresos.

### Préstamo a Marta (15-12-2026)

Las dos transferencias de 500 € de Marta en Efectivo (25-06 y 23-09) son devoluciones de un préstamo, y las dos retiradas en cajero de 500 € (22-06 y 30-07) son el préstamo, según Pablo. Las cuatro se marcan como «no se repite». Copia de seguridad: `respaldo_repeticion_marta_20261215`.

Con esto no queda nada pendiente del glosario v2 actualizado.

### Limpieza de previstos, fase 1 (continuación, 15-12-2026)

A petición de Pablo se han quitado dos previstos más. Antes se hizo copia de seguridad en `respaldo_previstos_ocio_icloud_20261215` y `respaldo_conc_ocio_icloud_20261215`.

| Previsto | Importe | Qué lo sustituye |
|---|---|---|
| iCloud | 2,99 €/mes | Es gasto fijo: lo descuenta sola la regla de gastos fijos de «Cómo va el mes», y la previsión a 30 años lo coge de la media |
| Ocio (incluye día a día) | 500 €/mes, presupuesto | La media de cada categoría sin previsto (ver abajo) |

**Cambio de código previo:** el flujo de caja de Previsión usaba solo previstos, y el presupuesto de Ocio era lo único que estimaba ahí el gasto variable.
- Ahora las categorías sin previsto se estiman con su media de gasto, la misma que la previsión a 30 años. En el mes en curso solo cuenta lo que falta hasta la media.
- Con los datos actuales salen unos 610 €/mes en total. Unos 268 € son de Ocio (discoteca y restaurantes).
- Código: `mediasDeGasto` y `categoriasConPrevisto` en `lib/pendientePorMedia.ts`.

**Se queda el previsto de Claude (22 €).** La categoría IA tuvo dos cobros de 149,99 € antes de pasar a 22 €. Mientras esos meses sigan en la ventana de la media, la regla no la ve como gasto fijo, y sin previsto «Puedes gastar» dejaría de descontarla.

**Compras entera «no se repite»:** Pablo lo marcó desde la app y lo confirma. Se le avisó de que también saca de la previsión Alimentación, Salud, Peluquería y Tintorería.

Quedan 20 previstos de Pablo.
