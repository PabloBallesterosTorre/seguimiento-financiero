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
- **En un banco que crea el usuario, el logo lo sube el propio usuario** (Pablo: "puedo subirlo yo"), y **el logo es obligatorio** (decisión de Pablo): no se puede crear un banco sin logo.
- **El logo de un banco creado por el usuario se puede cambiar al editarlo** (decisión de Pablo), siempre por otro logo, porque no puede quedar vacío.
- **Un banco que ya no se usa no se puede ocultar** (decisión de Pablo): como no se puede borrar, sigue apareciendo.
- **El nombre de un banco por defecto no se puede editar** (decisión de Pablo). Sí se pueden editar los bancos que crea el usuario.

**Para Claude Code**:
- Comprobar cómo se crea hoy una cuenta y cómo se elige su banco, y si existe alguna pantalla o lista de bancos.
- El apartado muestra los bancos como **tarjetas con el logo y el nombre**, y desde ellas se **selecciona el banco** para crear una cuenta. Esto enlaza con el punto 6 de la v1 (bancos por defecto: los 30 principales de España por número de clientes, más los que Pablo ya usa, como Revolut y Trade Republic). **Los bancos por defecto tienen que traer su logo.** Comprobar si hoy lo tienen y, si no, proponer cómo conseguirlos (por ejemplo ficheros de imagen incluidos en el proyecto). No inventar logos ni descargar imágenes de origen dudoso sin avisar a Pablo: si no hay un origen claro para el logo de algún banco, listarlo para Pablo.
- **Al crear un banco, el usuario sube su logo y es obligatorio**: el formulario no deja guardar sin él, y la base de datos tampoco para los bancos creados por el usuario. Comprobar dónde se guardan las imágenes (por ejemplo el almacenamiento de Supabase), limitar el tipo y el tamaño del archivo, y que cada usuario solo pueda subir y ver lo suyo. Los bancos que ya existan en los datos reales y no tengan logo no se rellenan solos: listarlos para Pablo.
- Crear y editar bancos desde ahí. **Los bancos por defecto no se pueden editar** (ni su nombre ni su logo): bloquearlo en la interfaz y en la base de datos. Los bancos creados por el usuario sí se editan, **incluido cambiar su logo por otro** (al editar nunca se puede dejar sin logo). Comprobar si hoy se puede borrar un banco y, si se puede, quitar esa posibilidad en la interfaz y en la base de datos (que no se pueda borrar ni por error). Esto responde también a lo que quedaba abierto en el punto 6 de la v1 sobre qué pasa si el usuario borra un banco por defecto: no se puede borrar.
- **No hay opción de ocultar o desactivar bancos.** Todos los bancos aparecen siempre.
- Es una pantalla y un flujo nuevos, no un informe: pertenece a la base de la app y no queda para la fase final.
- Añadir la entrada en el menú.

**Pendiente de Pablo (no implementar hasta que lo cierre)**:
- Nada por ahora en esta mejora. Todo lo que se había dejado abierto está decidido.

### 2. Estado de la cuenta: abierta o cerrada, y las cuentas no se eliminan

**Regla de Pablo**: **las cuentas no se pueden eliminar.** Tienen que tener un **estado**, y **son dos**:
- **Abierta**
- **Cerrada**

Pablo había dicho primero tres estados (activa, inactiva y cerrada) y los cambió a dos tras comentarlo. **No existe el estado "inactiva".** Pero las cuentas **no se eliminan** nunca.

**Regla aclarada por Pablo — cerrar una cuenta**: si a una cuenta se le da el estado de **cerrada**, **se tiene que comprobar si su saldo está a cero**. **Si no está a cero, no se deja cerrarla.**

**Regla aclarada por Pablo — quién cierra**: **la cuenta la cierra el propio Pablo**, a mano. La app no la cierra sola ni propone cerrarla.

**Regla aclarada por Pablo — cuenta de pago de una deuda**: si la cuenta es la cuenta de pago de una deuda (punto 8 de la v1), **solo se puede cerrar si el saldo está a cero, o si se traspasa la deuda a otra cuenta.** Es decir, antes de cerrar hay que dejar la deuda vinculada a otra cuenta de pago.

**Regla aclarada por Pablo — movimientos en una cuenta cerrada**: **no se puede asociar un movimiento a una cuenta cerrada, y si se intenta tiene que dar error.** Pablo añade: una cuenta cerrada no va a tener movimientos posteriores a su cierre; **si se importa un movimiento con fecha posterior al cierre, la app debe avisar de que hay que reabrir la cuenta.**

**Excepción aclarada por Pablo — movimientos de antes del cierre**: **si el movimiento tiene una fecha anterior al cierre de la cuenta, se puede guardar, pero la app tiene que avisar.** Es decir: movimiento con fecha **posterior** al cierre, error (con el aviso de que hay que reabrir la cuenta); movimiento con fecha **anterior o igual** al cierre, aviso y se puede almacenar. Esto cubre el caso del movimiento antiguo que llega tarde, por ejemplo al importar un archivo del banco (Pablo: lo que ocurre es que se importen movimientos después del cierre pero con fecha anterior al cierre).

**Regla aclarada por Pablo — el saldo no se guarda**: **al guardar un movimiento de antes del cierre, solo se almacena el movimiento, no el saldo.** El saldo de la cuenta no es un dato que se guarde aparte: sale de sus movimientos. Por eso no hay ninguna regularización que hacer: se guarda el movimiento y ya.

**Regla aclarada por Pablo — selector del movimiento nuevo** (propuesta de Claude, aceptada por Pablo): **el selector de cuenta de un movimiento nuevo muestra una cuenta cerrada solo cuando la fecha del movimiento es anterior o igual a su cierre.** Con una fecha posterior no la muestra. Así se puede apuntar a mano un movimiento de antes del cierre y no uno de después.

**Regla aclarada por Pablo — traspasos**: **no se pueden hacer traspasos con una cuenta cerrada**: un traspaso con fecha posterior al cierre da error (ni como origen ni como destino). **La excepción de la fecha anterior al cierre también vale para los traspasos** (Pablo: "valdría, pero no debería de haber"): un traspaso de antes del cierre se puede guardar con aviso, aunque no debería darse. Por eso el aviso en este caso tiene que dejar claro que es una situación anómala. **Las cuentas cerradas no entran en la recomendación de traspasos por IBAN ni en el emparejamiento automático por movimiento opuesto idéntico, aunque la fecha sea anterior al cierre** (confirmado por Pablo): esos traspasos antiguos se crearían a mano.

**Regla aclarada por Pablo — reabrir**: **una cuenta cerrada se puede reabrir** (pasa de nuevo a abierta). **Se llega a ella desde la lista de cuentas, con un filtro "cerradas"** (decisión de Pablo).

**Regla aclarada por Pablo — registro de cambios de estado**: **tiene que haber un registro (log) en el que se almacene la información de los cambios de estado de la cuenta: la fecha en que se cerró y la fecha en que se abrió.** Es decir, no se guarda solo la última fecha de cierre, sino el historial de cada cierre y cada apertura. **El registro es solo de cambios de estado** (decisión de Pablo): **una cuenta no cambia de nombre ni de tipo, y si cambiara sería una cuenta nueva**, así que no hay otros cambios que registrar. Pablo da el visto bueno a que Code pueda bloquear la edición del nombre y del tipo, siempre avisándole antes.

**Regla aclarada por Pablo — dónde se ven las cuentas cerradas**: **las cuentas cerradas solo se tienen que ver en los informes del pasado, y solo hasta la fecha en que estuvo abierta.** Esto sustituye lo que Pablo había dicho antes sobre que aparecieran siempre en los selectores de cuenta de un movimiento nuevo: el selector solo las muestra con la excepción de la fecha (ver arriba). En un informe de un periodo posterior al cierre, la cuenta no aparece. Además, la lista de cuentas las muestra con el filtro "cerradas".

