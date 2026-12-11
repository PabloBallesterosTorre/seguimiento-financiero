---
title: Glosario de conceptos financieros — v2 (mejoras nuevas)
description: Mejoras nuevas dictadas por Pablo sobre la v1 del glosario. Solo recoge lo añadido o cambiado respecto a v1. Documento vivo.
---

# Glosario de conceptos financieros — v2

## Cómo usar este documento

Este documento **añade** a `glosario-conceptos.md` (v1). Todo lo de la v1 sigue valiendo, incluidas las instrucciones de implementación, el orden de trabajo y las reglas para aplicar cambios al histórico real, salvo que aquí se diga expresamente lo contrario.

Cada mejora está dictada por Pablo y es la fuente de verdad. Lo que Pablo no ha dicho está marcado como "Pendiente de Pablo" y **no se implementa** hasta que lo cierre. Cuando la v2 esté completa se podrá fusionar con la v1 en un solo documento.

## Mejoras

### 1. Apartado de Bancos

**Petición de Pablo**: falta el apartado de Bancos. Hoy solo existe el de Cuentas. Quiere un apartado de bancos en el que **aparezcan como tarjetas los bancos que se pueden seleccionar para crear una cuenta.**

**Reglas aclaradas por Pablo**:
- Es una **pantalla nueva en el menú**, no una sección dentro de Cuentas.
- Los bancos **se pueden crear y editar**.
- Los bancos **no se pueden eliminar**.
- **Cada tarjeta muestra el logo y el nombre del banco.**
- **Los bancos por defecto vienen con su logo ya puesto.**
- **En un banco que crea el usuario, el logo lo sube el propio usuario** (Pablo: "puedo subirlo yo").
- **Un banco que ya no se usa no se puede ocultar** (decisión de Pablo): como no se puede borrar, sigue apareciendo.
- **El nombre de un banco por defecto no se puede editar** (decisión de Pablo). Sí se pueden editar los bancos que crea el usuario.

**Para Claude Code**:
- Comprobar cómo se crea hoy una cuenta y cómo se elige su banco, y si existe alguna pantalla o lista de bancos.
- El apartado muestra los bancos como **tarjetas con el logo y el nombre**, y desde ellas se **selecciona el banco** para crear una cuenta. Esto enlaza con el punto 6 de la v1 (bancos por defecto: los 30 principales de España por número de clientes, más los que Pablo ya usa, como Revolut y Trade Republic). **Los bancos por defecto tienen que traer su logo.** Comprobar si hoy lo tienen y, si no, proponer cómo conseguirlos (por ejemplo ficheros de imagen incluidos en el proyecto). No inventar logos ni descargar imágenes de origen dudoso sin avisar a Pablo: si no hay un origen claro para el logo de algún banco, listarlo para Pablo.
- **Al crear un banco, el usuario sube su logo.** Comprobar dónde se guardan las imágenes (por ejemplo el almacenamiento de Supabase), limitar el tipo y el tamaño del archivo, y que cada usuario solo pueda subir y ver lo suyo. Qué se muestra si un banco creado por el usuario no tiene logo (si la subida es opcional) no lo ha dicho Pablo: por defecto, una tarjeta con el nombre y una inicial o un icono neutro, y listarlo como decisión por confirmar.
- Crear y editar bancos desde ahí. **Los bancos por defecto no se pueden editar** (ni su nombre ni su logo): bloquearlo en la interfaz y en la base de datos. Los bancos creados por el usuario sí se editan. Comprobar si hoy se puede borrar un banco y, si se puede, quitar esa posibilidad en la interfaz y en la base de datos (que no se pueda borrar ni por error). Esto responde también a lo que quedaba abierto en el punto 6 de la v1 sobre qué pasa si el usuario borra un banco por defecto: no se puede borrar.
- **No hay opción de ocultar o desactivar bancos.** Todos los bancos aparecen siempre.
- Es una pantalla y un flujo nuevos, no un informe: pertenece a la base de la app y no queda para la fase final.
- Añadir la entrada en el menú.

**Pendiente de Pablo (no implementar hasta que lo cierre)**:
- Si el logo de un banco creado por el usuario es obligatorio o opcional, y si se puede cambiar al editar el banco.

### 2. Estado de la cuenta: abierta o cerrada, y las cuentas no se eliminan

