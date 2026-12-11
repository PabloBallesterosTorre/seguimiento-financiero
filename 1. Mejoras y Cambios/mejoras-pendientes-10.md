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