**Para Claude Code**:
- Comprobar si hoy se puede borrar una cuenta y, si se puede, quitar esa posibilidad en la interfaz y en la base de datos (que no se pueda borrar ni por error). Las cuentas con movimientos no deben perderse nunca.
- Añadir el campo de estado a la cuenta, con los dos valores. Las cuentas que ya existen en los datos reales pasan a **abierta**, salvo que Pablo indique otra cosa, y se anota en el informe del histórico (reglas de la v1: copia de seguridad, simulacro y estado anterior guardado). Si hoy existe algún estado distinto en el código, adaptarlo a estos dos.
- **Registro de cambios de estado**: crear el registro (log) donde cada cierre y cada apertura de una cuenta queda guardado con su fecha. De ahí sale la **fecha de cierre** que necesitan las demás reglas, y los periodos en que la cuenta estuvo abierta. No es un campo que se sobrescribe: cada cambio añade una entrada, y el registro no se puede editar ni borrar desde la app. Cada entrada guarda como mínimo la cuenta, si fue un cierre o una apertura, la fecha y quién lo hizo. Es un registro **solo de cambios de estado**, no de otros cambios de la cuenta. Para las cuentas existentes, no inventar un historial: empiezan abiertas y sin entradas.
- **Nombre y tipo de la cuenta**: Pablo dice que una cuenta no cambia de nombre ni de tipo y que, si cambiara, sería otra cuenta, y acepta que Code pueda bloquear su edición. Code debe comprobar hoy si la app permite editar el nombre o el tipo de una cuenta con movimientos y **avisar a Pablo antes de bloquearlo**: no quitar esa edición por su cuenta.
- Es un dato distinto del tipo (corriente o ahorro) y de la propiedad (Personal / Conjunta) del punto 7 de la v1.
- **Quién cierra**: el estado solo se cambia a mano desde la ficha de la cuenta. No hay cierre automático ni sugerencias de cierre.
- **Validación al cerrar**: al pasar una cuenta a cerrada, comprobar su saldo. Si es distinto de cero, **bloquear el cambio** y avisar al usuario de por qué (por ejemplo mostrando el saldo que tiene). Hacer la comprobación también en la base de datos, no solo en la pantalla, para que no se pueda saltar. Tener en cuenta que el saldo sale de los movimientos de la cuenta y que un saldo con decimales debe compararse sin errores de redondeo.
- **Validación con deuda**: si la cuenta es la cuenta de pago de alguna deuda, bloquear el cierre mientras la deuda siga vinculada a ella, y avisar al usuario de que debe cambiar la cuenta de pago de esa deuda a otra cuenta antes. Proponer cómo se hace ese cambio en la ficha de la deuda sin romper la cadena Deuda → Cuenta → Banco del punto 8 de la v1 (la deuda pasa al banco de la nueva cuenta).
- **Movimientos en cuenta cerrada**: aplicar la regla con la excepción de la fecha. Un movimiento de una cuenta cerrada con **fecha posterior al cierre** se rechaza con error, y el mensaje debe decir que hay que **reabrir la cuenta** si el movimiento es correcto. Con **fecha anterior o igual al cierre** se avisa y **se puede guardar** (alta manual e importación). Hacerlo también en la base de datos. Con las importaciones, el aviso y el error deben ser claros y no perder el resto del archivo: los movimientos válidos se importan, los que se guardan con aviso se listan aparte y los rechazados se listan también, con el motivo (por ejemplo "cuenta cerrada: reábrela para importarlo").
- **Fecha de cierre que se usa**: la del cierre vigente, es decir, el último cierre registrado de la cuenta mientras esté cerrada. Pablo parte de que una cuenta cerrada no recibirá movimientos posteriores a su cierre. Si una cuenta se cerró y reabrió varias veces, Code no debe inventar reglas para los huecos entre periodos: usar solo el último cierre y comentarlo a Pablo si encuentra datos reales donde eso no baste.
- **No se guarda el saldo**: el saldo de cada cuenta se sigue calculando a partir de sus movimientos. Al guardar un movimiento de antes del cierre, solo se almacena el movimiento: no hay saldo de cierre que corregir ni regularización que crear. Consecuencia que Code debe tener presente, y no decidir por Pablo: la cuenta cerrada pasará a tener un saldo calculado distinto de cero, y ese saldo cuenta en el dinero disponible y el patrimonio (puntos 10 y 11 de la v1) como el de cualquier cuenta. El aviso al guardar el movimiento debe decir que la cuenta está cerrada y qué saldo calculado tendrá después.
- **Selector del movimiento nuevo**: mostrar una cuenta cerrada solo cuando la fecha del movimiento es anterior o igual a su cierre; si la fecha es posterior o no está puesta aún, no mostrarla. Marcarla como "cerrada" dentro del selector. Si se cambia la fecha después de elegir la cuenta, volver a comprobarlo.
- **Traspasos**: rechazar con error cualquier traspaso con fecha posterior al cierre de alguna de sus dos cuentas. Un traspaso con fecha anterior o igual al cierre se puede guardar con aviso, dejando claro que no debería darse (ver arriba). **Excluir las cuentas cerradas** de la recomendación por IBAN y del emparejamiento automático por movimiento opuesto idéntico (punto 3 de la v1), aunque la fecha sea anterior al cierre: un traspaso antiguo con una cuenta cerrada se crea a mano. Los traspasos antiguos ya emparejados no se tocan.
- **Dónde se ven las cuentas cerradas**: **no mostrarlas en los selectores salvo con la excepción de la fecha**, y mostrarlas en los informes del pasado solo en los periodos en que la cuenta estuvo abierta, según el registro de cambios de estado. Un informe de un periodo posterior al cierre no las incluye.
- **Lista de cuentas**: por defecto muestra las abiertas, con un **filtro "cerradas"** para ver las cerradas. Desde la ficha de una cuenta cerrada se puede reabrir.
- **Reabrir una cuenta cerrada**: permitir pasarla de cerrada a abierta desde su ficha, y guardar la apertura en el registro. Al reabrirla vuelve a admitir movimientos y traspasos y, si es remunerada, vuelve a tener su estimación de intereses (mejora 3). No hay condición para reabrir.
- Para los datos reales: ninguna cuenta existente se cierra sola. Si Pablo quiere marcar alguna como cerrada, las validaciones se aplican igual.

**Pendiente de Pablo (no implementar hasta que lo cierre)**:
- Nada por ahora en esta mejora. Todo lo que se había dejado abierto está decidido.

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

**Pendiente de Pablo (no implementar hasta que lo cierre)** — Pablo ha dicho "confirmamos más adelante": se deja aplazado, no se implementa nada de esto por ahora:
- Cómo se indican los tipos variables: si el usuario apunta cada cambio de tipo con su fecha, y qué tipo se usa para los meses futuros (el último conocido, por ejemplo).
- Si una cuenta puede tener tramos de saldo con tipos distintos (por ejemplo un tipo hasta cierto saldo y otro por encima). Pablo ha dicho "variables" pero no ha dicho nada de tramos.

### 4. La previsión: para qué sirve y cómo se calcula

**Para qué existe la previsión (palabras de Pablo)**: Pablo quiere saber **cuánto tiene y cuánto va a tener**. Es decir, una **previsión futura de sus ingresos y gastos**, para poder decir **cuánto dinero líquido va a tener en una fecha futura concreta** (su ejemplo: marzo de 2028), **y cuánto invertido, cuánto de deuda, cuánto de todo.**

Esta es la finalidad que manda sobre cualquier otro detalle de la previsión: todo lo demás se diseña para poder responder a esa pregunta.

**"Todo" = patrimonio** (confirmado por Pablo): "cuánto de todo" es el **patrimonio de la v1**: líquido, inversión y activos menos deuda (punto 11 de la v1).