**Regla de Pablo**: **las cuentas no se pueden eliminar.** Tienen que tener un **estado**, y **son dos**:
- **Abierta**
- **Cerrada**

Pablo había dicho primero tres estados (activa, inactiva y cerrada) y los cambió a dos tras comentarlo. **No existe el estado "inactiva".** Pero las cuentas **no se eliminan** nunca.

**Regla aclarada por Pablo — cerrar una cuenta**: si a una cuenta se le da el estado de **cerrada**, **se tiene que comprobar si su saldo está a cero**. **Si no está a cero, no se deja cerrarla.**

**Regla aclarada por Pablo — quién cierra**: **la cuenta la cierra el propio Pablo**, a mano. La app no la cierra sola ni propone cerrarla.

**Regla aclarada por Pablo — cuenta de pago de una deuda**: si la cuenta es la cuenta de pago de una deuda (punto 8 de la v1), **solo se puede cerrar si el saldo está a cero, o si se traspasa la deuda a otra cuenta.** Es decir, antes de cerrar hay que dejar la deuda vinculada a otra cuenta de pago.

**Regla aclarada por Pablo — movimientos en una cuenta cerrada**: **no se puede asociar un movimiento a una cuenta cerrada, y si se intenta tiene que dar error.**

**Regla aclarada por Pablo — traspasos**: **no se pueden hacer traspasos con una cuenta cerrada** (ni como origen ni como destino). Es la misma regla de arriba aplicada a los traspasos (punto 3 de la v1): si una de las dos cuentas está cerrada, el traspaso da error, y una cuenta cerrada no entra en la recomendación de traspasos por IBAN.

**Regla aclarada por Pablo — reabrir**: **una cuenta cerrada se puede reabrir** (pasa de nuevo a abierta).

**Regla aclarada por Pablo — selectores**: **las cuentas cerradas siguen apareciendo en los selectores de cuenta**, también al elegir cuenta en un movimiento nuevo. Esto choca con la regla de arriba: si se elige una cuenta cerrada en un movimiento nuevo, el movimiento se rechaza con error. Pablo lo ha dicho así. Ver pendiente.

**Para Claude Code**:
- Comprobar si hoy se puede borrar una cuenta y, si se puede, quitar esa posibilidad en la interfaz y en la base de datos (que no se pueda borrar ni por error). Las cuentas con movimientos no deben perderse nunca.
- Añadir el campo de estado a la cuenta, con los dos valores. Las cuentas que ya existen en los datos reales pasan a **abierta**, salvo que Pablo indique otra cosa, y se anota en el informe del histórico (reglas de la v1: copia de seguridad, simulacro y estado anterior guardado). Si hoy existe algún estado distinto en el código, adaptarlo a estos dos.
- Es un dato distinto del tipo (corriente o ahorro) y de la propiedad (Personal / Conjunta) del punto 7 de la v1.
- **Quién cierra**: el estado solo se cambia a mano desde la ficha de la cuenta. No hay cierre automático ni sugerencias de cierre.
- **Validación al cerrar**: al pasar una cuenta a cerrada, comprobar su saldo. Si es distinto de cero, **bloquear el cambio** y avisar al usuario de por qué (por ejemplo mostrando el saldo que tiene). Hacer la comprobación también en la base de datos, no solo en la pantalla, para que no se pueda saltar. Tener en cuenta que el saldo sale de los movimientos de la cuenta y que un saldo con decimales debe compararse sin errores de redondeo.
- **Validación con deuda**: si la cuenta es la cuenta de pago de alguna deuda, bloquear el cierre mientras la deuda siga vinculada a ella, y avisar al usuario de que debe cambiar la cuenta de pago de esa deuda a otra cuenta antes. Proponer cómo se hace ese cambio en la ficha de la deuda sin romper la cadena Deuda → Cuenta → Banco del punto 8 de la v1 (la deuda pasa al banco de la nueva cuenta).
- **Movimientos en cuenta cerrada**: rechazar con error cualquier movimiento que se intente asociar a una cuenta cerrada, tanto por alta manual como por importación como por emparejamiento de traspasos. Hacerlo también en la base de datos. Con las importaciones, el error debe ser claro y no perder el resto del archivo: los movimientos válidos de otras cuentas se importan y los rechazados se listan.
- **Traspasos**: rechazar con error cualquier traspaso en el que alguna de las dos cuentas esté cerrada, y excluir las cuentas cerradas de la recomendación por IBAN y del emparejamiento automático por movimiento opuesto idéntico (punto 3 de la v1). Los traspasos antiguos ya emparejados no se tocan.
- **Selectores**: las cuentas cerradas **se siguen mostrando** en los selectores de cuenta, también al crear un movimiento. Para que no haya confusión, marcarlas como cerradas dentro del selector (por ejemplo con la etiqueta "cerrada") y dar el error de arriba si se elige una. Si Pablo cambia de idea sobre el selector del movimiento nuevo, el cambio es pequeño (ver pendiente).
- **Reabrir una cuenta cerrada**: permitir pasarla de cerrada a abierta desde su ficha. Al reabrirla vuelve a admitir movimientos y traspasos y, si es remunerada, vuelve a tener su estimación de intereses (mejora 3). No hay condición para reabrir.
- Con estas reglas, una cuenta cerrada siempre tiene saldo cero y no admite movimientos nuevos, así que no cambia el dinero disponible ni el patrimonio (puntos 10 y 11 de la v1).
- Para los datos reales: ninguna cuenta existente se cierra sola. Si Pablo quiere marcar alguna como cerrada, las validaciones se aplican igual.

