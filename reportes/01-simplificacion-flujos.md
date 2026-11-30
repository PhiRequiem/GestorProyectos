# Simplificación de flujos — PhiProjects

Fecha: 2026-11-29

## Diagnóstico

### Qué confunde
1. **El ciclo de vida tiene dos ejes mezclados.** `status` (pending / active / not_approved / archived) más un booleano aparte, `waitingClose`. En la interfaz esto se nombra de formas que se pisan: "En espera" (propuesta sin aprobar), "En espera de cierre", "Pend. cierre" y "Pendiente" (dinero por cobrar).
2. **Hay demasiadas maneras de cerrar un proyecto.** "Archivar", "Marcar terminado" y luego "Cerrar proyecto", y un botón llamado "En espera de cierre" que en realidad *quita* esa marca. El drawer y la página de detalle tienen botones distintos.
3. **Una propuesta rechazada aparece en dos lugares** (pestaña "No aprobado" del Dashboard y pestaña del Archivo). Para marcarla como rechazada hay que entrar a Editar y cambiar el select.
4. **Las notas se editan en tres lugares, con tres comportamientos distintos:** en el modal ("Notas iniciales"), con lápiz y guardar en el detalle, y con guardado al salir del campo en el drawer.
5. **Drawer y detalle no muestran lo mismo:** el drawer no tiene pagos, y ahí es justo donde se registra un cobro rápido.
6. **En el detalle, finanzas e hitos de pago son dos tarjetas separadas**, y la fecha de entrega se muestra dos veces.
7. **Tipo de proyecto:** "Pro bono" y "Personal" se ven como radios y "Grant" como un checkbox aparte. Al hacer clic directamente en el radio no se cambia nada (bug de `@click.stop`).
8. **Tarjetas del Dashboard:** "Valor total activo" repite lo que ya dice la barra de finanzas. La tarjeta "Urgentes (< 7 días)" en realidad cuenta los de ≤ 3 días.

### Bugs encontrados
- **Fechas un día antes (crítico).** Las fechas se guardan como `YYYY-MM-DD` y `new Date()` las lee como UTC. En CDMX, una entrega del 1 dic se muestra como "30 nov" y los días restantes quedan corridos. Afecta al Dashboard, el detalle, las tareas y las notificaciones.
- **Editar un proyecto borra el adelanto heredado:** el modal manda `advanceAmount: 0` en cada guardado.
- **El Archivo cuenta los grants como facturado** en el resumen anual (y los personales aparecen como $0).
- **Al reactivar desde el Archivo no se limpia `waitingClose`.** Una propuesta rechazada se reactiva directo como "Activo" en vez de volver a propuesta.
- **El modal de edición muestra un select de estado vacío** cuando el proyecto está archivado.
- **Los proyectos ya entregados (por cerrar) siguen contando como urgentes** y siguen generando notificaciones de vencimiento.

## Plan (implementado)

### 1. Un solo pipeline con nombres claros
| Dato (sin cambios en Firestore) | Etapa en la interfaz |
|---|---|
| `status: pending` | **Propuesta** |
| `status: active` | **En curso** |
| `status: active` + `waitingClose` | **Por cerrar** (entregado, falta cobrar o cerrar) |
| `status: archived` | **Cerrado** |
| `status: not_approved` | **No aprobada** |

- Nuevo `src/utils/project.js` con `projectStage(p)` y las etiquetas. `StatusBadge` recibe el proyecto y muestra la etapa.
- Nuevo componente **`ProjectActions`**, que se usa tanto en el drawer como en el detalle. Muestra solo la acción siguiente que tiene sentido:
  - Propuesta → **Aprobar** · No aprobada
  - En curso → **Marcar entregado** · Cerrar
  - Por cerrar → **Cerrar proyecto** · Reabrir
  - Cerrado / No aprobada → **Reactivar** (una propuesta rechazada vuelve a Propuesta)
- Si al cerrar queda saldo por cobrar, la confirmación lo avisa.

### 2. Dashboard
- Las pestañas ahora son **Propuestas · En curso · Por cerrar**. "No aprobada" vive solo en el Archivo.
- Las cuatro tarjetas son las mismas etapas más "Urgentes (≤ 3 días)", y **cada tarjeta filtra la tabla** al hacer clic. "Urgentes" ya no incluye los entregados.
- La barra de finanzas queda como único lugar del dinero: total activo, cobrado, por cobrar, pro bono y grants.
- Se quitó el badge duplicado "Pend. cierre": ahora lo muestra la etapa.

### 3. Proyecto: una sola forma de hacer cada cosa
- Nuevo **`ProjectNotes`**: guarda solo mientras escribes y se usa igual en el drawer y en el detalle.
- En el detalle, **una tarjeta de Pagos** (resumen más hitos). Si el proyecto es pro bono o personal, dice "Sin cobro".
- La franja de fechas muestra inicio y entrega una sola vez, y solo cuando la fecha importa (propuesta o en curso).
- El drawer suma una pestaña **Pagos** para marcar cobros sin salir del Dashboard.

### 4. Modal de proyecto
- Tipo como **un solo selector**: Cliente · Pro bono · Personal · Grant.
- En los grants, el campo principal es "Organismo / Fundación". En la tabla, si el proyecto no tiene cliente, se muestra el organismo.
- El estado se elige solo al crear (Propuesta o En curso). Después, la etapa se cambia con las acciones.
- Las notas solo aparecen al crear; después se editan en el proyecto.
- Ya no se pisa `advanceAmount`.

### 5. Archivo
- Pestañas **Cerrados · No aprobadas**, con buscador.
- El resumen anual excluye grants y personales del facturado y muestra cuántos grants ganados hubo.

### 6. Fechas
- Nuevo `src/utils/dates.js` (`toDate`, `daysUntil`, `formatDate`, `toInputDate`) que lee `YYYY-MM-DD` como fecha local. Lo usan todas las vistas, las tareas y las notificaciones.

## Fuera de alcance (ideas a futuro)
- Una vista unificada de "Pendientes de hoy" que junte las tareas de proyectos con las listas de Tareas. Requiere una consulta `collectionGroup`, un índice y cambios en las reglas.
- Migrar los adelantos heredados (`advanceAmount`) a hitos de pago.
