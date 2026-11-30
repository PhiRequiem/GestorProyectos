# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev        # Dev server (Vite)
npm run build      # Production build → dist/
npm run preview    # Preview production build locally

# Deploy
npm run build && firebase deploy --only hosting:phiprojects
firebase deploy --only firestore:rules
```

No linter or test suite is configured.

## Stack

- **Vue 3** (Composition API, `<script setup>`) + **Vite 6**
- **Tailwind CSS 4** (configured via `@tailwindcss/vite` plugin, not PostCSS)
- **Pinia** for state management
- **Firebase 12**: Authentication (email/password only) + Firestore (with `persistentLocalCache` for offline support)
- **lucide-vue-next** for icons
- Path alias `@` → `src/`

## Architecture

### State / Data flow

All data lives in Firestore and is owned per-user (`ownerId == auth.uid`). The four Pinia stores map to Firestore collections:

| Store | Collection | Pattern |
|---|---|---|
| `auth.js` | — | Singleton `onAuthStateChanged` listener; `init()` is idempotent |
| `projects.js` | `projects/` | Real-time `onSnapshot` subscription; subcollections for `todos`, `milestones`, `documents` |
| `tasks.js` | `taskLists/` | Real-time subscription for lists; per-list `subscribeTasks(listId, cb)` returns unsubscribe fn |
| `settings.js` | `settings/app` | Single shared doc with `serviceTypes: [{value, label}]` |

Stores expose `subscribe()` / `unsubscribeAll()` methods. Components call `subscribe()` on mount and `unsubscribeAll()` on auth logout. Auth logout tears down all store subscriptions to prevent dangling listeners after sign-out.

`milestonesCollected` and `pendingCount` / `todosCount` / `docsCount` are **denormalized counters** kept in sync by the store after each mutation — never increment them locally, always recalculate from source. They are recalculated with `getDocsFromCache` (instant, no server reads, works offline). This is safe because every mutation happens in a component that holds a live listener on that subcollection; keep it that way.

### Routing (SPA: all view state lives in the URL)

Router lives in `src/router/index.js`. All authenticated routes are nested under `AppLayout`. Route guard in `beforeEach` awaits `authStore.init()` and sends unauthenticated users to `/login?next=…`.

| Route | View | URL state |
|---|---|---|
| `/` | `TodayView` — deadlines ≤7d, dated tasks from all lists, money to collect, proposals awaiting reply, quick capture | — |
| `/projects` | `ProjectsView` — pipeline table | `?view=proposal\|active\|closing\|urgent&q=&client=&grants=1` (`?new=1` opens the new-project modal) |
| `/projects/:id` | `ProjectDetailView` — the only project view (no drawer) | `?tab=payments\|notes\|docs` (mobile sections) |
| `/tasks` | `TasksView` | `?list=<id>` |
| `/archive`, `/settings` | Archive / Settings | — |

Filters are `computed` get/set wrappers over `route.query` using `router.replace`, so back/forward, reloads and links restore them. `meta.title` sets `document.title`.

### Component layout

```
AppLayout        — mounts once: Sidebar, BottomNav, CommandPalette, global ProjectModal (new),
                   Toast/Confirm, offline + "new version" banners, keyboard shortcuts
  Sidebar        — desktop nav with badges (useBadges), ⌘K search button, "Nuevo proyecto"
  BottomNav      — mobile nav: Hoy · Proyectos · (+ FAB → palette) · Tareas · Ajustes
  CommandPalette — ⌘K or /: search projects (incl. archive), navigate, create project or quick task