**Pendiente de Pablo (no implementar hasta que lo cierre)**:
- Confirmar lo del selector: Pablo ha dicho que las cuentas cerradas aparecen también al elegir cuenta en un movimiento nuevo, pero ese movimiento da error. Si lo que quiere es verlas en filtros, listas e informes pero no poder elegirlas al crear un movimiento, el selector del movimiento nuevo no las mostraría.
- Qué ocurre con un movimiento antiguo que llegue tarde a una cuenta ya cerrada (por ejemplo con fecha anterior al cierre en un archivo del banco). Pablo ha dicho que no se pueden asociar movimientos a una cuenta cerrada. Code no debe decidir otra cosa: solo señalar si esto pasa con los datos reales.

### 3. Estimación de intereses en las cuentas remuneradas

**Regla de Pablo**: en las cuentas, **si la cuenta es remunerada, tiene que hacer una estimación de los intereses.**

Esto completa el punto 7 de la v1, que ya decía que una cuenta remunerada debe pedir los datos necesarios para poder hacer más tarde la previsión de intereses. Ahora Pablo pide que **esa estimación se haga de verdad**: no basta con guardar los datos.

**Reglas aclaradas por Pablo**:
- **La estimación se hace mes a mes**: este mes tienes tanto de interés, el siguiente tendrás tanto, el siguiente tanto, y así sucesivamente.
- **Dónde se ve, de momento: en la ficha de la cuenta**, y **se ven 12 meses**.
- **Los intereses de las cuentas remuneradas son una partida con calendario propio**, no una media: en la previsión (mejora 4) entran por esta estimación mes a mes.
- **Cada mes se calcula sobre un saldo que va creciendo**, como el interés compuesto (decisión de Pablo): los intereses de un mes se suman al saldo del que se calculan los siguientes.
- **El saldo también tiene en cuenta lo previsto** (decisión de Pablo): además de los intereses, el saldo de cada mes incluye los movimientos previstos de esa cuenta.
- **Los tipos de interés pueden ser variables** (Pablo: "variables"): la cuenta admite que el tipo cambie con el tiempo.

