---
title: Glosario de conceptos financieros — App Seguimiento Financiero
description: Definiciones de Pablo de los conceptos financieros de la app, para que Claude Code los use de forma consistente en cálculos, nombres y pantallas. Documento vivo, se completa concepto a concepto.
---

# Glosario de conceptos financieros

## Instrucciones de implementación para Claude Code

**Qué quiere Pablo**: que Claude Code **realice estos cambios en la base de la app**. Este documento ya no es solo una referencia para comprobar: es el encargo de lo que hay que dejar hecho.

**Los informes y las pantallas de información van al final (instrucción de Pablo)**: Pablo quiere tener primero la base de la app y dejar los informes para lo último, **sin hacer caso a los informes que ya están creados**. Pablo ha confirmado que **la Home y El Planificador también quedan para el final**, y ha dado una regla general: **todo lo que no se ha tratado en este glosario son informes o pantallas que muestran información**, y por tanto quedan para la fase final. Por tanto:
- **No adaptes, no arregles ni mantengas los informes ni las pantallas de información existentes** (Informes, Home, El Planificador y similares) para que encajen con estas definiciones. Si una de ellas contradice este glosario, manda el glosario y se rehace más adelante.
- **No te guíes por lo que dicen los informes actuales** (las tandas de mejoras y el análisis funcional que los describen) para decidir cómo calcular nada. Úsalos solo como contexto de lo que existe.
- **Todas las comprobaciones de este documento que hablan de Informes, de la Home o de El Planificador** (tanda 5, 8.1, 8.6, medias mensuales por categoría, ahorro real, objetivo de ahorro, flujo mensual) **quedan para la fase final. No las abordes ahora.** Cuando llegue esa fase, esas pantallas se construyen partiendo de este glosario.
- Sí hay que dejar listos, en la base, los datos y los cálculos de los que luego beberán esas pantallas: cuentas, bancos, movimientos clasificados, deudas, inversiones, activos, el **dinero disponible** (punto 10) y el **patrimonio** (punto 11, con su interruptor con/sin deuda).

**Cómo leer las instrucciones de cada punto**: cada definición está dictada por Pablo y es la fuente de verdad. Donde un punto dice "comprobar" y "proponer", el orden de trabajo es:
1. Comprueba en el código y la base de datos real cómo está hoy.
2. Si no cumple la definición de Pablo, **cámbialo para que la cumpla**, y deja constancia de qué has cambiado (qué había, qué hay ahora y por qué).
3. **Solo cuando el texto diga que Pablo no ha fijado un criterio** (los puntos marcados "Pablo no ha fijado" o "proponer"), propón la solución y **espera su visto bueno antes de implementarla**. No decidas por él en esos casos.
4. Los apartados de "Puntos aún sin definir" (al final) **no se implementan** hasta que Pablo los cierre.

### Los datos reales ya están en la app: hay que aplicar todo al histórico

**Pablo ha avisado de que en la app ya están sus datos reales.** Por tanto, no basta con que las reglas de este documento valgan para los movimientos nuevos: **Claude Code tiene que revisar todo el histórico y aplicarle todo lo que se ha acordado aquí.**

**Qué hay que revisar y aplicar al histórico**:
- **Cuentas**: IBAN, propiedad Personal / Conjunta, nombre del otro propietario si es conjunta, tipo (corriente o ahorro/remunerada) y banco (puntos 6 y 7).
- **Traspasos**: movimientos que hoy están como ingreso y gasto y son en realidad un traspaso entre cuentas de Pablo con la misma propiedad (punto 3). Los emparejamientos por movimiento idéntico se aplican al histórico **solo cuando Pablo haya aprobado los criterios** (ver punto 3). Las recomendaciones por IBAN **no se aplican solas**: se dejan como recomendación pendiente para que Pablo las acepte, igual que en los movimientos nuevos.
- **Inversiones**: aportaciones y rescates que hoy estén contados como gasto o ingreso (o con la categoría marcada como de inversión) se reclasifican y se vinculan a su inversión (punto 9). Hay que reconstruir el **coste aportado** de cada inversión a partir de las aportaciones del histórico, y calcular las plusvalías y pérdidas de las ventas ya hechas.
- **Deudas**: vincular cada deuda a su cuenta de pago, revisar que las cuotas ya registradas sean un solo gasto cada una y que el capital pendiente coincida con el plan de amortización (punto 8). El dinero de préstamos o hipotecas ya ingresado en el pasado es un ingreso, como define el punto 8.
- **Activos**: si el histórico tiene compras o ventas de un bien (una vivienda, un coche...) se tratan como gasto e ingreso según el punto 12, y se crea la ficha del activo con su valor. El valor lo da Pablo si no está en los datos. Un activo ya vendido pasa al histórico de activos, con valor cero y sin contar en el patrimonio.
- **Categorización**: los ingresos y gastos que queden sin categoría se muestran como pendientes (punto 4), y los traspasos no se piden como pendientes de categoría.
- **Cálculos**: recalcular con el histórico ya corregido el dinero disponible (punto 10) y el patrimonio (punto 11).

**Cómo hacerlo, porque son datos reales**:
1. **Copia de seguridad completa antes de empezar.**
2. **Simulacro primero**: haz un recuento de lo que cambiaría (cuántos movimientos pasan a traspaso, a inversión, etc.) **sin aplicar nada**, y déjalo anotado.
3. **Aplica solo lo que no admita duda.** Lo ambiguo, o lo que dependa de un dato que solo tiene Pablo (un IBAN, la propiedad de una cuenta, el coste de una inversión que no se pueda reconstruir, el valor de un activo), **no se inventa**: se deja marcado como pendiente de Pablo en una lista clara.
4. **Guarda el estado anterior** de cada movimiento o ficha que cambies, para poder revertirlo si algo sale mal.
5. **Entrega un informe del resultado**: qué se ha cambiado, cuántos movimientos de cada tipo, y qué queda pendiente de Pablo.
6. **No apliques al histórico lo que Pablo todavía no ha decidido**: los criterios del emparejamiento por movimiento idéntico y el catálogo de bancos por defecto esperan a su visto bueno, y los "Puntos aún sin definir" del final del documento no se tocan.