```

Shortcuts (ignored while typing or when a modal is open): `⌘K` or `/` opens the palette, `N` creates a project, `T` adds a quick task, and `G` then `H/P/T/A/S` navigates.

### PWA / offline

- `public/sw.js` is a hand-written service worker. Navigations are network-first with the cached `index.html` as fallback, `/assets/*` and `/icons/*` are cache-first, and only same-origin requests are handled (Firestore caches its own data). New versions wait until the user clicks "Actualizar" in the banner (`usePwa().applyUpdate()` → `SKIP_WAITING`). `VERSION` and the `PRECACHE` list (every hashed asset, so all views work offline after the first visit) are injected at build time by the `pwaBuild` plugin in `vite.config.js`; never edit them by hand.
- `usePwa()` exposes `online`, `updateReady`, `canInstall`, `installed` and `install()`. It's started in `main.js`.
- Inter is self-hosted (latin subset, `@fontsource-variable/inter`, declared in `style.css` and preloaded by `pwaBuild`); there are no requests to Google Fonts.
- Auth uses `initializeAuth` with no popup/redirect resolver (email/password only), which keeps the bundle smaller. Add `browserPopupRedirectResolver` if you ever add OAuth providers.
- **Every Firestore write goes through `commit()`** (`src/firebase/index.js`). It waits up to 1.5 s for the server ack and then resolves, because offline the ack never arrives but the local cache is already updated. Errors still toast. New docs use `doc(collection(...))` plus `setDoc` so the id is known immediately (`createProject` returns it).
- Notifications are requested only from a button (Today banner or Settings), are shown via `registration.showNotification` (required on Android), run at most once per day, and clicking one opens the project.

### Tasks store

There are two kinds of tasks, shown together wherever dates matter:

- **List tasks** (`taskLists/{id}/tasks`). `tasks.js` keeps a live listener on every list (`tasksByList`, `allTasks`).
- **Project tasks** (`projects/{id}/todos`, with optional `dueDate` / `priority`). `projects.js` keeps a live listener on the todos of every live project (`status` pending or active) in `todosByProject` / `allTodos`. `TodoList.vue` still subscribes on its own, so archived projects work too.

Today and the nav badges merge both kinds (only open tasks with a `dueDate`). Today can complete a task or push it to tomorrow.

**Quick capture parser**: `src/utils/quick.js` (`parseQuick`, `describeQuick`). Every "add task" input uses it: Today, the palette, task lists, project tasks, and inline text edits. It understands these at the end of the text:

- hoy · mañana · pasado mañana
- (el | este | próximo) lunes…domingo (except "de los lunes", which stays part of the name)
- en N días · la próxima semana · la semana que viene
- a leading or trailing `!` for high priority

Inputs show a live preview of what was understood. `quickAdd(text)` adds to `defaultList` (set in Settings, stored in localStorage), creates "Bandeja" if there are no lists, and returns `{ id, listId, listName, text, dueDate, priority }` so callers can offer undo.

### Shared UI utilities

- `useToast()` — module-level singleton (`toasts` ref shared across all callers). Call `success()`, `error()`, `info()`, or `undoable(message, undoFn)`, which shows a "Deshacer" button for 6 s. `ToastContainer` must be mounted once in `AppLayout`.
- **Undo over confirm**: reversible actions happen immediately and offer `undoable`. That covers stage changes, deleting tasks, todos and milestones, "Limpiar", moving a date, follow-ups and payment plans. Deletes are undone with `restoreTasks` / `restoreTodo` / `restoreMilestone`, which `setDoc` the same id and data back. Keep `confirm()` for what can't be undone cleanly: deleting a project or a list, or closing a project with money still pending.
- `DueChip.vue` — due-date chip (Hoy / Mañana / Viernes / 12 dic, colored by urgency) with an invisible native date input over it. Tapping it sets, changes or clears the date. Empty chips appear on row hover (always on touch).
- `useConfirm()` — promise-based confirm modal (replaces `window.confirm`). `ConfirmModal` must be mounted once; call `confirm(message, { danger })` and await the result.
- `useTheme()` — persists to `localStorage` and sets `data-theme` on `<html>`.
- `useNotifications()` — deadline notifications (opt-in, daily).
- `useUi()` — global palette / new-project modal state (`openPalette(mode)`, `openNewProject(titleOrProject)`). Passing a project opens the modal as "Duplicar": it copies kind, client, funder, amount and details, but not dates, stage or notes.
- `useBadges()` — urgent-project and due-task counts for navigation (both task kinds).

### Project status lifecycle

Firestore stores `status` + `waitingClose`; the UI only ever shows a single **stage** derived by `projectStage(p)` in `src/utils/project.js`:

| Data | Stage | Label |
|---|---|---|
| `status: pending` | `proposal` | Propuesta |
| `status: active` | `active` | En curso |
| `status: active` + `waitingClose` | `closing` | Por cerrar (entregado) |
| `status: archived` | `closed` | Cerrado |
| `status: not_approved` | `rejected` | No aprobada |

All stage transitions go through `ProjectActions.vue` (used by the detail page, the Archive and the "todo cobrado" callout in PaymentMilestones), which shows only the valid next steps for the current stage. Reactivating a `not_approved` proposal returns it to `pending`. `ProjectModal` sets the status only on create; after that, use the actions. ProjectsView shows proposal / active / closing (plus an "urgent" view); Archive shows closed / rejected.

Shared UI pieces: `ProjectNotes.vue` (debounced autosave notes) and `PaymentMilestones.vue` (finance summary plus milestones, takes the whole `project`).

Proposals awaiting a reply show their age on Today (days since `createdAt`, or since `followUpAt` once you log a follow-up there). They're highlighted at ≥14 days. The delivery date is editable in place on the detail page.

### Dates

Form dates are stored as `'YYYY-MM-DD'` strings, and other values may be Firestore Timestamps or ISO strings. Always go through `src/utils/dates.js` (`toDate`, `daysUntil`, `formatDate`, `toInputDate`, `urgencyClass`). Never call `new Date('YYYY-MM-DD')` directly: it parses as UTC and shows the previous day in America/Mexico_City.

### Grant applications

A project's kind is one of client / probono / personal / grant (`projectKind(p)`); the modal picks exactly one.

A grant application is a project with `isGrant: true` — not a separate collection. It reuses the full project lifecycle, milestones, todos, notes and `deliveryDate` (as deadline), plus two grant-only fields: `grantUrl` (call URL) and `funder` (granting body). Set/cleared in `ProjectModal.vue`; persisted via the usual `createProject`/`updateProject` spread (no store changes).

Grants are tracked **separately from client billing**: `billableActive` in `ProjectsView.vue` (and `isBillable()` everywhere) excludes `isGrant`, so grant amounts never enter revenue/collected/pending totals. ProjectsView shows them via a dedicated amber "Grant" tag, a `grantOnly` filter toggle (works across all status tabs), and a `liveGrants` finance line (total applied + count). CSV export includes Grant / URL / Organismo columns.

### Financial model

`totalAmount` = sum of all milestones (including `isExtra: true` ones). `milestonesCollected` = sum of paid milestones. "Extra charges" (`isExtra: true` milestones) add to the project total. Milestone amounts must not exceed total unless they are extras.

One-tap flows in `PaymentMilestones.vue`:

- **Plan de pagos** (only when there are no milestones): Pago único · 50/50 · 30/70. It creates unpaid milestones that split the agreed amount, and the last one takes the rounding remainder.
- **Registrar cobro de $X** (when money is owed and no milestone is left unpaid): adds a paid milestone for the pending amount.
- The add form can also create a milestone as already paid ("Ya lo cobré").

`addMilestone(s)` accept `paid: true` and set `paidAt`.

## Environment

Copy `.env.example` to `.env.local` and fill Firebase credentials. All vars are prefixed `VITE_FIREBASE_`.

## Firebase

- Firestore security rules are in `firestore.rules` — deploy separately with `firebase deploy --only firestore:rules`.
- `settings/app` is readable/writable by any authenticated user (intentional — single-user app).
- Subcollections (`todos`, `milestones`, `documents`, `tasks`) are protected by parent document ownership check via `get()`.
