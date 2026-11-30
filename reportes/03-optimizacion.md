# 03 · Optimización (2026-11-30)

## Qué cambió

| Área | Antes | Ahora |
|---|---|---|
| Firebase | Un bloque de 557 kB (133 kB gzip) | Auth 131 kB y Firestore 393 kB separados (126 kB gzip en total). Se quitó de Auth el código de login con Google y otros proveedores que la app no usa |
| Contadores (tareas pendientes, pagos cobrados, número de documentos) | Cada cambio releía la colección completa del servidor: lecturas cobradas, latencia y espera de unos 10 s sin red | Se calculan desde la caché local: instantáneo, sin lecturas y funciona sin red |
| Fuente Inter | Se pedía a Google Fonts (bloquea el primer render, no funciona sin red y le avisa a Google cada visita) | Incluida en la app (subconjunto latino, 48 kB) y precargada |
| Uso sin conexión | Solo funcionaban sin red las pantallas ya visitadas | Al instalarse, el service worker guarda toda la app (42 archivos) y cualquier pantalla abre sin red |
| Versión del service worker | `VERSION` se subía a mano | Se calcula en cada build: cada deploy limpia la caché vieja solo |
| Formulario de proyecto | Venía en la carga inicial | Se carga la primera vez que lo abres |

## Archivos

- `vite.config.js`: plugin `pwaBuild` (lista de precache, versión y precarga de la fuente) y bloques de Firebase separados.
- `public/sw.js`: marcadores `__BUILD_VERSION__` y `__PRECACHE__`.
- `src/firebase/index.js`: `initializeAuth` en lugar de `getAuth`.
- `src/stores/projects.js`, `src/stores/tasks.js`: `getDocsFromCache`.
- `src/style.css`, `index.html`: fuente propia, sin Google Fonts.
- `AppLayout.vue`, `ProjectDetailView.vue`: `ProjectModal` cargado bajo demanda.

## Verificación

- `npm run build` pasa sin advertencias.
- Los 42 archivos de precache existen en `dist/` y `sw.js` es JavaScript válido.
- `vite preview` responde 200 en `/`, `sw.js`, la fuente y las rutas internas.

## Pendiente

- Desplegar: `npm run build && firebase deploy --only hosting:phiprojects`.
- Probar el inicio de sesión en producción (cambió la inicialización de Auth). La sesión guardada se conserva porque usa el mismo almacenamiento.