**Orden de trabajo propuesto** (Code puede ajustarlo si lo justifica):
1. **Modelo base**: cuentas (IBAN obligatorio, propiedad Personal / Conjunta, otro propietario, tipo), bancos por defecto, deuda vinculada a cuenta, ficha de activo (con su histórico), inversión con coste aportado.
2. **Clasificación de movimientos**: traspaso (recomendación por IBAN y emparejamiento automático), inversión, alta de deuda, compra y venta de activos, cuotas de deuda. **Se aplica a los movimientos nuevos y al histórico.**
3. **Cálculos de base**: dinero disponible y patrimonio, con el interruptor con/sin deuda, ya sobre el histórico corregido.
4. **Informes y pantallas de información** (Informes, Home, El Planificador y el resto): lo último, rehechos a partir de este glosario y de los datos ya corregidos.

## Resumen rápido: cómo afecta cada tipo de movimiento

Es un resumen de lo decidido por Pablo en los puntos de abajo. Si hay diferencia, mandan los puntos.

| Movimiento | ¿Cuenta como ingreso o gasto? | ¿Se categoriza? | Dinero disponible |
|---|---|---|---|
| Ingreso normal (sueldo, alquiler, dividendos, cupones o intereses cobrados) | Ingreso | Sí | Sube |
| Gasto normal | Gasto | Sí | Baja |
| Alta de una deuda (el banco ingresa el préstamo o la hipoteca) | Ingreso | Sí | Sube |
| Cuota de una deuda (capital + interés) | Gasto (uno solo) | Sí, con la categoría de la deuda | Baja por la cuota completa |
| Traspaso (cuentas con la misma propiedad) | No | No | Sin cambio en el total |
| Aportación a inversión | No | No (se vincula a la inversión) | Baja, en línea propia |
| Rescate de inversión (parte del coste) | No | No (se vincula a la inversión) | Sube, en línea propia |
| Plusvalía al vender una inversión | Ingreso | Sí | Sube (dentro de ingresos) |
| Pérdida al vender una inversión | Gasto | Sí | Baja (dentro de gastos) |
| Compra de un activo (vivienda, coche...) | Gasto | Sí | Baja |
| Venta de un activo | Ingreso (completo) | Sí | Sube |
| Cancelación de la deuda al vender un activo | Gasto | Sí | Baja |

El **patrimonio** no sale de esta tabla: se calcula con lo que hay en cada momento (liquidez + inversión + activos − deuda), no con la clasificación de los movimientos.

## Definiciones

### 1. Ingreso

**Definición de Pablo**: aquellos movimientos que suman saldo en cualquiera de mis cuentas.

*Ver también el punto 3 (Traspaso) y el punto 9 (Inversión): un movimiento que cumple la definición de traspaso o de inversión no se considera ingreso, salvo la plusvalía y los dividendos o intereses cobrados que se explican en el punto 9. Ver el punto 8: el dinero que el banco ingresa al dar un préstamo o una hipoteca también es un ingreso.*

### 2. Gasto

**Definición de Pablo**: aquellos movimientos que producen una resta de saldo en mis cuentas.

*Ver también el punto 3 (Traspaso) y el punto 9 (Inversión): un movimiento que cumple la definición de traspaso o de inversión no se considera gasto, salvo la pérdida al vender que se explica en el punto 9. Ver el punto 8: las cuotas de una deuda sí son gasto. Ver el punto 12: la compra de un activo (vivienda, coche...) sí es gasto.*

### 3. Traspaso

**Definición de Pablo**: un traspaso es un movimiento de dinero entre dos cuentas mías cuyo IBAN de origen es de una cuenta mía y cuyo IBAN de destino es de otra cuenta mía, **y además ambas cuentas tienen la misma propiedad (Personal / Conjunta)**.

**Regla por propiedad de la cuenta** (confirmada por Pablo: vale para todas las vías de detección de abajo):
- Personal → Personal: traspaso.
- Conjunta → Conjunta: traspaso.
- Personal → Conjunta, o Conjunta → Personal: **no es traspaso**. Es un gasto en la cuenta de origen y un ingreso en la de destino, y se categorizan como cualquier otro (punto 4).

**Los traspasos no se categorizan** (ver punto 4).

**Cómo se marca un movimiento como traspaso — dos vías distintas (aclarado por Pablo)**:

1. **Por IBAN: la app recomienda, no decide.** Si la app reconoce que el movimiento va a (o viene de) otro IBAN del propio usuario, **le recomienda seleccionar el tipo "traspaso", pero no lo aplica automáticamente.** Lo confirma el usuario. **Mientras no acepte la recomendación, el movimiento se queda sin categorizar** (confirmado por Pablo).
2. **Por movimiento idéntico: aquí sí es automático.** Cuando se crean movimientos nuevos y la app reconoce que ya existe **otro movimiento idéntico, con el signo contrario, en otra cuenta del usuario** (la otra pata del traspaso: lo que sale de una cuenta y lo que entra en la otra), **los marca como traspaso de forma automática.** Solo en este caso la app lo hace por sí sola.

En ambas vías se aplica la regla por propiedad: ni la recomendación por IBAN ni el emparejamiento automático convierten en traspaso un movimiento entre una cuenta personal y una conjunta.

**Reglas aclaradas por Pablo — cuando el movimiento no trae el IBAN de la contraparte**: puede ocurrir que el archivo del banco no informe del IBAN de la otra parte del movimiento (no es un dato de la ficha de la cuenta, es un dato del movimiento importado). En ese caso, si tampoco hay un movimiento idéntico de signo contrario en otra cuenta:
- La app **no decide por su cuenta**: el movimiento **se queda sin categorizar** y **lo decide el usuario**.
- Si el usuario lo marca como **traspaso**, para poder guardarlo **tiene que elegir la cuenta de destino** (o de origen, si es una entrada).
- Si el usuario **no lo marca como traspaso**, será un **gasto o un ingreso** normal, y se categoriza como cualquier otro (punto 4).