**Lo que Pablo quiere ver en la previsión** (palabras de Pablo, 14-12-2026): **cómo se le plantea el futuro de su dinero**: cuánto dinero va a tener el mes que viene, el siguiente y así **hasta 30 años**. Concretamente:
- **El líquido**, mes a mes.
- **Lo invertido**: el cálculo es **con el valor de hoy, sumándole lo recurrente (si la aportación es recurrente) y la rentabilidad anual esperada.**
- **Cómo va bajando la deuda.**
- **Cómo va subiendo el patrimonio.**
**Regla aclarada por Pablo — la hipoteca de Marta** (14-12-2026): **la hipoteca de Marta es de Marta y a Pablo no le aplica como deuda.** Para Pablo **solo cuenta como un gasto** (la categoría "Pago Hipoteca Marta"). Por tanto **no es una deuda suya** (no baja la deuda ni entra en el patrimonio) y en la previsión **se trata como cualquier otro gasto**, con la media y sin plan de amortización.

Esto no es una mejora nueva: es lo que ya definen las reglas de abajo (tabla o gráfica, con o sin deuda, vistas personal/conjunta/total). Los activos (el piso) entran en el patrimonio por las reglas de la mejora 4.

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

**Regla aclarada por Pablo — ventana de la media que va creciendo** (decisión de Pablo, 14-12-2026): los datos fiables empiezan en septiembre de 2026 (antes hay meses sin movimientos o con muchos sin categoría). **La media empieza a contar desde el 28 de agosto de 2026** (decisión de Pablo, 14-12-2026): es la fecha de la nómina de agosto, y por tanto **el primer mes de la media es el que va del 28 de agosto al 28 de septiembre**. Los movimientos de esos días (28 a 31 de agosto) están todos categorizados. **La media se hace desde esa fecha, y cada mes que pasa se añade un mes más** a la media, de modo que los datos son cada vez más fiables. **Cuando hay 12 meses, la media sigue con los últimos 12 meses**, como antes. Es decir: hasta tener 12 meses, la media usa todos los meses completos desde la fecha de inicio; a partir de ahí, solo los últimos 12.
- **Los meses son de nómina a nómina** (decisión de Pablo), **sin contar las pagas extras**: la paga extra no marca el comienzo ni el final de un mes.
- **La fecha de inicio no es editable** (decisión de Pablo, 14-12-2026): **la media no usa nunca meses anteriores al de la nómina del 28 de agosto de 2026.** A partir de ahí coge los meses de nómina a nómina completos que haya, **hasta un máximo de 12**. **Cuando hay más de 12, deja fuera el más antiguo** (primero el del 28 de agosto, luego el siguiente...), y así cada mes. Pablo: "lo que tiene que ir haciendo es cogiendo las últimas doce nóminas hasta el 28 de agosto, si hay más pasará al siguiente mes, y así cada mes".
- **Solo cuentan meses completos**: el mes en curso no entra hasta que termina (propuesta de Claude, por confirmar).
- **Las medias usan los saldos netos por categoría y subcategoría** de cada mes (regla de la mejora 5).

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
- **Nota de Claude, por confirmar (15-12-2026)**: Pablo ha reorganizado sus categorías y la paga extra es hoy una **subcategoría de Nómina** (Nómina > Paga Extra), no una categoría aparte. **El criterio de los 4 movimientos del año natural debe aplicarse también por subcategoría**, para que la paga extra siga yendo literal en su mes y no se mezcle con la nómina ni se promedie.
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
- **Apuntes futuros**: permitir al usuario apuntar ingresos y gastos futuros concretos (fecha, importe, categoría y **cuenta**, obligatoria como en cualquier movimiento) que entran en la previsión, desde un botón de añadir en la pantalla de la previsión. Comprobar si ya existe algo parecido en las tandas anteriores (previsiones de ingresos y gastos) y reutilizarlo. Proponer qué pasa con el apunte cuando llega el movimiento real, para no contarlo dos veces. Al llevar cuenta, le valen las mismas reglas que a cualquier movimiento, incluida la de la mejora 2: una cuenta cerrada no admite apuntes con fecha posterior a su cierre.
- **Marca "no se repite"**: permitir al usuario marcar una partida como "no se repite" y que quede excluida de la previsión, **en los dos niveles: el movimiento concreto y la categoría entera**, con la regla de que el movimiento manda sobre la categoría y la marca del movimiento con tres valores (como su categoría, no se repite, sí se repite). La categoría se marca en su ficha, el movimiento en su ficha o fila, y la pantalla de la previsión lista lo marcado y apuntado para poder quitarlo. Solo afecta a lo que se proyecta hacia el futuro: no borra ni cambia el movimiento real ni sus informes pasados. La marca debe poder quitarse (volviendo a "como su categoría"). El interruptor de la ficha y de la fila del movimiento es parte de la base; la pantalla de la previsión y su lista quedan para la fase final.
- **Ventana de la media que crece desde el 28 de agosto de 2026**: calcular la media de cada categoría y subcategoría con los meses completos desde esa fecha y, al llegar a 12 meses, con los últimos 12. Los meses son de nómina a nómina, sin contar las pagas extras (la paga extra tiene su propia categoría). Con la fecha de inicio del 28 de agosto de 2026, hoy hay 3 meses completos: 28 ago–28 sep, 29 sep–27 oct y 28 oct–25 nov. Comprobar cómo se define hoy en la app el mes de nómina a nómina (el reparto de diciembre va del 26 de noviembre al 24 de diciembre) y reutilizarlo. No usar datos anteriores al 28 de agosto de 2026 en la media. Los datos anteriores no se borran ni se tocan.
- **Datos de la cobertura (comprobados el 14-12-2026)**: de diciembre de 2025 a marzo de 2026 no hay movimientos; abril tiene 3; de mayo a agosto hay entre 29 y 76 movimientos sin categoría cada mes; de septiembre a noviembre todos tienen categoría. Ningún movimiento de los últimos 12 meses lleva subcategoría, así que el neto por subcategoría hoy sale a cero y todo queda al nivel de categoría.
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

- **La media tiene prioridad sobre los previstos (decisión de Pablo, 15-12-2026: "siempre se prioriza la media").** Como el sistema ya calcula la media de ingresos y gastos desde el histórico (por categoría y subcategoría), **un previsto que solo repite lo que la media ya cubre sobra y se quita**. Una categoría va por media o por previsto, **nunca por los dos**, para no contarla dos veces. Lo que la media ya cubre es el **gasto recurrente o variable sin fecha fija**. Hoy hay estos previstos que lo repiten y **Code debe quitar**:
  - "Compra semanal supermercado" (60 € por semana, importe fijo a mano, sin cuenta).
  - "Media mensual — Gimnasio" (47 €), "Media mensual — Spotify" (20,99 €) y "Media mensual — Vivienda" (1.081,50 €, sin cuenta): son medias copiadas a mano en un previsto; las sustituye la media viva del sistema.
  - "Ocio (incluye día a día)" (500 €, marcado como presupuesto). **Nota de Claude, por confirmar:** Code debe comprobar antes que el reparto por porcentajes o alguna pantalla no dependan de él; si dependen, lo lista para Pablo y no lo quita.
  - **Cómo se quita:** con copia de seguridad y el estado anterior guardado (reglas de la v1); **no se tocan los movimientos reales**; Code entrega a Pablo la lista de lo quitado.
- **Lo que NO cubre la media y se queda como previsto** (se definirá por partes; esto es solo la propuesta de Claude, por confirmar): pagos conocidos con fecha e importe (cuotas del IBI y de Basuras, el resto del viaje a Perú), lo que acaba o cambia (cuota de la moto, hipoteca con fecha de fin) y lo que aún no tiene histórico (equipamiento del piso nuevo). **Pablo todavía no ha decidido qué hacer con el resto** (alquiler, nómina, paga extra, hipotecas, comunidades, seguros, aportación a la común); Code no toca esos previstos hasta que Pablo lo diga.
- **Consecuencia para "Cómo va el mes" (propuesta de Claude, por confirmar):** hoy la tarjeta resta como "pendiente" lo que falta de los previstos (los 67,99 € de Gimnasio y Spotify en diciembre de 2026). Al quitar esos previstos, **la tarjeta debe estimar lo pendiente con la media de la categoría menos lo ya gastado en el periodo** (sin bajar de 0). Code lo implementa y lo explica a Pablo.

