---
title: Mejoras pendientes 10
description: Lista de cambios pedidos por Pablo tras publicar M-01..M-06 (tema oscuro, menú lateral). Se van apuntando aquí y se implementan y publican todos juntos cuando él lo indique.
---

# Mejoras pendientes — siguiente tanda

Cambios pedidos después de publicar M-01…M-06 (PR #1). **Estado: recogiendo.** No se
implementa ni se publica nada hasta que Pablo dé la orden; entonces se hace todo en la
rama `claude/mejoras-ui-2`, un único PR contra `main`, y se despliega.

| ID | Pantalla | Cambio | Prioridad | Estado |
|---|---|---|---|---|
| N-01 | Home e Informes | Invertir el orden del selector de ámbito: Todo · Conjunto · Personal | — | Pendiente |
| N-02 | Home | Mover el selector Sin deuda / Con deuda debajo del selector de ámbito y encima del desplegable de cuentas | — | Pendiente |
| N-03 | Movimientos | Revisar cómo se tratan los traspasos y los tipos de gasto/ingreso; Pablo no está conforme con el modelo actual | — | En espera de la explicación de Pablo |
| N-04 | Cuentas | Revisar el planteamiento de la pantalla de Cuentas | — | En espera de la explicación de Pablo |
| N-05 | Inversión | Revisar el planteamiento de la pantalla de Inversión | — | En espera de la explicación de Pablo |
| N-06 | Deuda | Revisar el planteamiento de la pantalla de Deuda | — | En espera de la explicación de Pablo |
| N-07 | Informes | Nuevo informe "¿Cómo va mi mes?": cuánto ha ingresado y cuánto ha gastado | — | En espera de la explicación de Pablo |
| N-08 | Informes | Informe igual que N-07 pero de meses pasados (nombre propuesto: "¿Cómo fue mi mes?") | — | En espera de la explicación de Pablo |
| N-09 | Informes | Informe igual que N-07 pero de meses futuros (nombre propuesto: "¿Cómo irá mi mes?") | — | En espera de la explicación de Pablo |

<!-- Detalle de cada cambio debajo, con una sección "## N-0X — título" por mejora. -->

## N-01 — Orden del selector Personal / Conjunto / Todo

Hoy el orden es **Personal · Conjunto · Todo** (`components/SelectorAmbito.tsx`, array
`OPCIONES`). Pablo lo quiere al revés: **Todo · Conjunto · Personal**.

- Es un componente compartido: el cambio se verá igual en Home y en Informes. Pablo confirma que lo quiere en las dos.
- Solo cambia el orden de los botones. El valor por defecto sigue siendo "Todo", que
  pasará a ser el primero.

## N-02 — Selector Sin deuda / Con deuda debajo del de ámbito (Home)

Hoy en `app/home/page.tsx` el selector Sin deuda / Con deuda está arriba a la derecha, en
la misma fila que el título "Home". Debe quedar en este orden:

1. Título "Home"
2. Selector de ámbito (Todo · Conjunto · Personal)
3. Selector Sin deuda / Con deuda
4. Desplegable de cuentas (`SelectorCuentas`, solo visible en "Todo")
5. Tarjeta de Patrimonio y el resto, sin cambios

Al hacerlo, comprobar que los enlaces siguen conservando el ámbito y las cuentas elegidas
en la URL (`restoQS`), y que en móvil los tres controles se apilan bien.

## N-03 — Movimientos: traspasos "sin categorizar" y modelo de gastos/ingresos

**Estado: en espera.** Pablo va a preparar una explicación de los tipos de gastos e
ingresos que tiene para decidir si se cambia cómo está planteada la app. No implementar
nada hasta tenerla.

Lo que hay hoy: un traspaso aparece en "Sin categorizar" cuando una de sus partes cuenta
como ingreso o gasto real en Informes (`traspasoNecesitaCategoria` en `lib/informes.ts`):

- las dos cuentas son de ámbitos distintos (personal ↔ conjunta), o
- la cuenta de enfrente está excluida de informes.

Se añadió porque el 2026-09-21 cinco reposiciones de la cuenta común (355 €) salían en
Informes como ingreso sin categoría.

Opciones comentadas (sin decidir):

- **A.** Categorizarlos solos (p. ej. "Aportación a cuenta común" / "Aportación de Pablo")
  para que dejen de salir como pendientes. Recomendada.
- **B.** Seguir pidiéndoles categoría, pero en un bloque aparte con una línea que explique
  por qué.
- **C.** No pedírsela nunca y agruparlos en Informes como "Traspasos".

Pablo también ha dicho que la pantalla de Movimientos en general no le gusta: recoger el
resto de cosas cuando las detalle.

## N-04 — Cuentas · N-05 — Inversión · N-06 — Deuda

**Estado: en espera.** Igual que N-03: Pablo va a explicar cómo tiene organizadas sus
cuentas, su inversión y su deuda para revisar si la app las plantea como a él le sirve.
No implementar nada hasta tener la explicación. Con ella, proponer qué cambiaría en cada
pantalla, y decidirlo con Pablo antes de apuntar los cambios como definitivos.

Recordatorio de decisiones ya tomadas (ver `CLAUDE.md`) que solo se reabren si Pablo lo
pide: el banco es texto libre en `cuentas.banco_nombre`, no hay ajuste ni reconciliación
de saldo, y la deuda es un modelo único y genérico (tabla `deudas`).

## N-07 — Informes: informe "¿Cómo va mi mes?"

**Estado: en espera.** Es un informe propio dentro de Informes, con el título
**"¿Cómo va mi mes?"**. Pablo quiere que le dé una imagen clara de su mes: cuánto
ha ingresado y cuánto ha gastado. Qué cuenta exactamente como ingreso y como gasto
depende de la explicación de tipos de gastos e ingresos que va a preparar (la misma que
N-03), así que se define con ella.

Puntos a aclarar entonces:

- Si los traspasos a la cuenta común, las aportaciones a inversión y las cuotas de deuda
  cuentan como gasto o van aparte.
- Si el mes es natural o de nómina a nómina (hoy lo decide la configuración).
- Cómo encaja con lo que ya hay: "Cómo va el mes" y la Regla 50/30/20 en Home, y los
  desgloses actuales de Informes. Evitar dos cifras distintas para lo mismo en pantallas
  diferentes.

## N-08 — Informe del pasado · N-09 — Informe del futuro

**Estado: en espera.** Dos informes con la misma forma que N-07 (ingresado y gastado),
pero:

- **N-08**, sobre un mes ya cerrado. Nombre propuesto: **"¿Cómo fue mi mes?"**. Habrá que
  poder elegir el mes.
- **N-09**, sobre un mes por venir, con lo previsto. Nombre propuesto: **"¿Cómo irá mi
  mes?"**.

Los nombres son una propuesta y Pablo tiene que confirmarlos. Los tres informes deben usar
exactamente los mismos criterios de qué es ingreso y qué es gasto, así que se definen
juntos con su explicación.

A tener en cuenta: hoy lo futuro vive en la sección Futuro (Previsión y Planificador) y
lo pasado en Informes (separación de la tanda 11: "Futuro proyecta, Informes mira
atrás"). Decidir con Pablo si N-09 va en Informes como ha pedido, en Futuro, o en los dos
sitios, y que salga de los mismos datos que Previsión para que no den cifras distintas.