**Resumen de los casos**:
- Existe otro movimiento idéntico con signo contrario en otra cuenta del usuario, y ambas cuentas tienen la misma propiedad: **traspaso automático.**
- El movimiento trae el IBAN de la contraparte y es de otra cuenta del usuario con la misma propiedad: **la app recomienda marcarlo como traspaso; lo confirma el usuario. Mientras tanto queda sin categorizar.**
- El movimiento va entre una cuenta personal y una conjunta del usuario (en cualquier sentido), o la contraparte no es una cuenta del usuario: **ingreso o gasto**, a categorizar.
- El movimiento no trae el IBAN de la contraparte y no tiene pareja en otra cuenta: **sin categorizar, decide el usuario.**

**Para Claude Code — a verificar en el modelo de datos**: el análisis funcional define `Cuenta.tipo` con valores como corriente, ahorro, conjunta... Es decir, "conjunta" aparece mezclada con otros tipos. Esta regla necesita saber si una cuenta es personal o conjunta con independencia de su tipo (ver punto 7). Comprobar si hoy existe ese dato como campo propio. Si no existe, proponer cómo añadirlo.

La recomendación por IBAN depende del IBAN de cada cuenta (ver punto 6) y de que el movimiento guarde el IBAN de la contraparte cuando el archivo lo trae. Comprobar si `Movimiento` guarda hoy ese dato (el análisis funcional no lo lista) y si el importador lo lee. Comprobar también que la interfaz muestra la recomendación de forma visible en el propio movimiento y que aceptarla es un solo gesto.

**Emparejamiento automático por movimiento idéntico**: comprobar si hoy la app hace alguna búsqueda de parejas entre cuentas y, si no, proponer cómo hacerla. Se ejecuta en el momento en que se crean movimientos nuevos (por importación o por alta manual), y después se aplica también al histórico (ver las instrucciones del principio). Pablo no ha fijado los criterios de "idéntico", así que Code debe proponerlos y no darlos por buenos sin que Pablo los vea. Puntos a resolver en la propuesta:
- Qué cuenta como "idéntico": mismo importe con signo contrario, en dos cuentas distintas del mismo usuario, y fechas iguales o muy próximas (los bancos pueden tardar uno o varios días en reflejar la entrada). Definir la tolerancia de días.
- Que ambas cuentas tengan la misma propiedad (Personal / Conjunta). Si no la tienen, no se empareja como traspaso.
- Qué pasa si hay varios candidatos (por ejemplo dos movimientos del mismo importe en la misma semana): no emparejar a ciegas, dejarlo para que decida el usuario.
- Qué pasa cuando solo ha llegado una de las dos patas por importación (la otra cuenta aún no se ha importado): el movimiento queda a la espera y, cuando llegue la otra, se empareja automáticamente. Mientras tanto no debe contarse como gasto ni ingreso definitivo sin avisar.
- Que el usuario pueda deshacer un emparejamiento automático que considere erróneo.
- Que un mismo movimiento no pueda emparejarse con dos parejas distintas.

Comprobar también estos puntos del flujo manual:
- Un movimiento sin IBAN de contraparte y sin pareja, o con una recomendación de traspaso aún sin aceptar, aparece en la tabla de "sin categorizar" (tanda 3, punto 4), con la opción de marcarlo como traspaso además de categorizarlo.
- Al marcarlo como traspaso, la app exige elegir la cuenta de la otra parte y no deja guardar sin ella.
- Si la cuenta elegida tiene distinta propiedad (Personal frente a Conjunta), la app no debe permitir registrarlo como traspaso, porque por la regla de arriba sería un gasto y un ingreso. Avisar al usuario.
- Cómo se enlazan las dos patas de un traspaso: la salida en una cuenta y la entrada en la otra. Si la segunda pata llega después por importación de la otra cuenta, debe emparejarse con la primera y no duplicarse ni quedar como un ingreso suelto. Esto enlaza con el diseño de traspasos que Claude Code debía proponer antes de implementar (tanda 2, punto 2).

### 4. Categorización de ingresos y gastos

**Definición de Pablo**: los gastos e ingresos tienen que categorizarse, para poder conocer de dónde viene mi dinero y a dónde se va. **Los traspasos no se categorizan.**

**Para Claude Code**: el objetivo es que ningún ingreso ni gasto quede sin categoría de forma permanente, porque sin ella los informes no pueden responder de dónde viene y a dónde va el dinero. Comprobar cómo trata hoy la app los movimientos sin categorizar en los cálculos de informes y de previsión (tabla de "sin categorizar", tanda 3, punto 4; categoría "Sin Categoría", tanda 2, punto 4), y si alguno puede quedar contado sin categoría sin que el usuario lo vea.

Comprobar también que los traspasos no aparecen en la tabla de "sin categorizar" ni se piden como pendientes de categoría, y que no entran en ningún total de ingresos ni de gastos por categoría. La excepción son los movimientos cuyo carácter de traspaso aún no está decidido (punto 3): esos sí esperan en "sin categorizar" hasta que el usuario decida.

### 5. Categorías padre y subcategorías (hijas)

**Definición de Pablo**: hay categorías padre y subcategorías, también llamadas "hijas". Ejemplo: Ocio → Restaurante, Discoteca, Taxi...

**Reglas aclaradas por Pablo**:
- Un movimiento **puede categorizarse directamente en la categoría padre**, sin subcategoría.
- **Solo hay dos niveles**: padre e hija. No hay subcategorías de subcategorías.
- **El total de una categoría padre = la suma de sus subcategorías + los movimientos categorizados directamente en la propia padre.** Esto es así precisamente porque hay movimientos que van directamente a la padre.

**Para Claude Code**: en el modelo de datos esta relación es `categoria_padre_id` (ver `analisis-funcional.md`). Comprobar:
- Que en toda la app (informes, previsión, tabla de diagnóstico, detalle de categoría) el total de una categoría padre se calcula con la regla de arriba, sin dejar fuera los movimientos directos a la padre ni contarlos dos veces.
- Que el modelo y la interfaz impiden crear un tercer nivel.
- Que los nombres usados en la interfaz son siempre "categoría" (padre) y "subcategoría" (hija).