- **Vaciar los previstos y quitar el apartado entero, en dos fases (idea de Pablo, 15-12-2026).** Pablo quiere **vaciar los previstos que cumplan estas condiciones y, al final, quitar el apartado de previstos**: un movimiento previsto sobra si (a) **lo cubre la media** del histórico, (b) **lo cubre una deuda** (cuota y fecha de fin salen de la sección de deudas) o (c) es un **pago futuro de una sola vez, que pasa a ser una meta de compra con fecha prevista** (elección de Pablo).
  - **Cuota de la moto y cuota de la hipoteca de Pablo:** ya vienen de deudas (cuota, fecha de fin, valor residual); sus previstos "Cuota Yamaha XMAX" (76,25 €) y "Cuota Hipoteca Pablo" (591,83 €) repiten lo que dice la deuda y se quitan. **Nota de Claude, por confirmar:** Code debe comprobar que esas categorías (Cuota XMAX, Pago Hipoteca Pablo) no entran además en la media de gastos de la previsión, para no contar la cuota dos veces. La hipoteca de Marta no es una deuda de Pablo (para él es un gasto normal) y la cubre la media.
  - **Resto del viaje a Perú:** Pablo dice que **ya no queda ningún resto por pagar**, así que el previsto "Viaje a Perú" (2.735,94 €, 28-11-2026, categoría Vacaciones) está desfasado y **Code lo quita** (sin tocar los movimientos reales y con copia de seguridad).
  - **Equipamiento del piso nuevo:** **ya está en metas de compra**; no necesita previsto.
  - **Pagos únicos futuros que aparezcan más adelante:** se apuntan como **meta de compra con fecha prevista**. **Nota de Claude:** Code debe comprobar que una meta de compra admite una fecha prevista y que una meta ya comprometida cuenta en la previsión en esa fecha; si no es así, lo explica a Pablo.
  - **Fase 1 (ahora):** vaciar todo lo que cumple las condiciones; la pantalla y la tabla de previstos se mantienen, casi vacías. **Fase 2:** quitar el apartado entero cuando haya **12 meses de histórico** (los pagos anuales como IBI y Basuras solo entran bien en la media tras un año completo). **Propuesta de Claude, por confirmar:** hasta entonces se dejan los previstos del IBI y de Basuras, o se quitan sabiendo que la previsión se quedará algo corta hasta septiembre de 2027; Pablo decide.
  - **Orden de Pablo (15-12-2026): empezar ya con la fase 1.** "De momento limpiemos los previstos y a ver qué queda." Code **limpia ahora los previstos que cumplen las condiciones** (cubiertos por la media, por una deuda, el viaje a Perú desfasado) y **entrega a Pablo la lista de los que quedan**, con el motivo de cada uno, para decidir el resto por partes. **Por defecto se quedan** (no los cubre aún la media) los previstos de pagos anuales (IBI y Basuras) y cualquier otro que Code no sepa clasificar; **Code no borra nada de lo que dude y lo lista**. Antes de borrar, Code revisa lo que usa la tabla de previstos (siguiente punto) para que ninguna pantalla se rompa.
  - **Lo que debe revisar Code antes de borrar nada:** qué usa hoy la tabla de previstos (la previsión al cierre, el emparejamiento con movimientos reales, la tarjeta "Cómo va el mes" y las pantallas de gestión) y sustituir cada uso por la media o por las deudas. **Propuesta de Claude, por confirmar:** la previsión de ingresos al cierre del reparto se calcula con la media de ingresos de la categoría menos lo ya entrado. **Aviso de Claude:** sin previstos, un cambio de ingresos (subida de nómina, fin del alquiler) tarda en notarse en la media, hasta unos meses; es el precio de tener una app más simple, y Pablo debe confirmar que lo acepta.

### 5. Metas de compra y reparto de ingresos por porcentajes (CASI CERRADA, pero NO implementar todavía)

**Petición de Pablo**: añadir una lista de **"elementos" que quiere comprar** (sus ejemplos: coche, viaje, mueble, abrigo) y poder comprarlos **cuando se den ciertas condiciones**. Es una forma de establecer metas y **comprar cuando se debe, no cuando se quiere.** Se destina un dinero a **"caprichos"**, que es el dinero con el que se compran esos elementos.

**Nombre** (elegido por Pablo): **"Metas de compra"**. El nombre del apartado del reparto no se ha elegido; en el selector de la cuenta Pablo usa la palabra "caprichos".

**Reglas aclaradas por Pablo — el reparto por porcentajes**:
- **Es un reparto tipo la regla 50-30-20** (Pablo: "algo a definir"). Pablo dice que **actualmente está puesta por defecto** (en el proyecto no he encontrado dónde está definida: Code debe comprobarlo, ver "Para Claude Code").
- **En la configuración del perfil, el usuario puede establecer los porcentajes que quiera, con la condición de que sumen 100 %.**
- **La regla se aplica al total de ingresos y gastos.** **Cuentan los ingresos (calculados con el saldo neto por categoría, ver la regla de los saldos netos más abajo)**, aunque sean altas de deuda: Pablo explica que en el 99 % de los casos ese dinero sale enseguida para comprar algo y deja de ser dinero disponible.
- **Todo se calcula con saldos netos, no brutos** (decisión de Pablo, 14-12-2026): para cada **categoría y subcategoría**, y para cada periodo (el mes, de nómina a nómina), la app suma todos sus movimientos de ingreso y de gasto. **Si el neto es positivo, cuenta como ingreso por ese importe. Si es negativo, cuenta como gasto por ese importe.** Ejemplos con datos reales del periodo 26-11 a 24-12 de 2026: Alimentación con 190 € de gasto y 140 € de reembolso cuenta como un gasto de 50 €; Ocio con 133 € de gasto y 80 € de reembolso cuenta como un gasto de 53 €; Nómina, Alquiler y las dietas (Viaje Trabajo) son ingreso porque su neto es positivo. Pablo: las dietas y los reembolsos son movimientos de su categoría, no ingresos aparte. **Esto corrige** la pantalla de reparto, que hoy suma los ingresos en bruto. **Lo que Pablo pregunta (por confirmar con Code)**: con esta regla el tipo ingreso/gasto de la categoría parece perder sentido, porque lo decide el signo del neto. El tipo del movimiento (ingreso, gasto, traspaso, inversión) y el apartado de la categoría sí siguen siendo necesarios.
- **Dentro de esos apartados (porcentajes) se puede definir uno para las metas de compra.**
- **El ahorro y la inversión son apartados aparte** (decisión de Pablo): el apartado de ahorro no incluye la inversión. En el caso de Pablo, **la inversión será un apartado independiente**, con su propio porcentaje.
- **Los movimientos de las inversiones también se importan, y llevan categoría** (aclaración de Pablo): van asociados a **una categoría de inversión**, y esa categoría está asociada al **apartado de porcentajes de inversión**. Por tanto el apartado de inversión se compara con su porcentaje **igual que los demás: por categoría**, sin mecanismo aparte.
- **Los rescates de inversión restan** (confirmado por Pablo) de lo aportado al apartado de inversión.
- **Todo se compara con los porcentajes** (decisión de Pablo): no solo el apartado de las metas de compra. El gasto real de cada apartado se compara con su porcentaje.
- **Cada categoría lleva asociado uno de los apartados de porcentaje** (decisión de Pablo): el porcentaje se compara "según las categorías". **La app asigna ese apartado sola cada vez que se configuran nuevos apartados de porcentaje, y las asignaciones tienen que ser editables.**
- **Cómo se asigna la primera vez** (aceptado por Pablo): **Code propone el criterio** con el que la app asigna cada categoría a su apartado, y **Pablo revisa la lista antes de que se aplique a sus categorías reales.**
- **Asignación de apartados a categorías: lista revisada por Pablo el 15-12-2026.** Pablo ya ha reorganizado las categorías en categoría y subcategoría (el Excel de movimientos del 1 de agosto al 14 de diciembre de 2026 tiene 298 de 743 movimientos con subcategoría). Claude propuso la asignación sobre esa estructura y **Pablo ha respondido a las seis dudas; el resto de la lista no lo ha cuestionado**. La asignación es:
  - **Necesario**: Vivienda (Pago Hipoteca Pablo, Pago Hipoteca Marta, Comunidad Pablo, Comunidad Marta, Suministros, Internet); Aportación común; Seguros (con Seguro Médico); Moto (Cuota XMAX, Gasolina); Compras > Alimentación, Compras > Salud y **Compras > Hogar** (decisión de Pablo: es el equipamiento del piso nuevo); **Transporte** (decisión de Pablo).
  - **Ocio y demás**: Ocio (con Restaurantes y Discoteca); Tabaco; Deporte (Pádel, Gimnasio, Fútbol); Regalos (Cumpleaños, Boda); Compras > Ropa, Peluquería, Tintorería y las compras sin subcategoría; Suscripciones (Spotify, iCloud y **también IA, Hostinger y Microsoft, que Pablo dice que son personales**).
  - **Caprichos (metas de compra)**: **Vacaciones, todo** (Vuelos, Entradas y el resto del viaje): decisión de Pablo, "todo lo que son vacaciones va a caprichos".
  - **Inversión**: Aportación inversión y los movimientos de tipo inversión.
  - **Ahorro**: sin categorías, es lo que queda.
  - **Ingresos** (Nómina con su subcategoría Paga Extra, Alquiler Casa Pablo, Viaje Trabajo, Intereses...): no necesitan apartado, porque el neto positivo de la categoría los hace ingreso (regla de los saldos netos).
