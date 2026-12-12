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

- **Bancos**: si el logo de un banco propio es obligatorio, y si se puede cambiar al editar. Hoy es
  opcional y no se cambia al editar.
- **Selector del movimiento nuevo**: si las cuentas cerradas deben salir o no. Hoy salen, marcadas y
  con error si se eligen.
- **Tipos de interés**: tipos variables con fecha, y tramos de saldo.
- **Propuestas de este informe**: el apunte al llegar el movimiento real y el tratamiento de los
  movimientos grandes.

## Notas técnicas

- Los errores de reglas de la base de datos (código P0001) se muestran al usuario tal cual; el resto se
  sustituye por un mensaje genérico (`lib/errores.ts`).
- Pruebas: 471 en verde, `tsc` sin errores y `npm run build` correcto.