Dos puntos del proyecto dependen de esto y conviene revisarlos con esta definición delante: la duda 2 de `dudas-pendientes.md` (subcategorías apareciendo sueltas en las sugerencias de previsión) y la mejora 4 de la tanda 5 (detalle de una categoría padre con sus hijas).

### 6. Movimiento, Cuenta, Banco e IBAN

**Definición de Pablo**: todos los movimientos de ingresos y gastos pertenecen a cuentas. Las cuentas pertenecen a bancos. Relación: **N cuentas → 1 banco**. **Las cuentas son las que llevan los IBAN.**

Cadena completa: Movimiento (ingreso o gasto) → Cuenta (con su IBAN) → Banco.

**Regla aclarada por Pablo — IBAN obligatorio**: **el IBAN es obligatorio en la ficha de cualquier cuenta bancaria.** Sin él la app no puede recomendar traspasos por IBAN (punto 3).

**Para Claude Code**: en el modelo de datos corresponde a `Movimiento.cuenta_id` y `Cuenta.banco_id` (ver `analisis-funcional.md`). Comprobar que:
- Todo movimiento tiene una cuenta y toda cuenta tiene un banco, sin excepciones (sin cuentas ni movimientos huérfanos).
- Un banco puede tener varias cuentas, y una cuenta pertenece a un único banco.
- El saldo y los totales por banco se obtienen siempre agregando las cuentas de ese banco.
- El IBAN está en la cuenta, no en el banco ni en el movimiento. La entidad `Cuenta` del análisis funcional no lista ningún campo IBAN: comprobar si existe hoy en el código y, si no, proponer cómo añadirlo como campo obligatorio.
- Qué pasa con las cuentas que ya existen hoy sin IBAN: proponer cómo pedirlo (por ejemplo un aviso hasta completarlo) sin romper los datos actuales. Validar el formato del IBAN al guardarlo.
- Qué pasa con una cuenta que no es bancaria en sentido estricto (por ejemplo una plataforma de inversión como Trade Republic): la regla de Pablo habla de cuentas bancarias, así que Code debe indicar si alguna cuenta de las que existen hoy no puede tener IBAN y proponer cómo tratarla, sin imponerlo en silencio.

**Petición de Pablo — bancos creados por defecto**: quiere que los **30 principales bancos de España** vengan ya creados por defecto, para no tener que darlos de alta a mano.

**Reglas aclaradas por Pablo**:
- **Criterio de "principales": número de clientes.** Los 30 bancos con más clientes en España.
- **Además de esos 30, se incluyen también los bancos y plataformas que Pablo ya usa**, aunque no entren en esa lista (por ejemplo Revolut y Trade Republic).

**Para Claude Code**: es una mejora nueva, no una comprobación. Hoy `Banco` tiene `usuario_id` (cada usuario crea los suyos). Proponer cómo encajar los bancos por defecto: un catálogo común que cualquier usuario pueda elegir, o una carga inicial de esos bancos en cada usuario nuevo. Decidir también qué pasa si el usuario edita o borra un banco por defecto, y si puede seguir creando bancos propios que no estén en la lista.

La lista concreta debe construirse y verificarse con una fuente actual de número de clientes antes de cargarla, porque las fusiones y los cambios de nombre son frecuentes. Comprobar cuáles de los bancos que Pablo ya tiene dados de alta en la app no están en el top 30, para añadirlos al catálogo.

### 7. Tipos de cuenta y propiedad de la cuenta

**Definición de Pablo**: las cuentas pueden ser de diferentes tipos. Los tipos son dos:
- **Cuenta corriente (a la vista)**
- **Cuenta de ahorro / cuenta remunerada**

**Regla aclarada por Pablo — cuenta remunerada**: si la cuenta es remunerada, la app tiene que **solicitar los datos necesarios para poder hacer más tarde la previsión de intereses de la cuenta.**

**Propiedad de la cuenta (Personal / Conjunta)**: es un dato distinto del tipo. Cualquiera de los dos tipos puede ser personal o conjunta (ver punto 3). Cómo cuenta una cuenta conjunta en las cifras del usuario se define en el punto 13.

**Reglas aclaradas por Pablo — propietarios**:
- Una cuenta **personal** tiene **1 propietario** (el propio usuario).
- Una cuenta **conjunta** tiene **2 propietarios** (el usuario y otra persona).
- Si la cuenta es conjunta, la app tiene que **solicitar el nombre del otro propietario de la cuenta.**

**Para Claude Code**: comprobar qué valores admite hoy `Cuenta.tipo` y cómo se llaman en la interfaz. El análisis funcional lista "corriente, ahorro, conjunta...", con "conjunta" mezclada. Según Pablo, "conjunta" no es un tipo sino la propiedad Personal / Conjunta. Proponer cómo separar ambos ejes si hoy están mezclados.

Comprobar también cómo se relaciona este tipo con el campo `es_remunerada` de la tanda 1 (punto 3), por si hoy el mismo dato se guarda en dos sitios.

Sobre los datos de la cuenta remunerada: hoy se capturan `es_remunerada`, `tipo_interes` y `periodicidad_pago_interes` (tanda 1, punto 3), y la previsión automática de intereses está especificada en la tanda 3 (punto 3). Comprobar que el formulario pide, de forma obligatoria cuando la cuenta es remunerada, todos los datos que la previsión necesita, y que no se puede guardar una cuenta remunerada con esos datos incompletos. Recordar que la duda 2 de la tanda 6 ya señala que `periodicidad_pago_interes` se captura pero no se usa en el cálculo. Listar qué datos necesita realmente el cálculo de la previsión y cuáles de ellos faltan hoy en el formulario.

Sobre los propietarios: comprobar si existe hoy un campo para el nombre del otro propietario. Si no existe, proponer cómo añadirlo. El formulario debe pedirlo de forma obligatoria cuando la cuenta es conjunta y no pedirlo cuando es personal. El modelo no debe permitir más de un "otro propietario" ni una cuenta conjunta sin él.