- **Impuestos > IVA** (decisión de Pablo): **era dinero que Pablo apartaba para Hacienda, y ya no lo hace porque ha cambiado el tipo de contrato, así que ya no es necesario.** **Pablo ha decidido que la categoría se marca como "no se repite"**: queda **sin apartado**, fuera del reparto y de las medias y la previsión de futuro. Code **no toca los movimientos antiguos**; solo debe listarlos para Pablo y, si Pablo quiere, decidir aparte si el histórico se excluye de los cálculos (**pendiente de que Pablo lo diga; por defecto, no se toca**).
- **Efectivo** (respuesta de Pablo, 15-12-2026): **puede ser un ingreso en efectivo, y si es así cuenta como ingreso.** Es decir, **no se convierte en traspaso por defecto**. Nota de Claude: según la v1 (punto 3), una retirada de efectivo entre cuentas propias sí sería un traspaso, por lo que Code debe **listar los movimientos de la categoría Efectivo para que Pablo confirme cuáles son ingresos en efectivo (se quedan como ingreso) y cuáles son retiradas (pasarían a traspaso)**, y no cambiar ninguno por su cuenta.
- **Cómo se aplica**: Code aplica esta asignación a las categorías reales, con copia de seguridad y el estado anterior guardado (reglas de la v1), y **lista para Pablo lo que no encaje** (categorías nuevas o sin apartado).
- **Los porcentajes marcan lo sugerido o el "objetivo"** (aclaración de Pablo): por ejemplo, según el porcentaje deberían entrar 300 € al mes a caprichos. **Los traspasos reales que se hagan a las cuentas de caprichos sirven para dar ese objetivo por conseguido o completado, o no.** El objetivo del mes según el porcentaje **se compara con el total** de lo traspasado a las cuentas de caprichos, sea a una cuenta o a varias.
- **Solo el total** (decisión de Pablo): la app dice cuánto toca traspasar en el mes y no sugiere un reparto por cuenta. Pablo reparte lo que traspasa entre sus cuentas de caprichos como quiera, y el objetivo se cumple cuando la suma llega al importe.
- **Los traspasos son reales** (Pablo): los hace Pablo en sus cuentas; la app no mueve dinero.
- **Qué traspasos cuentan para el objetivo** (confirmado por Pablo): cuentan los traspasos **desde una cuenta que no es de caprichos hacia una que sí lo es**. Un traspaso entre dos cuentas de caprichos no aporta nada, y uno que sale de una cuenta de caprichos hacia otra cuenta **resta**.
- **Cada mes empieza de cero** (decisión de Pablo): lo que no se alcanza un mes no se arrastra al siguiente. Si se traspasan 200 € de 300 €, los 100 € que faltan no se suman al objetivo del mes siguiente.
- **Un objetivo por vista, independientes** (decisión de Pablo): si hay cuentas de caprichos Personales y Conjuntas, hay un objetivo para lo Personal y otro para lo Conjunto, y son "caprichos" independientes. Cada uno se compara con los traspasos a las cuentas de caprichos de su vista.
- **Los ingresos medios esperados** con los que se calcula el objetivo mensual son **la media de los últimos meses** (Pablo: ya lo hablamos), es decir, **la media de los últimos 12 meses de la previsión (mejora 4)**.
- **Dónde se ve si el objetivo está cumplido: se decide más adelante**, cuando se haga el apartado de informes y se decida dónde se incluye (Pablo). No implementar ninguna pantalla para esto ahora.
- **Los demás apartados no reservan dinero** (confirmado por Pablo): solo el de las metas de compra aparta dinero.
- **El objetivo de ahorro pasa a ser el apartado de ahorro del reparto** (decisión de Pablo, confirmada): el objetivo de ahorro deja de ser un importe fijo y **se modifica al porcentaje que se defina como ahorro.** **El importe fijo de hoy se quita y solo se guía por los porcentajes** (decisión de Pablo). **El objetivo de ahorro también se divide por vista** (Personal y Conjunta), igual que el de caprichos (confirmado por Pablo).
- **Cuándo cuenta**: el dinero destinado a las metas de compra cuenta **desde que ese apartado está configurado**, sin contar hacia atrás. **Si se cambian los porcentajes, se recalcula desde que se cambian** (confirmado por Pablo): lo ya apartado no se toca.

**Reglas aclaradas por Pablo — las cuentas de caprichos** (decisión de Pablo, sustituye lo que había dicho antes de reserva virtual y de que no se marcara en ninguna cuenta):
- **El dinero de las metas de compra va en cuentas destinadas solo a eso.** Pablo lo decide para evitar que la reserva marque un dinero que luego ya no está (por ejemplo cuando entra una deuda y el dinero sale enseguida).
- **En la ficha de la cuenta hay un selector para marcarla como cuenta de "caprichos".**
- **Se pueden marcar tantas cuentas como se quiera** (decisión de Pablo). No hay una única cuenta de caprichos.
- **Las cuentas de caprichos las crea Pablo** (decisión de Pablo). La app no las crea sola al configurar el apartado.
- **Se puede marcar y desmarcar.** **Al desmarcar, la app tiene que avisar de que ese dinero ya no contará para caprichos** (decisión de Pablo).
- **Hoy no hay ninguna cuenta marcada** (Pablo). Ninguna cuenta se marca sola: las marca Pablo.
- **El objetivo mensual sale una vez al mes, con los ingresos medios que se esperan** (decisión de Pablo, respuesta a "¿cada mes o cuando entra un ingreso?"). Es decir, no se calcula con cada ingreso: se calcula una vez al mes aplicando el porcentaje del apartado de las metas de compra a los ingresos medios esperados.
- **El fondo es la suma de los saldos de todas las cuentas marcadas** (decisión de Pablo).
- **Cada meta (elemento de la lista) tiene que marcarse como Personal o como Conjunta** (decisión de Pablo): es un selector propio de la meta, como el de la deuda, la inversión y el activo (mejora 4).
- **Un fondo por vista** (confirmado por Pablo): una meta Personal se compara solo con las cuentas de caprichos Personales, y una meta Conjunta solo con las Conjuntas. Su vista sale de cada cuenta (mejora 4).
- **Si se cierra una cuenta de caprichos** (mejora 2: para cerrarla su saldo tiene que ser cero): **las metas se reasignan a las otras cuentas, y si no quedan más cuentas, las metas siguen activas pero nunca se darán las condiciones para poder comprarlos** (decisión de Pablo). **Ejemplo de Pablo**: una meta personal "Viaje" con dos cuentas de caprichos personales, A con 800 € y B con 700 €. Mientras están las dos, el fondo es 1.500 €. Al cerrar B (tras dejarla a cero), **el viaje se compara solo con la cuenta A, es decir, con 800 €.**