**Para Claude Code**:
- Comprobar qué hace hoy la app con una cuenta remunerada. La previsión automática de intereses está especificada en la tanda 3 (punto 3) y los datos que se guardan son `es_remunerada`, `tipo_interes` y `periodicidad_pago_interes` (tanda 1, punto 3). La duda 2 de la tanda 6 ya señalaba que `periodicidad_pago_interes` se captura pero no se usa en el cálculo. Comprobar si la estimación existe, si funciona y si se calcula con todos los datos.
- Si no existe o está incompleta, implementarla en la base: que toda cuenta remunerada **abierta** tenga su estimación de intereses **mes a mes**, calculada a partir de sus datos y de su saldo. Las cuentas cerradas (mejora 2) no necesitan estimación.
- **Interés compuesto**: el saldo del que se calcula cada mes incluye los intereses de los meses anteriores. Usar `periodicidad_pago_interes` para saber cuándo se abonan los intereses a la cuenta (el interés solo empieza a producir interés cuando se abona), y avisar a Pablo si el modelo que resulta no es el que él espera. Comprobar si la fórmula usa el tipo anual (TIN) o el equivalente (TAE) y no mezclarlos.
- **Saldo con lo previsto**: el saldo de partida de cada mes es el saldo de la cuenta tras sumar los movimientos que la previsión (mejora 4) ya espera en esa cuenta ese mes y los anteriores, más los intereses. Es un cálculo en cadena: los intereses dependen del saldo previsto y el saldo previsto incluye los intereses de los meses anteriores. Calcularlo mes a mes en orden, de modo que cada mes use solo lo ya calculado de los anteriores y no se cree un bucle. Las cuotas de deuda que se pagan desde esa cuenta (plan de amortización) y los apuntes futuros de la cuenta también cuentan como movimientos previstos. En la ficha de la cuenta se muestran los 12 primeros meses de esa misma cadena.
- **Tipos variables**: la cuenta tiene que poder tener un tipo de interés que cambie a lo largo del tiempo. Cómo lo indica el usuario (por ejemplo una lista de tipos con su fecha de inicio) y qué tipo se usa para el futuro lejano no lo ha dicho Pablo (ver pendiente). Hasta que lo cierre, usar el tipo vigente de la ficha y no inventar cambios futuros.
- Mostrar la estimación mes a mes **en la ficha de la cuenta**, como lista de **12 meses** con el interés estimado de cada uno. Es lo único que se muestra por ahora: no tocar Informes, Home ni El Planificador (v1: quedan para la fase final). Los 12 meses son lo que se ve en la ficha: el cálculo interno para la previsión sigue llegando a 30 años.
- La estimación sale solo de datos que Pablo ha rellenado. Si a una cuenta remunerada le falta algún dato para calcularla, no se inventa: se avisa de qué falta (punto 7 de la v1: el formulario debe exigir esos datos en las cuentas remuneradas).
- Para los datos reales: calcular la estimación de las cuentas remuneradas que ya existen. Las que no tengan datos suficientes se dejan en la lista de pendientes de Pablo, según las reglas de la v1.
- Los intereses que luego cobre de verdad son ingresos como cualquier otro (punto 1 de la v1) y se categorizan. La estimación no es un ingreso ni toca el saldo hasta que el dinero llega a la cuenta.
- La previsión (mejora 4) usa esta estimación como la partida de intereses de cada cuenta remunerada, sin pasarla por la media del histórico. Como la previsión llega a 30 años, el cálculo debe poder extenderse tanto como la previsión necesite (ver mejora 4).

**Pendiente de Pablo (no implementar hasta que lo cierre)**:
- Cómo se indican los tipos variables: si el usuario apunta cada cambio de tipo con su fecha, y qué tipo se usa para los meses futuros (el último conocido, por ejemplo).
- Si una cuenta puede tener tramos de saldo con tipos distintos (por ejemplo un tipo hasta cierto saldo y otro por encima). Pablo ha dicho "variables" pero no ha dicho nada de tramos.

### 4. La previsión: para qué sirve y cómo se calcula

**Para qué existe la previsión (palabras de Pablo)**: Pablo quiere saber **cuánto tiene y cuánto va a tener**. Es decir, una **previsión futura de sus ingresos y gastos**, para poder decir **cuánto dinero líquido va a tener en una fecha futura concreta** (su ejemplo: marzo de 2028), **y cuánto invertido, cuánto de deuda, cuánto de todo.**

Esta es la finalidad que manda sobre cualquier otro detalle de la previsión: todo lo demás se diseña para poder responder a esa pregunta.

**"Todo" = patrimonio** (confirmado por Pablo): "cuánto de todo" es el **patrimonio de la v1**: líquido, inversión y activos menos deuda (punto 11 de la v1).

**Regla aclarada por Pablo — alcance**: **la previsión llega a 30 años.**

**Regla aclarada por Pablo — cómo se muestra**: la previsión **tiene que ser una tabla y/o una gráfica.** Además, **se puede agrupar por mes, pero si el usuario la contrae se ve solo por años.** Es decir, la vista normal es por años y se puede desplegar cada año para ver sus meses. Así se llega a cualquier mes concreto, como su ejemplo de marzo de 2028, desplegando 2028. La pantalla queda para la fase final.

**Regla aclarada por Pablo — gráfica dinámica**: **la gráfica es dinámica, y el usuario puede elegir qué campos mostrar.** Los campos son **líquido, inversión, activos y deuda, y además el patrimonio total** (confirmado por Pablo), mostrando solo los que quiera.