### 8. Deuda dentro de los bancos, sus cuotas y su plan de amortización

**Definición de Pablo**: dentro de los bancos también hay deuda.

**Reglas aclaradas por Pablo — relación con cuenta y banco**:
- Cada deuda pertenece a **un solo banco** (N deudas → 1 banco).
- La deuda **cuelga de una cuenta, y por tanto del banco de esa cuenta.** El banco de la deuda se deduce de su cuenta, no se guarda por separado.
- **La cuenta de la deuda es la cuenta desde la que se paga la cuota.**
- En el total de un banco se muestran **las dos cifras por separado**: lo que hay en cuentas y lo que se debe. **No se restan** una de otra.

Cadena completa: Deuda → Cuenta (desde la que se paga) → Banco.

Una deuda puede además vincularse a un activo (por ejemplo la hipoteca de una vivienda o el préstamo de un coche): ver punto 12.

**Regla aclarada por Pablo — alta de la deuda**: cuando el banco ingresa en la cuenta el dinero de un préstamo o una hipoteca, **ese movimiento es un ingreso**. Razonamiento de Pablo: aunque sea una deuda nueva, **existirá otra línea de gasto con lo que se haya pagado con ese dinero** (por ejemplo, la compra del bien). Así el ingreso y el gasto se compensan en el flujo de caja, igual que la compra y la venta de un activo (punto 12).

**Reglas aclaradas por Pablo — plan de amortización**:
- La ficha de la deuda **calcula el plan de amortización en función de los datos que se rellenen.**
- Ese plan **debe ser editable**, por si es diferente de la documentación del banco.
- **La tabla de amortización es la fuente de cuánto de cada cuota es capital y cuánto es interés.**

**Reglas aclaradas por Pablo — cuotas**:
- Una deuda conlleva unas **cuotas de pago**.
- Cada cuota (**capital + interés**) cuenta como **1 solo gasto**, con la categoría X (la categoría de la deuda).
- **Al registrarse esa cuota, baja el capital pendiente de la deuda**, por la parte de capital que indica la tabla de amortización para esa cuota. La parte de interés no reduce el capital pendiente.

**Para Claude Code**: el análisis funcional modela `Deuda / Préstamo` con `usuario_id` pero sin `cuenta_id` ni `banco_id`. Comprobar si hoy una deuda está vinculada a una cuenta y, si no lo está, proponer cómo añadirlo, con el banco obtenido a través de esa cuenta. Comprobar también que:
- Toda deuda tiene una cuenta, sin deudas huérfanas.
- En la vista de un banco aparecen sus dos cifras por separado (saldo de sus cuentas y deuda pendiente), sin netearlas.
- Esto no choca con el patrimonio del punto 11, que sí resta la deuda cuando el usuario elige contabilizarla.
- Esta cuenta de pago es coherente con la categoría automática que se crea al dar de alta una deuda (tanda 2, punto 1) y con la conciliación de la cuota en la importación.
- El plan de amortización se genera automáticamente al rellenar la ficha, y que el usuario puede corregir el plan ya generado (por ejemplo las cuotas, los importes de capital e interés, o las fechas) sin tener que rehacer la deuda. Comprobar cómo convive esa edición con el simulador de amortización anticipada (tanda 1, punto 5) y con las amortizaciones extra.
- Cada cuota registrada entra como **un único movimiento de gasto** en la cuenta de pago, con la categoría de la deuda, sin dividirse en dos gastos (uno de capital y otro de intereses). Cuenta en el flujo de caja y en el ahorro real como cualquier otro gasto, y el calendario de cuotas futuras alimenta la previsión como gasto previsto.
- Al registrarse la cuota, el capital pendiente baja solo por su parte de capital según la tabla de amortización, no por la cuota entera. Esto debe funcionar igual si la cuota llega por importación, por alta manual o por conciliación con una previsión.
- Si el usuario edita el plan de amortización, el capital y el interés de cada cuota que se usan para bajar el capital pendiente son los del plan editado, no los del plan calculado originalmente.
- **Alta de la deuda**: el ingreso del préstamo o la hipoteca se registra como un ingreso normal (puntos 1 y 4) y se vincula a la deuda correspondiente. Proponer qué categoría usar para ese ingreso. No debe confundirse con una ganancia en la fase final de informes. Que ese ingreso no se cuente dos veces con el capital pendiente de la deuda.
- Para el histórico: los préstamos o hipotecas ya ingresados siguen siendo un ingreso. Revisar que estén vinculados a su deuda, sin cambiar su clasificación.

### 9. Inversión

**Definición de Pablo**: hay otro tipo de movimientos que no son ingresos ni gastos como tal: la inversión en renta fija, renta variable, fondos, ETF, acciones...

**Razonamiento**: al invertir, el dinero sale de la cuenta pero no se pierde, porque se convierte en un activo que sigue siendo del usuario. El saldo de la cuenta baja, pero el patrimonio no cambia. Por eso la inversión no es gasto, y tampoco es ingreso.

**Decisión de Pablo**: la inversión **no se cuenta como gasto**, aunque ese dinero deje de estar disponible. Lo que sí hace es **reducir el dinero disponible**, y eso se muestra como una línea propia (ver punto 10). Se separan dos ideas: ingreso y gasto responden a cuánto se ha ganado y cuánto se ha consumido; el dinero disponible responde a cuánto se puede usar ahora.

**Definición operativa (aprobada por Pablo)**: la inversión es un movimiento en el que el dinero pasa entre una cuenta y un activo de inversión, ambos del usuario. No cambia el patrimonio, así que no es ingreso ni gasto. Es el mismo caso que el traspaso, pero entre una cuenta y una inversión.

*Nota sobre el nombre: en este punto "activo de inversión" se refiere a las inversiones financieras. En el punto 12, Pablo decide que las inversiones financieras no se cuentan como "Activo" en la app, aunque reconoce que lo son. En la interfaz, "Activo" se reserva para los bienes del punto 12 e "Inversión" para lo de este punto.*