**Reglas aclaradas por Pablo — las metas y su compra**:
- **Condiciones extra: de momento no se contemplan** (decisión de Pablo). **Solo cuenta el precio**: una meta se puede comprar cuando el dinero del fondo cubre su precio ("si no está el dinero, no se compra").
- **El precio es un importe que marca el usuario, y es editable** mientras la meta no esté comprada (decisión de Pablo).
- **No hay orden de compra** (decisión de Pablo): la lista **va marcando los metas como "aprobadas" conforme el fondo cubre su precio**.
- **Dos metas aprobadas a la vez** (decisión de Pablo): **ambas se pueden comprar**. **En el momento en que una se marca como comprada, la otra se recalcula automáticamente**, y si el fondo ya no cubre su precio, **pasa a no poder comprarse.**
- **Para marcar una meta como comprada hay que asociarle un gasto** (decisión de Pablo): la compra es un **gasto normal**, registrado como cualquier gasto y categorizado (punto 1 de la v1), y **el fondo baja por ese importe**. **Si el importe del gasto es distinto del precio de la meta, manda el del gasto.**
- **El gasto asociado tiene que salir de una cuenta de caprichos** (decisión de Pablo).
- **Una vez comprada, la ficha de la meta no se puede editar** (decisión de Pablo).
- **Cancelar una meta solo la quita de la lista y el dinero se queda en las cuentas** (confirmado por Pablo): el fondo es el saldo de las cuentas y no hay dinero metido dentro de cada meta.
- **Estimación de fecha** (confirmado por Pablo): con la previsión (mejora 4), la app dice **en qué mes el fondo llegará al precio de cada meta**.

**Notas de Claude, por confirmar (no son palabras de Pablo)**:
- **Aportación a la cuenta común (comprobado en los datos reales el 14-12-2026)**: Pablo dice que la cuenta común pertenece a la vista conjunta y que en la vista personal la aportación ordinaria sale como un gasto de 500 € al mes (algunos meses aporta más). Los datos reales muestran que en las cuentas personales se registra casi siempre con la categoría "Pablo" y una vez con "Aportación comun", y que no se usan subcategorías: agosto −632 €, septiembre −2.270 €, octubre −765 €, noviembre −919 € (−419 en "Pablo" y −500 en "Aportación comun"). Code debe listarlo para Pablo, sin recategorizar por su cuenta.
- **Lo visto en la pantalla de reparto de diciembre de 2026 (14-12-2026)**: (1) la referencia parte de una base de ingresos bruta de unos 10.940 € (6.771 € entrados), con la paga extra y los reembolsos sumados como ingreso; (2) "Ocio y demás" marca 0 € porque las categorías de gasto de deseos no tienen apartado asignado, y el ahorro ("lo que queda") absorbe todo ese gasto y sale al 57 %; (3) la inversión prevista sale a 750 € cuando son 125 € semanales (unos 500–625 € de nómina a nómina). Code debe comprobarlo con la regla de los saldos netos.
- **Vista del gasto de la compra**: Claude entiende que la cuenta de caprichos de la que sale el gasto es de la misma vista que la meta (Personal con Personal, Conjunta con Conjunta), por coherencia con el fondo por vista. Pablo solo ha dicho "una cuenta de caprichos".
- **Aportaciones y rescates de inversión en el apartado de inversión**: esas categorías de inversión sirven para la comparación con el porcentaje, pero **siguen sin ser gasto ni ingreso en el resto de la app** (v1, punto 9: no entran en la media de la previsión ni en los totales de gasto). Es lectura de Claude; Pablo no lo ha dicho expresamente.
- **Los ingresos medios por vista**: con un objetivo por vista, Claude entiende que el objetivo Personal usa los ingresos medios esperados de las cuentas Personales y el Conjunto los de las Conjuntas.
- **El interruptor `incluir_inversion_en_ahorro`**: como el ahorro y la inversión son apartados aparte, Claude entiende que el interruptor deja de tener sentido y se quitaría al implementar. Pablo no ha dicho expresamente que se quite.
- **"Reasignar" las metas al cerrar una cuenta**: con el ejemplo de Pablo (el viaje pasa a compararse solo con A), Claude lo implementa como **fondo común por vista**: la meta no está atada a una cuenta concreta, sino que se compara con la suma de las cuentas de caprichos abiertas de su vista. No hay un paso de "reasignar" meta por meta. Si Pablo imagina que cada meta se elige una cuenta concreta al crearla, tendría que decirlo.
- **Dos metas aprobadas**: la "aprobación" de cada meta se calcula contra el fondo en cada momento. Cuando una se marca como comprada, el fondo baja y la otra se recalcula sola.
- **El fondo cuenta en el dinero disponible y en el patrimonio** como cualquier otra cuenta (puntos 10 y 11 de la v1).
- **Consecuencias de quitar el objetivo de ahorro fijo** (Code debe revisarlas cuando se implemente): hoy el objetivo es un importe fijo en la pestaña "Objetivo de ahorro" de Configuración de Perfil (tanda 3, punto 1) y lo usan la Home (línea del objetivo en el flujo mensual, tanda 6, punto 4) y el semáforo mensual de Informes (tanda 5, 8.7). Con un porcentaje, el objetivo de cada mes sale de los ingresos de ese mes y de cada vista. Antes de quitar el importe fijo que Pablo tiene configurado hoy, Code lo anota en el informe (reglas de la v1: copia de seguridad y estado anterior guardado).
- **Altas de deuda**: como cuentan como ingreso, el objetivo mensual de caprichos podría ser muy grande en un mes con un préstamo. Es solo un objetivo, no obliga a traspasar nada.
- La configuración del reparto viviría en **Configuración de Perfil** (tanda 3, punto 2 de `mejoras-pendientes-3.md`: pantalla con pestañas), como una pestaña nueva.
- **Condiciones extra**: Pablo las deja fuera por ahora. Si algún día se añaden, Claude había propuesto como ejemplo no comprar antes de una fecha, dejar un colchón de dinero líquido o tener una deuda pagada. No implementar ninguna.