**Regla aclarada por Pablo — con o sin deuda**: la previsión **se puede ver con o sin deuda**, igual que el patrimonio (punto 11 de la v1).

**Regla aclarada por Pablo — vistas personal, conjunta y total** (puntos 7 y 13 de la v1): hay **tres vistas**:
- **Vista personal**: suma **solo lo personal**.
- **Vista conjunta**: suma **solo lo conjunto**.
- **Vista total**: es **la suma de las dos**. Pablo lo pidió así: tiene que haber una parte del total que sea total.

Lo que se asigna a cada vista:
- **Las cuentas**: la ficha de la cuenta tiene un **selector Personal / Conjunta** (ya recogido en el punto 7 de la v1). De ahí sale su vista.
- **Deuda, inversiones y activos**: **pertenecen a una cuenta, pero además tienen su propio selector Personal / Conjunta.** Es decir, no basta con heredar el valor de la cuenta: cada uno de los tres lleva su selector propio.
- **Los dos selectores tienen que coincidir** (decisión de Pablo): si el selector de una deuda, inversión o activo no coincide con el de su cuenta, **eso no puede pasar y tiene que dar error.** Por ejemplo, una inversión marcada como personal en una cuenta conjunta no se permite.
- **Los apuntes futuros** llevan **una cuenta asociada, como cualquier otro movimiento** (decisión de Pablo), y por tanto entran en la vista de esa cuenta.
- **El importe fijado en una categoría** (el bonus) **va asociado a la cuenta de la nómina** (decisión de Pablo), y entra en la vista de esa cuenta.
- Esto vale para el patrimonio y para la previsión (con y sin deuda).

**Regla aclarada por Pablo — cómo se calcula**: **con el histórico hay que hacer una media.** Su ejemplo: ahora, en diciembre, ya se tiene **el cierre del año 2026 e incluso más datos**, y **con eso hay que hacer un cálculo para la previsión del futuro.** Es decir, la previsión de ingresos y gastos se construye **a partir de lo que ha pasado en el histórico real.**

**Regla aclarada por Pablo — periodo de la media**: **la media se hace con los últimos 12 meses.**

**Regla aclarada por Pablo — importes que cambian**: **la media de los últimos 12 meses basta.** Si una partida cambia (por ejemplo una subida de nómina), no hace falta ningún mecanismo aparte: lo recoge la media.

**Regla aclarada por Pablo — inflación y subidas anuales**: **no se tienen en cuenta.** Los importes **se mantienen según el cálculo de la media**, sin ninguna subida anual a lo largo de los 30 años.

**Regla aclarada por Pablo — media o valor literal**: **en casi todos los casos se puede hacer la media, tanto en gastos como en ingresos.** La excepción son las partidas que ocurren pocas veces al año y siempre en meses fijos, como la **paga extra, el bonus de la empresa, el pago del seguro o el IBI**: son cantidades fijas y **no hay que hacer la media**, porque se pagan o se cobran en un mes concreto.

La regla que propone Pablo para distinguirlas, **aceptada por él con el ajuste del umbral** (ver abajo):
- **Si una categoría tiene pocos movimientos en el mismo año, se aplica literal**: en el mes en que ocurrió y con el importe que tuvo.
- **Si tiene más, se hace la media** (de los últimos 12 meses).
- **El umbral**: Pablo dijo primero "no más de 3 movimientos en el mismo año". Claude le señaló que lo que se paga cuatro veces al año (impuestos o seguros trimestrales) quedaría en la media y se repartiría por meses, y propuso **hasta 4 movimientos al año**. **Pablo contestó que el ajuste le parece bien.** Queda **hasta 4 movimientos al año se aplican literales**.
- **El recuento se hace sobre el año natural** (confirmado por Pablo): se cuentan los movimientos de la categoría dentro del año natural, no dentro de los últimos 12 meses.
- **Categorías nuevas** (confirmado por Pablo): una categoría con menos de 12 meses de datos **no se tiene en cuenta en la media hasta que tenga más de 4 movimientos.** Mientras tenga 4 o menos movimientos va literal (en su mes y con su importe), y solo entra en la media cuando pasa de 4.
- **Comprobar que los movimientos caen en los mismos meses cada año: descartado** (Pablo está de acuerdo). No se implementa. La marca "no se repite" cubre los casos puntuales.
- **El criterio se aplica por categoría**: Pablo va a **separar en categorías o conceptos distintos** lo que tiene un calendario propio, por ejemplo **una categoría para la nómina y otra para la paga extra**. Así la cuenta de movimientos por categoría distingue cada partida. Esto es lo que evita que la paga extra se mezcle con la nómina y se promedie.
- Esto cubre los ingresos casi fijos que Pablo había mencionado (nómina, alquiler, pagas extras y el bonus de la empresa, que Pablo llamó "variables") y los gastos anuales como el seguro o el IBI, sin que haga falta marcarlos a mano.
- Lo realmente variable son sobre todo los gastos, que se prevén con la media de los últimos 12 meses.