*Nota sobre el tratamiento: la compra y la venta de un activo del punto 12 (vivienda, coche...) **sí cuentan como gasto e ingreso**, a diferencia de la inversión financiera de este punto. Es una decisión expresa de Pablo, no un olvido.*

**Reglas aprobadas por Pablo**:
- **Aportación** (cuenta → inversión): baja el saldo de la cuenta y sube el valor de la inversión. **No cuenta como gasto.** Sí reduce el dinero disponible (punto 10).
- **Rescate o venta** (inversión → cuenta): sube el saldo de la cuenta y baja el valor de la inversión. **No cuenta como ingreso**, salvo la plusvalía (ver abajo). Sí suma al dinero disponible (punto 10).
- **Variación del valor de la inversión**: la subida o bajada de valor no es ingreso ni gasto. Se refleja actualizando el valor de la inversión, como se especificó en la tanda 8.
- **Dividendos, cupones o intereses cobrados**: cuando el dinero llega de verdad a la cuenta, **sí son ingreso.**
- **Categorización**: las aportaciones y rescates no se categorizan como gasto o ingreso. Se vinculan a la inversión concreta a la que van o de la que vienen.

**Plusvalía y pérdida al vender (aprobado por Pablo)**:
- **Valor de referencia: lo aportado (el coste).** La plusvalía es la diferencia entre lo que entra en la cuenta y el coste de lo vendido. **Esa diferencia cuenta como ingreso.**
- Mientras la inversión sube o baja, no cuenta como ingreso. Solo se registra cuando se vende, una sola vez.
- Ejemplo: se aportan 1.000 €, la inversión llega a valer 1.500 € y se vende. Entran 1.500 €. Se registran 500 € de ingreso, y los otros 1.000 € son el dinero del usuario que vuelve.
- **Venta parcial:** el coste se calcula en proporción a la parte vendida.
- **Pérdida:** si al vender entra menos que el coste, **la diferencia cuenta como gasto.** Ejemplo: aportados 1.000 €, entran 800 €, se registran 200 € de gasto. Así ambas direcciones se tratan igual y no hay ingresos negativos.

**Cómo se identifica un movimiento como inversión (aprobado por Pablo)**: el usuario lo marca como inversión al registrarlo o importarlo, y elige a qué inversión pertenece. La app aprende ese patrón y lo sugiere la siguiente vez, igual que hace con las categorías (por ejemplo, una transferencia a Trade Republic). Las aportaciones recurrentes de la tanda 8 ya se vinculan solas a su previsión.

**Para Claude Code**: el análisis funcional (secciones 2 y 5) ya trata la inversión como un apartado independiente del saldo de las cuentas, y la modela como un movimiento categorizado con una categoría marcada `es_categoria_inversion`. Esto choca con lo dicho por Pablo, y hay que revisarlo:
- Comprobar que la inversión no cuenta en ningún total de ingresos ni de gastos, ni en las medias mensuales por categoría de gasto de Informes, salvo la plusvalía, la pérdida y los dividendos o intereses cobrados.
- El punto 4 de este documento dice que los ingresos y gastos se categorizan. Comprobar si hoy una aportación a inversión se trata como un gasto con categoría, si se le exige categoría y si aparece en la tabla de "sin categorizar". Debe pasar a vincularse a la inversión, no a una categoría de gasto.
- La tanda 3 (punto 1) define el ahorro real con un booleano `incluir_inversion_en_ahorro`. Comprobar que ese cálculo sigue funcionando sin tratar la inversión como gasto, y reformularlo según el punto 10.
- La inversión necesita guardar el **coste aportado** para poder calcular la plusvalía o la pérdida al vender, incluido el coste proporcional en ventas parciales. Comprobar si el modelo de `Inversión` lo guarda hoy (el análisis funcional solo lista `valor_actual`) y, si no, proponer cómo añadirlo.
- Al vender o rescatar, el movimiento de entrada en la cuenta debe vincularse a la inversión y calcular la plusvalía o la pérdida automáticamente, generando el ingreso o el gasto por la diferencia. Ese ingreso o gasto, al serlo, tendrá que categorizarse (punto 4). Proponer qué categorías usar.
- Comprobar que los tipos de activo que admite hoy la app cubren los que menciona Pablo: renta fija, renta variable, fondos, ETF y acciones. La lista de Pablo termina en puntos suspensivos, así que no es cerrada: el modelo no debe impedir añadir otros tipos.
- Comprobar la coherencia con el módulo de Inversiones de la tanda 8 (punto 2): aportaciones recurrentes, histórico de valoraciones y rentabilidad asumida.
- Comprobar que la app aprende el patrón de un movimiento de inversión reutilizando el motor de reglas de categorización ya existente, en vez de crear uno nuevo.

### 10. Dinero disponible (liquidez)

**Definición de Pablo**: la inversión reduce el dinero disponible aunque no sea un gasto. El dinero disponible es lo que se puede usar ahora, y es distinto de lo que se ha ganado y consumido.

**"Dinero disponible" y "liquidez" son el mismo concepto** (confirmado por Pablo). En la interfaz debe usarse un único nombre para él, y ninguna pantalla debe usar el otro con un significado distinto.

**Reglas aprobadas por Pablo**: se muestra como líneas separadas, sin mezclar:
- Ingresos
- Gastos
- Aportaciones a inversión
- Rescates de inversión
- Dinero disponible resultante

La aportación a inversión **reduce el dinero disponible**, pero **no aparece dentro de los gastos**. El rescate **suma al dinero disponible**, pero **no aparece dentro de los ingresos**.

**Para no contar nada dos veces**: la línea de rescates solo recoge la parte que es dinero del usuario que vuelve (el coste). La plusvalía ya está en ingresos, y la pérdida ya está en gastos.

**Qué cuentas entran en el dinero disponible**: **todas las cuentas del usuario**, corrientes y de ahorro/remuneradas. Quedan fuera las inversiones y los activos del punto 12. Si más adelante se quiere distinguir el dinero inmediato del de las cuentas de ahorro, se añadirá como detalle aparte. Cómo cuenta una cuenta conjunta según el punto de vista elegido se define en el punto 13.