**Para Claude Code**:
- **No implementar esta mejora todavía.** Está recogida para no perderla y falta cerrar lo que figura en "Pendiente de Pablo". Si Code la ve antes de que se cierre, solo debe comprobar y describir a Pablo, sin cambiar nada: (1) **si hoy existe algún reparto por porcentajes tipo 50-30-20 puesto por defecto, dónde está, qué apartados y qué porcentajes tiene y cómo se llaman** (Pablo dice que existe y yo no lo encuentro en los documentos); (2) si existe algo parecido a metas, huchas o listas de compras; (3) cómo es hoy Configuración de Perfil y qué usa hoy el objetivo de ahorro (incluido el interruptor `incluir_inversion_en_ahorro`); (4) cómo se guardan hoy los atributos de la ficha de una cuenta, para saber dónde iría el selector de "caprichos"; (5) si hoy las categorías tienen algún campo parecido a un apartado o tipo de gasto (necesidades, deseos, ahorro); (6) **cómo se categorizan hoy los movimientos importados de las inversiones**: si ya llevan una categoría de inversión y si esa categoría se distingue de las de gasto e ingreso.
- **Saldos netos por categoría y subcategoría** (decisión de Pablo, 14-12-2026): calcular el reparto, los apartados y la base de ingresos con el neto de cada categoría y de cada subcategoría en el periodo, y no con los ingresos y gastos en bruto. Neto positivo es ingreso y neto negativo es gasto. Comprobar si la pantalla de reparto de hoy usa importes brutos y listar las categorías sin apartado. Comprobar si el tipo ingreso/gasto de la categoría (y el valor "ingreso" del campo `bloque`) se puede quitar sin romper nada y **describirlo a Pablo antes de quitarlo**. No cambiar los datos reales por su cuenta (reglas de la v1).
- **Fallo a comprobar en la previsión de ingresos del periodo** (visto el 14-12-2026 en la pantalla de reparto de diciembre): la previsión al cierre mostraba 10.941,62 € de ingresos cuando los reales eran 6.771,20 € (nómina del 26 de noviembre, paga extra del 14 de diciembre, alquiler del 11 de diciembre, dietas e intereses). La diferencia, unos 4.170 €, parece venir de los **movimientos previstos activos** (tabla `movimientos_previstos`), que a esa fecha incluían: una Paga Extra de 2.350 € con fecha esperada el 15 de diciembre (el movimiento real llegó el 14 y no se dio por cumplida), un Alquiler de 1.800 € con fecha esperada el día 5 de cada mes (el real llegó el 11) y una Nómina de 2.238,24 € de finales de mes. **Pablo dice que la nómina de finales de diciembre pertenece a enero**, es decir, al periodo siguiente (los periodos van de nómina a nómina). Code debe comprobar: (1) si un previsto se da por cumplido cuando el movimiento real llega cerca de su fecha esperada, con un margen de varios días y no solo en la fecha exacta; (2) que los previstos ya cumplidos no sigan sumando como ingreso pendiente; (3) que la nómina de finales de mes cuente en el periodo siguiente; (4) de dónde sale exactamente la cifra de 10.941,62 €. No corregir datos reales por su cuenta (reglas de la v1).
- **Eliminar el previsto "Compra semanal supermercado" (decisión de Pablo, 15-12-2026).** En `movimientos_previstos` hay un previsto activo de 60 € por semana (importe fijo escrito a mano al montar la app el 26-08-2026, categoría Alimentación) **sin cuenta asignada**. El súper se paga desde la cuenta Común (conjunta): de septiembre a octubre casi todo el gasto de Carrefour, Mercadona, ALDI, superCOR o Life Market salió de ahí. **Pablo ha decidido quitar ese previsto.** Code debe: (1) **eliminar ese previsto** (no tocar los movimientos reales), para que no reste de "puedes gastar" ni de la previsión personal a 30 años; (2) comprobar que **un previsto sin cuenta no entra por defecto en la vista personal** y listar a Pablo los previstos sin cuenta para que decida (por ejemplo, "Media mensual — Vivienda", 1.081,50 €, sin cuenta y convive con los previstos de hipotecas y comunidades: comprobar que no cuente la vivienda dos veces); (3) no corregir datos reales por su cuenta (reglas de la v1).
- **Colores de la gráfica del reparto: Ahorro e Inversión tienen el mismo verde (petición de Pablo, 15-12-2026).** En la pantalla del reparto (barras Referencia / Hasta hoy / Previsión al cierre) los apartados Ahorro e Inversión se pintan con dos verdes casi iguales y no se distinguen. **Pablo pide que cada apartado tenga un color claramente distinto.** Code debe asignar cinco colores bien diferenciados (azul para Necesario, ámbar para Caprichos y gris para Ocio y demás pueden quedarse; Ahorro e Inversión deben cambiar uno de ellos, por ejemplo Inversión a morado o turquesa), y **usar los mismos colores en la leyenda, en las barras y en cualquier otra pantalla que muestre los apartados** (como la tarjeta "Cómo va el mes" de la Home). Nota de Claude: el verde y el rojo de la tarjeta "Cómo va el mes" significan sobra y falta (mejora 6), por lo que **conviene que ningún apartado use esos colores en las barras** para no confundirlos con ese significado.
- Para cuando se implemente, lo que ya está decidido y Code debe tener presente: ninguna cuenta existente se marca como caprichos por su cuenta y la app no crea cuentas de caprichos; se pueden marcar varias; el desmarcado lleva siempre aviso; el porcentaje fija un objetivo mensual de caprichos, uno por vista, calculado con la media de los últimos 12 meses de la previsión y que se comprueba contra el total de los traspasos reales hacia las cuentas de caprichos de esa vista (cumplido o no), sin sugerir reparto por cuenta y empezando cada mes de cero; cuentan los traspasos de fuera hacia caprichos, los de dentro de caprichos no aportan y los que salen restan; el fondo es la suma de las cuentas marcadas, por vista (Personal con Personal, Conjunta con Conjunta); cada meta lleva su selector Personal / Conjunta y un precio editable hasta que se compra, sin condiciones extra; una meta se aprueba cuando el fondo cubre su precio y se marca como comprada asociándole un gasto que sale de una cuenta de caprichos, y si el gasto cuesta distinto, manda el gasto; una vez comprada, su ficha queda bloqueada; cancelar una meta solo la quita de la lista; dos metas aprobadas se pueden comprar ambas y, al marcar una como comprada, la otra se recalcula sola; al cerrar una cuenta de caprichos, la meta pasa a compararse solo con las que queden de su vista y, si no queda ninguna, sigue activa sin poder aprobarse; cada categoría lleva su apartado de porcentaje, asignado por la app y editable (Code propone el criterio y Pablo revisa la lista antes de aplicarlo a sus categorías reales); **las categorías de inversión también llevan su apartado (el de inversión): los movimientos importados de las inversiones se comparan con su porcentaje por categoría, las aportaciones suman y los rescates restan, sin dejar de ser ni gasto ni ingreso fuera de esa comparación**; el ahorro y la inversión son apartados distintos; el objetivo de ahorro fijo desaparece y pasa a ser el porcentaje de ahorro, por vista. No hacer ninguna pantalla para mostrar el cumplimiento del objetivo: se decide con los informes.

**Pendiente de Pablo (no implementar hasta que lo cierre)**:
- Aplazado hasta los informes: dónde se muestra si el objetivo del mes está cumplido. No queda nada más abierto en esta mejora.

### 6. Qué información muestra cada pantalla (CERRADA, pero es de la FASE FINAL: no implementar todavía)

**Contexto**: Pablo pidió su opinión a Claude sobre qué información debería mostrar cada pantalla. **Todo lo de esta mejora son pantallas de información y queda para la fase final** (v1: Informes, Home, El Planificador y similares se hacen al final, a partir del glosario y de los datos ya corregidos). **No implementar nada de esta mejora todavía.**

**Decisión de Pablo — la Home, en "cómo va el mes"** (14-12-2026): quiere añadir los **apartados de los porcentajes**, **solo con la cantidad neta**. Es decir, una línea por apartado (necesario, ocio y demás, caprichos o metas de compra, ahorro e inversión) y, en cada una, **solo lo que le sobra o le falta para el objetivo**, sin barras, sin porcentajes y sin tabla.
- **Lectura de Claude, por confirmar**: el importe es el neto del apartado en el periodo de nómina a nómina en curso (regla de saldos netos de la mejora 5), comparado con el objetivo del apartado. En los apartados de gasto (necesario, ocio y demás) el objetivo es un tope, y lo que se muestra es lo que **sobra** (queda por gastar) o lo que **falta** (se ha pasado). En los apartados de aportación (metas de compra, ahorro, inversión) el objetivo es una meta que alcanzar, y lo que se muestra es lo que **falta por aportar** o lo que **sobra** sobre el objetivo. Pablo no ha dicho cómo se marca el signo ni el color.
- La comparación detallada con el objetivo, con barras y previsión al cierre, queda en la pantalla del Reparto del mes.

**Para qué lo quiere Pablo** (palabras de Pablo, 14-12-2026): **para saber, según entra el dinero, lo que se puede permitir en lo que queda de mes.**

**Decisión de Pablo sobre lo que puede gastar hasta la nómina** (14-12-2026), a partir de tres ideas de Claude:
- **Sí — una cifra grande: "puedes gastar X € hasta la nómina"**: el sobrante de ocio y demás (y de metas de compra si se quiere), descontando lo que falta por pagar de gastos fijos y por aportar a ahorro e inversión. Nota de Claude: en necesario, que sobre dinero del tope no significa que se pueda gastar, porque puede que falten por pagar hipotecas, comunidades o seguros del mes.
- **No — el reparto por días** (esa cifra dividida entre los días que quedan hasta la nómina): Pablo no lo quiere.
- **Sí — usar solo lo ya entrado del mes** para esta cifra, no los ingresos previstos: con ingresos aún por entrar el objetivo sale inflado y dejaría gastar más de lo que se tiene. Relacionado con el fallo de la previsión de ingresos descrito en la mejora 5.