**Regla aclarada por Pablo — el bonus**: **el bonus de la empresa lo pone Pablo fijo en la categoría.** No se estima desde el histórico: el usuario fija el importe en la propia categoría. **Se cobra en abril**, y va asociado a la **cuenta de la nómina**.

**Regla aclarada por Pablo — cuotas de deuda e intereses de cuentas remuneradas**: **son calendarios, no medias.** Las **cuotas de las deudas** siguen el **plan de amortización** de cada deuda (punto 8 de la v1) y los **intereses de las cuentas remuneradas** siguen su **estimación mes a mes** (mejora 3). Entran en la previsión en el mes que les corresponde y por su importe.

**Regla aclarada por Pablo — inversiones**: **en la ficha de la inversión hay un campo "rentabilidad esperada", y si la aportación es recurrente. Con esos datos la previsión calcula el valor futuro de la inversión.** Pablo lo propuso y preguntó la opinión de Claude (ver "Para Claude Code").

**Regla aclarada por Pablo — activos**: **la ficha del activo tiene que tener dos campos: "valor de adquisición" y "valor actual".** El valor actual lo pone el usuario a mano. El valor de adquisición es lo que costó el activo. **En esta versión, la previsión solo usa el valor actual** (confirmado por Pablo): el valor del activo se mantiene en el valor actual de su ficha durante los 30 años, sin revalorización. El valor de adquisición se guarda en la ficha pero la previsión no lo usa por ahora. "En esta versión" significa que más adelante podría cambiar, pero eso no está definido.

**Regla aclarada por Pablo — apuntes futuros**: **el usuario puede apuntar ingresos o gastos futuros concretos** que entren en la previsión, por ejemplo una compra prevista. **Cada apunte lleva una cuenta asociada, como cualquier otro movimiento.** Se apuntan **desde la pantalla de la previsión**, con un botón de añadir (decisión de Pablo).

**Regla aclarada por Pablo — partidas que no se repiten**: el usuario **puede marcar una partida como "no se repite" para excluirla de la previsión.** Pablo lo aceptó a propósito de los gastos puntuales (una reparación, un regalo) que, con la regla de arriba, se volverían a colocar literales el año siguiente sin que se vayan a repetir. Con solo un año de histórico (2026) la app no puede saber si una partida se repite cada año, así que **el usuario decide.**
- **Se puede marcar en dos niveles**: **el movimiento concreto**, para casos puntuales, y **la categoría entera**, para algo que nunca se repite. Pablo lo aprobó así.
- **Si no coinciden, manda el movimiento sobre la categoría** (confirmado por Pablo): la categoría marca lo habitual y el movimiento es la excepción.
  - Categoría "no se repite" y movimiento sin marca: no se repite (hereda de la categoría).
  - Categoría "no se repite" y movimiento marcado "sí se repite": ese movimiento sí entra en la previsión.
  - Categoría normal y movimiento marcado "no se repite": ese movimiento queda fuera y el resto de la categoría entra con normalidad.
- Para que esto funcione, **la marca de cada movimiento tiene tres valores**: "como su categoría" (el valor normal), "no se repite" y "sí se repite".
- **Desde dónde se marca** (decisión de Pablo): **la categoría, en la ficha de la categoría**; **el movimiento, en su ficha o fila**, con un interruptor de tres posiciones (como su categoría, no se repite, sí se repite). Además, **la pantalla de la previsión lleva una lista de lo marcado y de lo apuntado** para poder quitarlo.

