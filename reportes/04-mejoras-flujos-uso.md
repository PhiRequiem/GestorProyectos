# 04 · Mejoras y flujos de uso más simples (2026-11-30)

## Diagnóstico

| Flujo | Fricción |
|---|---|
| Cobrar | Para registrar un pago había que crear un hito y luego marcarlo: dos pasos y escribir el monto a mano |
| Tareas | Había dos tipos de tareas y las de proyecto no tenían fecha, así que nunca aparecían en Hoy |
| Fechas | La fecha de una tarea no se podía cambiar después de crearla |
| Captura | Solo entendía «hoy» y «mañana» |
| Cambios de etapa y borrados | Diálogos de «¿Seguro?» para acciones que se pueden revertir |
| Prórrogas | Mover una fecha de entrega exigía abrir el formulario completo |
| Proyectos recurrentes | Había que capturar otra vez cliente, monto y servicio |
| Seguimiento de propuestas | Se veía la antigüedad, pero no se podía anotar el seguimiento |
| Tareas en el celular | Dos pestañas (Listas / Tareas): un toque extra para ver las tareas |

## Qué cambió

### Cobros en un toque (Pagos)
- **Plan de pagos** cuando el proyecto no tiene hitos: Pago único · 50/50 · 30/70. Crea los hitos con el monto ya dividido.
- **«Registrar cobro de $X»** cuando se debe dinero y no quedan hitos sin cobrar: registra lo pendiente en un toque.
- El formulario de hitos queda plegado y ahora permite marcar el hito como «Ya lo cobré» o como «Cargo extra».

### Una sola agenda
- Las tareas de proyecto aceptan fecha y prioridad.
- **Hoy** junta las tareas con fecha de tus listas y de tus proyectos, y cada tarea enlaza a su origen.
- Las tareas vencidas o de hoy tienen un botón **«Mañana»** para posponerlas en un toque.
- Los contadores del menú también cuentan las tareas de proyecto.

### Fechas en lenguaje natural (en todas las capturas)
- La captura entiende «hoy», «mañana», «pasado mañana», «el viernes», «este sábado», «en 3 días», «la próxima semana» y «la semana que viene». Con «!» al inicio o al final, la tarea queda en prioridad alta.
- No confunde nombres como «Junta de los lunes».
- Funciona en Hoy, la paleta, las listas, las tareas de proyecto y al **editar el texto** de una tarea.
- Debajo del campo aparece lo que entendió, por ejemplo «→ Bandeja · Viernes · prioridad alta».
- Cada tarea tiene un **chip de fecha** que la pone, la cambia o la quita en un toque, y la prioridad cambia al tocarla.

### Deshacer en vez de confirmar
- Los cambios de etapa, borrar tareas, tareas de proyecto o hitos, «Limpiar completadas», mover fechas, anotar seguimientos, aplicar planes de pago y capturar tareas se hacen al instante, con **«Deshacer»** en el aviso.
- Siguen pidiendo confirmación borrar un proyecto o una lista y cerrar un proyecto con dinero pendiente.
- En el celular los avisos aparecen arriba de la barra inferior, no encima.

### Proyectos
- **Duplicar**: crea un proyecto nuevo con el mismo tipo, cliente, organismo, monto, prioridad y servicio, sin fechas ni notas.
- **Fecha de entrega editable** en el detalle: tocas la fecha y eliges otra (con «Deshacer»).
- El cliente y el organismo **se autocompletan** con los que ya usaste, para evitar duplicados por errores de escritura que rompen el filtro por cliente.
- **Seguimiento de propuestas** desde Hoy: un toque anota el seguimiento y reinicia el contador de días.

### Tareas en el celular
- Las listas son chips arriba y las tareas se ven de inmediato. El chip «Listas» abre el panel para crear, renombrar o borrar listas.
- La lista que recibe las tareas rápidas está marcada como «rápidas».

## Archivos

- **Nuevos:**
  - `src/utils/quick.js`
  - `src/components/ui/DueChip.vue`
- **Utilidades y stores:**
  - `src/utils/dates.js` (`inDays`, `dueLabel`, `dueTone`)
  - `src/composables/useToast.js` (`undoable`)
  - `src/components/ui/ToastContainer.vue`
  - `src/stores/projects.js`: tareas de proyecto en vivo, fecha y prioridad, cobros pagados y `restore*`.
  - `src/stores/tasks.js`: el intérprete compartido, `restoreTasks` y `quickAdd` con detalle.
  - `src/composables/useUi.js` (plantilla para duplicar)
  - `src/composables/useBadges.js`
- **Vistas y componentes:**
  - `TodayView.vue`, `TasksView.vue`, `ProjectDetailView.vue`
  - `TodoList.vue`, `PaymentMilestones.vue`, `ProjectActions.vue`, `ProjectModal.vue`
  - `CommandPalette.vue`, `AppLayout.vue`

No cambian las reglas de Firestore: solo validan que seas el dueño, así que aceptan los campos nuevos (`dueDate` y `priority` en tareas de proyecto, `followUpAt` y `paidAt`).

## Verificación

- `npm run build` pasa.
- La revisión de plantillas pasa en los 23 componentes.
- El intérprete pasa 24 casos con la zona horaria America/Mexico_City.

## Estado final (2026-11-30)

- Commit `2a55494` en `main`, subido a GitHub y desplegado en https://phiprojects.web.app.
- Pendientes (en Recordatorios → Exchange → lista «PhiProjects»):
  1. Probar los flujos nuevos con datos reales.
  2. Correr la revisión de código profunda (`/code-review max`). Se cortó dos veces por límite de uso y no alcanzó a reportar.
