# PhiProjects como app (PWA) + simplificación de flujos

Fecha: 2026-11-29 · Sigue a `01-simplificacion-flujos.md`

## Diagnóstico
- **No es instalable de verdad:** hay `manifest.json`, pero no hay service worker ni íconos PNG (Android e iOS los piden). Sin conexión, la app no abre.
- **Botón atrás roto en móvil:** el panel lateral (drawer) no tiene URL, así que "atrás" sale del Dashboard en lugar de cerrar el panel. Además, ver un proyecto tiene dos caminos: el drawer y la página de detalle.
- **Sin conexión, todo se congela:** cada guardado espera la confirmación del servidor. Firestore guarda localmente al instante, pero los botones se quedan cargando.
- **No hay una pantalla de "qué hago hoy":** el Dashboard es una tabla. Las tareas con fecha viven en otra vista y nunca se cruzan con las entregas.
- **Crear cosas cuesta:** cada pantalla tiene su propio botón y no hay atajos. Para anotar una tarea rápida hay que ir a Tareas, elegir la lista y escribir.
- **En móvil no se puede cerrar sesión.** Los tipos de servicio solo se pueden agregar, no borrar.
- **El permiso de notificaciones se pide solo** al cargar, cosa que los navegadores penalizan.

## Plan (implementado)

### 1. App instalable y sin conexión
- Se agregan el service worker `public/sw.js` y los íconos PNG 192/512, la versión maskable y el apple-touch-icon.
- El service worker guarda la app para que abra sin red y se actualiza con un aviso "Nueva versión → Actualizar".
- Se agregan un aviso de "Sin conexión: los cambios se guardan y se sincronizan al volver" y un botón "Instalar app" en Ajustes.
- Las escrituras a Firestore ya no esperan al servidor más de 1.5 s (`commit()`). Si el servidor rechaza un cambio, aparece un aviso.

### 2. Navegación de app (todo con URL)
| Ruta | Pantalla |
|---|---|
| `/` | **Hoy**: qué requiere atención |
| `/projects?view=…` | **Proyectos**: pipeline; la vista y la búsqueda viven en la URL |
| `/projects/:id?tab=…` | **Proyecto**: una sola vista, con pestañas en móvil |
| `/tasks` | Tareas |
| `/archive` | Archivo |
| `/settings` | **Ajustes** (nuevo) |

- Se elimina el drawer: hay **una sola forma de ver un proyecto**, y el botón atrás funciona.
- El título de la pestaña cambia según la pantalla, y al volver se restaura el scroll.

### 3. Crear y buscar desde cualquier lado
- **Paleta global** (⌘K / Ctrl+K o `/`): busca proyectos, incluido el archivo, y lleva a cualquier pantalla.
- **Captura rápida:** escribe "llamar a X mañana" y elige "Crear tarea". Va a tu lista predeterminada y entiende "hoy" y "mañana".
- Atajos: `N` crea un proyecto y `T` abre la paleta para una tarea.
- Botón **+** flotante en móvil.
- Al crear un proyecto se abre directamente su página.

### 4. Hoy
- **Entregas y deadlines:** lo vencido, lo de hoy y lo de los próximos 7 días.
- **Tareas con fecha** de todas las listas, que se pueden completar desde aquí.
- **Por cobrar:** proyectos entregados con saldo pendiente.
- **Propuestas sin respuesta**, con los días de espera para dar seguimiento.
- Resumen del dinero.

### 5. Formularios más cortos
- Nuevo proyecto: solo lo esencial (tipo, título, cliente, monto, fecha). Prioridad, servicio, inicio y notas van en "Más detalles".

### 6. Ajustes
- Tema, tipos de servicio (agregar y borrar), lista predeterminada para tareas rápidas, avisos de entregas (se activan con un botón), instalar la app y cerrar sesión.