**Decisión de Pablo — signo y color de lo que sobra o falta en la Home** (14-12-2026, propuesta de Claude aceptada por Pablo):
- **Verde y con "+"** cuando sobra: va por debajo del tope o ya ha alcanzado la meta.
- **Rojo y con "−"** cuando falta o se ha pasado.
- **Ámbar** en ahorro e inversión mientras falta por aportar, porque no es un fallo sino algo pendiente.

**Qué información muestra cada pantalla** (propuesta de Claude, **aceptada por Pablo el 14-12-2026**: "la revisión de pantallas me parece bien"):
- **Home (Patrimonio)**: dinero líquido, patrimonio con o sin deuda (interruptor), "cómo va el mes" con los apartados (arriba) y avisos de pendientes (movimientos sin categoría y traspasos por revisar).
- **Reparto del mes**: por apartado, el porcentaje, el objetivo, lo que lleva y la previsión al cierre, con saldos netos.
- **Movimientos**: lista con filtros por cuenta, categoría y fecha, pendientes de categoría arriba, y el tipo de cada movimiento.
- **Cuentas**: saldo, banco, ámbito (personal o conjunta) y estado; las remuneradas con la estimación de intereses a 12 meses.
- **Bancos**: tarjetas con logo y nombre.
- **Categorías**: árbol de categorías y subcategorías con su apartado, su neto del periodo, la marca "no se repite" y sus movimientos al abrirla.
- **Inversiones**: valor de hoy, aportado, rentabilidad real y esperada, aportación recurrente.
- **Deudas**: pendiente, cuota, fin previsto y cuánto baja cada año. Solo las deudas de Pablo (la hipoteca de Marta no es deuda suya).
- **Inmuebles**: valor, flujo mensual (alquiler menos hipoteca y comunidad) y rentabilidad.
- **Metas de compra**: precio, fondo disponible, si está aprobada y fecha estimada.
- **Previsión**: tabla y gráfica a 30 años (líquido, inversión, deuda y patrimonio), por años desplegables a meses, con o sin deuda y en tres vistas.
- **Informes**: lo último, a partir de todo lo anterior.
- **Configuración**: porcentajes del reparto, fecha de inicio de la media y cuentas de caprichos.

**El menú de la app** (14-12-2026). Hoy el menú tiene: Home; Movimientos (Movimientos, Categorías, Importar); Patrimonio (Cuentas, Bancos, Inversión, Activos, Deuda); Futuro (Previsión, Planificador, Metas de compra); Informes.
- **Decisión de Pablo**: **quitar la entrada "Importar" del menú**, porque dentro de Movimientos ya hay un botón para importar. **Code debe comprobar que ese botón cubre toda la importación** (incluidos los avisos y los rechazados de la mejora 2) y conservar la pantalla como ruta a la que se llega desde el botón. No quitar la pantalla.
- **Propuestas de Claude, por confirmar (no son palabras de Pablo)**: (1) el Reparto del mes no aparece en el menú: ponerlo dentro de la Home, como detalle de "cómo va el mes", o como entrada propia bajo Home; (2) **Previsión y Planificador se solapan** (ambas muestran cómo evoluciona el dinero en el tiempo; la mejora 4 define una sola pantalla de previsión a 30 años): Code debe describir a Pablo qué hace cada una antes de tocar nada; (3) los inmuebles dentro de Activos; (4) la Configuración no se ve en el menú: comprobar dónde está.

**Para Claude Code**: no implementar esta mejora todavía. Cuando llegue la fase final, la Home usa los apartados del reparto con el cálculo de la mejora 5 (saldos netos) y no cálculos propios.

**Pendiente de Pablo (no implementar hasta que lo cierre)**:
- Nada por ahora en esta mejora. Todo lo que se había dejado abierto está decidido.

### 7. Exportar los movimientos a Excel y volver a subirlos para editarlos (CERRADA)

**Petición de Pablo** (14-12-2026): **añadir un botón para exportar un Excel con los movimientos, y que al volver a subirlo se editen los movimientos.** Motivo de Pablo: **así luego lo echa un ojo y ve si hay algo mal.**

Es decir: Pablo exporta, revisa y corrige el Excel fuera de la app, y lo vuelve a subir para que los cambios se apliquen a los movimientos.

**Reglas aclaradas por Pablo** (14-12-2026):
- **Al volver a subir el Excel solo se pueden editar movimientos que ya existen**: **no se pueden crear movimientos nuevos y tampoco se pueden eliminar.** Una fila nueva en el Excel no crea nada, y quitar una fila no borra nada.
- **Solo se pueden editar tres campos: la categoría, la subcategoría y la descripción.** El resto de campos (importe, fecha, tipo, cuenta...) **no se editan** desde el Excel: si se cambian en el Excel, no se aplican.
- **Qué se exporta lo elige el usuario en el formulario de exportar**: **todos los movimientos, o solo los de unos filtros** que se indiquen en ese formulario.
- **Los filtros del formulario de exportar son los habituales de Movimientos** (Pablo: "me parece bien"): **cuenta, categoría, rango de fechas y tipo.**
- **Antes de aplicar lo subido hay un resumen previo de los cambios y una copia de seguridad** (Pablo: "sí"). Por tratarse de datos reales, el usuario ve qué va a cambiar y lo confirma antes de aplicarlo.

**Notas de Claude, por confirmar (no son palabras de Pablo)**:
- **Cada fila necesita identificar su movimiento** (por ejemplo una columna con el identificador), para que al volver a subirla se edite el movimiento correcto y no se cree uno nuevo.
- **Qué incluir en el resumen previo**: cuántos movimientos cambian y, para cada uno, el valor anterior y el nuevo de cada campo. Las filas que no se puedan aplicar se listan aparte con su motivo (por ejemplo una categoría que no existe).
- **Estado anterior**: guardar el valor anterior de cada movimiento cambiado para poder revertirlo, como piden las reglas de la v1 para datos reales.
- **Categoría y tipo de movimiento**: según la v1, los traspasos no se categorizan y las inversiones llevan su propia categoría. Code debe avisar si el Excel pone una categoría a un traspaso, o una categoría que no corresponde al tipo, y no aplicarla sin avisar.
- Como el importe, la fecha, el tipo y la cuenta no se editan, las reglas de cuentas cerradas (mejora 2) y de traspasos (v1, punto 3) no se ven afectadas por esta mejora.

**Para Claude Code**:
- Comprobar si hoy existe algún botón de exportar o de importar en Movimientos y qué formato usa, y reutilizarlo si encaja.
- Añadir en Movimientos un botón de **exportar a Excel** con un formulario donde el usuario elige **todos** o **filtros** (cuenta, categoría, rango de fechas, tipo).
- Añadir la opción de **volver a subir el Excel**: solo edita categoría, subcategoría y descripción de los movimientos existentes, identificados por su fila. No crea ni elimina movimientos y no toca ningún otro campo.
- Antes de aplicar, mostrar el **resumen de cambios** y pedir confirmación; hacer **copia de seguridad** y **guardar el estado anterior** de lo que cambie. Entregar al terminar un informe de lo aplicado y de lo rechazado, con el motivo.
- No inventar nada: lo que no se pueda aplicar se lista para Pablo.

**Pendiente de Pablo (no implementar hasta que lo cierre)**:
- Nada por ahora en esta mejora. Todo lo que se había dejado abierto está decidido.

## Puntos aún sin definir

Siguen abiertos los de la v1 sobre deudas y activos conjuntos, en parte cerrados por las tres vistas y los selectores propios de la mejora 4 (ver arriba). Las mejoras 1 y 2 no tienen pendientes. La mejora 4 no tiene pendientes. La mejora 7 (exportar movimientos a Excel y volver a subirlos) no tiene pendientes. La mejora 6 (pantallas de información) es de la fase final y no tiene pendientes. En la mejora 3 siguen abiertos, aplazados por Pablo ("confirmamos más adelante"), los tipos variables y los tramos de saldo. La mejora 5 solo tiene aplazado dónde se ve el cumplimiento del objetivo, hasta los informes.