**Para Claude Code**: esto es lo que ya buscaba el booleano `incluir_inversion_en_ahorro` de la tanda 3 (punto 1) y el "Flujo Mensual Disponible" de la Home (tanda 6, punto 4). Ahora hay que dejar listo el cálculo en la base; reformular las pantallas que lo muestran (Home, Informes) queda para la fase final. Comprobar y proponer cómo reformular el cálculo para que cumpla esta regla:
- Que el cálculo muestre la aportación y el rescate como líneas propias, no como gasto ni ingreso.
- Que quede decidido de forma explícita si la aportación a inversión cuenta o no como parte del ahorro.
- La tanda 5 (8.1) y la tanda 6 (punto 3) definen "Liquidez" como líquido más inversión, y la llamaban antes "Dinero disponible ahora". Esto choca con esta definición y con la del punto 11: la liquidez es solo el dinero en cuentas, y la inversión se suma aparte. Comprobar cómo se calcula hoy y corregirlo en el cálculo base, para que ninguna pantalla mezcle ambos conceptos bajo el mismo nombre.

### 11. Patrimonio

**Definición de Pablo (confirmada)**: **Patrimonio = liquidez + inversión + activos − deuda.**

Pablo había definido primero "liquidez + inversión − deuda". Al definir el punto 12 decidió que los activos (vivienda, coche, moto, garaje...) también entran, y confirmó que esta es la fórmula completa.

**Regla aclarada por Pablo — la deuda es seleccionable**: el usuario puede elegir si contabiliza la deuda o no en el patrimonio. Hay que poder verlo **con deuda** y **sin deuda**, porque restarla diluye la información: con una hipoteca, la cifra podría quedar siempre en negativo o esconder lo que realmente se ha acumulado.

- **Liquidez**: el dinero en cuentas (corrientes y de ahorro/remuneradas), igual que el dinero disponible del punto 10. No incluye la inversión.
- **Inversión**: el valor de las inversiones financieras (punto 9).
- **Activos**: el valor de los bienes del punto 12, según el valor que el usuario haya puesto en la ficha de cada uno. Los activos vendidos no cuentan (valor cero, en el histórico de activos).
- **Deuda**: el capital pendiente de las deudas (punto 8).

**Reglas aclaradas por Pablo — opción por defecto**:
- **La opción que se muestra por defecto (con deuda o sin deuda) es configurable** por el usuario.
- **Hasta que el usuario la configure, el valor inicial es "con deuda".**
- **La elección que haga el usuario al ver el patrimonio se recuerda entre sesiones y entre pantallas.** Si lo cambia en una pantalla, se mantiene en las demás y la próxima vez que entre.

**Además, el patrimonio se puede ver desde el punto de vista personal o desde el de las cuentas conjuntas** (punto 13).

**Para Claude Code**: el análisis funcional (sección 2) ya prevé un toggle de patrimonio "con deuda / sin deuda". Ahora hay que dejar listo en la base el cálculo del patrimonio y el interruptor (el valor por defecto configurable y la elección recordada). Aplicarlo en las pantallas que lo muestran (la Home, la vista de patrimonio neto y deuda pendiente de Informes, tanda 5, 8.6, y El Planificador) queda para la fase final. Comprobar que el patrimonio se calcula con la fórmula de arriba, con la liquidez excluyendo la inversión y con los activos sumando, y que el valor de la deuda es el capital pendiente y no la suma de las cuotas futuras.

Para la opción por defecto, proponer dónde se configura (lo natural es la Configuración de Perfil, tanda 3, punto 2) y cómo se guarda. La elección recordada entre sesiones debe guardarse asociada al usuario, no solo en el navegador, igual que el orden de las tablas (tanda 5, punto 2). Hay que aclarar cómo conviven los dos: una opción por defecto configurable y una elección recordada. Proponer una regla simple, por ejemplo que la opción recordada manda mientras exista y que la configurada se aplica cuando no hay ninguna elegida.

### 12. Activo

**Definición de Pablo**: un activo es cualquier bien que posee una persona, que tiene valor económico y que puede generar beneficios o utilizarse para obtenerlos en el futuro. Ejemplos de Pablo: una vivienda, un coche, una moto, un garaje...

**Reglas aclaradas por Pablo**:
- **Los activos entran en el patrimonio** (punto 11).
- **Su valor se pone dentro de la ficha del activo, a mano por ahora.** Se actualiza editando esa ficha. Más adelante podría automatizarse, pero de momento no.
- **Un activo se puede vincular a una deuda**, por ejemplo la hipoteca de una vivienda o el préstamo de un coche.
- **Las inversiones financieras no se cuentan como "Activo" en la app**, aunque Pablo reconoce que técnicamente lo son. Siguen siendo "Inversión" (punto 9), y por eso no se suman dos veces en el patrimonio.

**Reglas aclaradas por Pablo — compra y venta de un activo**:
- **La compra de un activo cuenta como gasto.** Razonamiento de Pablo: el dinero sale de su liquidez, y al pagar las cuotas de la deuda sube el capital que lleva pagado de ese bien (por ejemplo del piso) mientras baja su líquido.
- **La venta de un activo cuenta como ingreso**, porque mueve su liquidez. Entra completa, no solo la diferencia.
- **El patrimonio total es el mismo** con esta clasificación, porque se calcula con lo que hay (liquidez + inversión + activos − deuda), no con los gastos e ingresos.

*Contexto de la decisión: Claude señaló a Pablo que esto hace que una compra o venta grande deforme los informes de gasto, ahorro y medias mensuales de ese mes, y le propuso tratar los activos como la inversión del punto 9 (compra y venta fuera de gastos e ingresos). Pablo lo decidió así igualmente. Se respeta su decisión, y Code debe tratar los efectos de abajo como algo a resolver, no como un error.*