**Para Claude Code**:
- Comprobar cómo funciona hoy la previsión (los módulos de previsión y de El Planificador descritos en las tandas y el análisis funcional) y si hoy puede responder a esa pregunta: **calcular la evolución hasta 30 años y obtener, para cada fecha, el dinero líquido, la inversión, la deuda y el resto de conceptos del patrimonio.** Documentar qué parte ya lo hace y qué falta. Comprobar también si hoy la previsión parte de medias del histórico o de otra cosa, si ya existe algún concepto de ingreso o gasto recurrente o previsto con su mes e importe (tandas anteriores), y señalar la diferencia con lo que pide Pablo.
- Implementar la regla de arriba en el cálculo: por cada categoría, contar sus movimientos de ingreso o gasto **del año natural** y, **si son 4 o menos, colocarlos literales (mismo mes, mismo importe) y, si son más, calcular la media de los últimos 12 meses.** Contar solo ingresos y gastos según la v1 (los traspasos y las aportaciones a inversión no cuentan). Una categoría nueva con 4 o menos movimientos va literal; entra en la media al superar los 4.
- **Importes que cambian**: la media de los últimos 12 meses es lo único que se usa. **No ponderar los meses recientes ni añadir ningún mecanismo de actualización.** Tampoco aplicar inflación ni subidas anuales.
- **Bonus y partidas con importe fijado por el usuario**: permitir fijar un importe en la categoría (el caso del bonus) y que la previsión use ese importe en lugar del histórico, en el mes que se indique (el bonus de Pablo: abril). El importe fijado **lleva una cuenta asociada** (el bonus de Pablo: la cuenta de la nómina), de la que sale su vista personal o conjunta. Proponer cómo se fijan el mes y la cuenta en la categoría, para que sirva a otras partidas con importe fijo.
- **Cuotas de deuda e intereses**: no pasan por esta regla ni por la media. Se toman de su calendario (el plan de amortización de cada deuda y la estimación mes a mes de cada cuenta remunerada) y **se excluyen del recuento y de la media de las categorías**, para no contarlas dos veces. Si la categoría de una deuda mezcla otros gastos, listarlo para Pablo.
- **Inversiones**: calcular el valor futuro de cada inversión con su **rentabilidad esperada** y sus **aportaciones recurrentes**, tomando los datos de la ficha de la inversión. Comprobar cómo se llaman hoy esos campos y qué hace hoy el módulo de Inversiones de la tanda 8 (aportaciones recurrentes, histórico de valoraciones y rentabilidad asumida). Las aportaciones recurrentes futuras salen del dinero disponible pero no son un gasto (puntos 9 y 10 de la v1). Si una inversión no tiene rentabilidad esperada, no se inventa: se avisa o se mantiene su valor actual y Pablo lo decide.
- **Activos**: comprobar qué campos tiene hoy la ficha del activo (punto 12 de la v1) y dejar **dos campos: valor de adquisición y valor actual**, este último editable a mano. Si hoy solo existe uno, añadir el otro y listar para Pablo los activos reales a los que les falte alguno, sin inventar importes. En esta versión la previsión usa solo el valor actual y lo mantiene fijo. Una deuda ligada al activo baja según su plan de amortización.
- **Apuntes futuros**: permitir al usuario apuntar ingresos y gastos futuros concretos (fecha, importe, categoría y **cuenta**, obligatoria como en cualquier movimiento) que entran en la previsión, desde un botón de añadir en la pantalla de la previsión. Comprobar si ya existe algo parecido en las tandas anteriores (previsiones de ingresos y gastos) y reutilizarlo. Proponer qué pasa con el apunte cuando llega el movimiento real, para no contarlo dos veces. Al llevar cuenta, le valen las mismas reglas que a cualquier movimiento, incluida la de la mejora 2: una cuenta cerrada no admite apuntes.
- **Marca "no se repite"**: permitir al usuario marcar una partida como "no se repite" y que quede excluida de la previsión, **en los dos niveles: el movimiento concreto y la categoría entera**, con la regla de que el movimiento manda sobre la categoría y la marca del movimiento con tres valores (como su categoría, no se repite, sí se repite). La categoría se marca en su ficha, el movimiento en su ficha o fila, y la pantalla de la previsión lista lo marcado y apuntado para poder quitarlo. Solo afecta a lo que se proyecta hacia el futuro: no borra ni cambia el movimiento real ni sus informes pasados. La marca debe poder quitarse (volviendo a "como su categoría"). El interruptor de la ficha y de la fila del movimiento es parte de la base; la pantalla de la previsión y su lista quedan para la fase final.
- **Horizonte de 30 años**: la previsión debe poder calcularse hasta 30 años vista. Comprobar que las cuotas de las deudas (plan de amortización), los intereses de las cuentas remuneradas y el valor de las inversiones se pueden calcular para todo ese plazo sin errores ni rendimiento excesivo. Si una deuda termina antes, sus cuotas dejan de aparecer.
- **Con y sin deuda, y vistas personal, conjunta y total**: dejar el cálculo preparado para obtener la previsión con y sin deuda y para las tres vistas (solo lo personal, solo lo conjunto y el total, que es la suma de las dos). Comprobar que la ficha de la cuenta tiene el selector Personal / Conjunta (punto 7 de la v1) y **añadir el mismo selector propio a la deuda, a la inversión y al activo**, además de su cuenta.
- **Los selectores deben coincidir**: si el selector de una deuda, inversión o activo no coincide con el de su cuenta, **dar error**, tanto en la interfaz como en la base de datos. Pensar también en el sentido contrario: al cambiar el selector de una cuenta que ya tiene deuda, inversión o activos, bloquear el cambio mientras no coincidan (y avisar de por qué), en vez de dejar datos incoherentes.
- **Para los datos reales**: las deudas, inversiones y activos que ya existen **no se clasifican solos**. Code debe listarlos para que Pablo les ponga su valor. Si alguno ya tiene hoy un valor distinto del de su cuenta, **no corregirlo**: listarlo para Pablo, según las reglas de la v1 sobre el histórico real.
- **Presentación**: el resultado se muestra como tabla y/o gráfica **dinámica**, agrupable por mes y contraíble a años, donde el usuario elige qué campos ver (ver arriba). Esas pantallas son de información y quedan para la fase final. En la base solo hay que dejar el cálculo mensual de cada concepto por separado (dinero disponible, inversión, activos, deuda y el patrimonio, que sale de ellos), de forma que luego se pueda agrupar por años, ver cualquier mes y mostrar solo los campos elegidos.
- **El histórico real y las categorías**: la regla depende de que lo que tiene calendario propio esté en su propia categoría. Comprobar en los datos reales si hay categorías que mezclan partidas distintas (por ejemplo nómina y paga extra en la misma categoría) y **listarlas para Pablo**. Según las reglas de la v1, **no recategorizar movimientos por su cuenta**: Pablo decide.
- Comprobar también si hay categorías con una sola ocurrencia en el año que no deberían repetirse (una reparación, un regalo, una compra grande). Code debe **listarlas** para que Pablo las marque como "no se repite" si quiere. No marcar ninguna por su cuenta. Tratar los movimientos de activos y el alta de deuda como se dice más abajo.
- Los conceptos de la respuesta son los mismos que define la v1: **dinero disponible o liquidez** (punto 10), **inversión** (punto 9), **deuda** (punto 8) y **activos** (punto 12), que juntos dan el **patrimonio** (punto 11), que es lo que Pablo llama "todo".
- La media se calcula sobre los movimientos ya clasificados según la v1: los traspasos no cuentan como ingreso ni gasto, las aportaciones y rescates de inversión no cuentan como gasto ni ingreso, y la plusvalía, la pérdida y los intereses cobrados sí.
- Aviso de un posible efecto, sin decidir por Pablo: la compra o la venta de un activo (punto 12 de la v1) y el ingreso al dar de alta una deuda (punto 8 de la v1) son movimientos grandes y puntuales que, tanto metidos en una media como colocados literales el año siguiente, distorsionarían la previsión. Code debe detectar si hay casos así en los datos reales y **proponer cómo tratarlos** (por ejemplo con la marca "no se repite"), y Pablo lo decide. No excluirlos ni incluirlos por su cuenta.
- Los resultados de la previsión deben usar las mismas definiciones y los mismos nombres que el glosario.
- Para los datos de partida, la previsión usa los datos reales ya corregidos con las reglas de la v1.

**Pendiente de Pablo (no implementar hasta que lo cierre)**:
- Nada por ahora en esta mejora. Todo lo que se había dejado abierto está decidido.

## Puntos aún sin definir

Siguen abiertos los de la v1 sobre deudas y activos conjuntos, en parte cerrados por las tres vistas y los selectores propios de la mejora 4 (ver arriba), más lo marcado como "Pendiente de Pablo" en las mejoras 1, 2 y 3.