**Regla aclarada por Pablo — venta de un activo que aún tiene deuda**: si se vende, por ejemplo, un piso con la hipoteca sin terminar de pagar, **se registra como un ingreso y un gasto**:
- **Ingreso**: la venta completa, por el importe total del precio.
- **Gasto**: la cancelación de la deuda pendiente (lo que se paga al banco para cerrar la hipoteca).
- Son dos movimientos distintos, y ambos se categorizan como cualquier otro ingreso o gasto (punto 4).

**Regla aclarada por Pablo — ficha de un activo vendido**: cuando se vende un activo, **su ficha se queda a cero y pasa al histórico**, y **deja de contabilizar** (ya no suma en el patrimonio).

**Para Claude Code**: esta definición es más amplia que la de inversión del punto 9. Los ejemplos de Pablo (vivienda, coche, moto, garaje) no son inversiones financieras ni dinero en cuentas. Comprobar:
- Si el modelo de datos tiene hoy algún concepto de activo de este tipo (bienes con valor económico que no son dinero en cuentas ni inversiones financieras). El análisis funcional no lista ninguna entidad para ello: solo `Inversión` (con `valor_actual`) y `Deuda`. Si no existe, proponer cómo modelarlo: una ficha por activo con al menos nombre, tipo (vivienda, vehículo, garaje, otro; lista abierta, no cerrada) y valor actual editable a mano.
- Cómo se vincula una deuda a un activo. La deuda ya cuelga de una cuenta (punto 8). El vínculo con el activo es un dato aparte, opcional, y una deuda sin activo (por ejemplo un préstamo personal) tiene que seguir siendo válida. Proponer si un activo puede tener varias deudas y si una deuda puede ir a varios activos, sin dar por hecho ninguna de las dos cosas.
- Que el patrimonio suma el valor de los activos y que el toggle con/sin deuda sigue funcionando igual (punto 11).
- Que ningún activo se cuenta además como inversión, ni al revés, para que no se sume dos veces.
- Que los activos quedan fuera del dinero disponible (punto 10): son patrimonio, pero no son dinero que se pueda usar ahora.
- Qué nombre llevan en la interfaz, para que "Activo" no se confunda con "Inversión".
- La compra y la venta de un activo son un gasto y un ingreso como cualquier otro (puntos 1 y 2) y, por tanto, se categorizan (punto 4). Proponer qué categorías usar y cómo se vinculan al activo concreto.
- **Activo vendido**: al venderlo, la ficha pasa a cero y al histórico de activos, y deja de contar en el patrimonio. El histórico conserva los datos de la ficha (nombre, tipo, valor que tuvo y fecha de la venta) y no se borra. Proponer cómo se enlazan la compra y la venta con los movimientos que las originan, y cómo se consulta ese histórico. Que un activo vendido no pueda volver a sumar en el patrimonio por error.
- Efecto sobre los informes: una compra o venta grande entra completa en los totales del mes, en el ahorro real y en las medias mensuales por categoría. Esto se estudia en la fase final de informes, no ahora. No cambiar la clasificación decidida por Pablo.
- Coherencia con el punto 9: aquí la compra y la venta sí cuentan como gasto e ingreso, y en la inversión financiera no. Documentar esa diferencia en el código y en la interfaz para que no parezca un error.
- Venta de un activo con deuda pendiente: el ingreso de la venta y el gasto de cancelación de la deuda son dos movimientos separados. Comprobar cómo se cierra la deuda al cancelarla (capital pendiente a cero, calendario de cuotas futuras eliminado de la previsión) y cómo convive con las amortizaciones extra del punto 8. Si el banco cobra comisión o penalización por la cancelación, proponer cómo registrarla, sin dar por hecho que va incluida en el mismo gasto.
- Que la cancelación de la deuda al vender no se cuente dos veces: ni como cuota ni como amortización extra además de como gasto de cancelación.
- Los ingresos que genere un activo (por ejemplo un alquiler) son ingresos normales según el punto 1, porque suman saldo en una cuenta. Se categorizan como cualquier otro.

### 13. Punto de vista: personal o conjunta

**Regla aclarada por Pablo**: una cuenta conjunta tiene dos propietarios (punto 7), y por eso **debe ser seleccionable si el usuario quiere ver sus cifras desde el punto de vista personal o desde el punto de vista de la conjunta.**

Es decir, el usuario elige desde qué punto de vista ve el dinero disponible (punto 10) y el patrimonio (punto 11), igual que elige ver el patrimonio con deuda o sin deuda.

**Para Claude Code**: el modelo ya necesita saber qué cuentas son personales y cuáles conjuntas (puntos 3 y 7), así que esa parte se prepara en la base. **El cálculo de cada vista no se implementa hasta que Pablo cierre las preguntas del final del documento**, porque todavía no ha dicho qué cuenta en cada vista. Cuando esté definido, proponer dónde se elige el punto de vista y si se recuerda entre sesiones y pantallas, como el interruptor con/sin deuda del punto 11.

## Puntos aún sin definir (no implementar hasta que Pablo los cierre)

Estos puntos han surgido al repasar el documento. Pablo todavía no los ha decidido. Code **no debe asumir una respuesta ni implementarlos**, ni aplicarlos al histórico: solo debe tenerlos en cuenta para no cerrarse puertas en el diseño.

1. **Qué cuenta en cada punto de vista (punto 13).** Pablo ha dicho que se pueda elegir entre el punto de vista personal y el de la conjunta, pero falta definir qué entra en cada uno:
   - En la **vista personal**: ¿entran solo las cuentas personales, o también la parte del usuario de las cuentas conjuntas? Si entra una parte, ¿cuánto es: la mitad, o un porcentaje que indique el usuario?
   - En la **vista de conjunta**: ¿entran solo las cuentas conjuntas, enteras?
   - ¿Hay una vista que sume todo (personal y conjunta)?
2. **Deudas y activos conjuntos.** Una hipoteca o un piso pueden ser de los dos propietarios. Falta definir si las deudas y los activos también pueden ser personales o conjuntos, y cómo cuentan en cada punto de vista.

## Pendiente de definir

*(se irá completando según Pablo explique cada concepto)*
