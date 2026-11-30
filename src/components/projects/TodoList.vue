<template>
  <div class="todo-section">
    <div class="section-header">
      <h3>
        <ListTodo :size="16" />
        Tareas
      </h3>
      <span class="counter">{{ completed }}/{{ todos.length }}</span>
    </div>

    <div v-if="todos.length" class="progress-bar-wrap">
      <div class="progress-bar" :style="{ width: progressPct + '%' }"></div>
    </div>

    <p v-if="!todos.length" class="empty-state">
      <ListTodo :size="14" /> Sin tareas aún. Termina con «mañana» o «el viernes» para ponerles fecha: aparecen en Hoy.
    </p>

    <ul class="todo-list">
      <li v-for="todo in sortedTodos" :key="todo.id" class="todo-item" :class="{ done: todo.completed }">
        <button class="check-btn" :class="{ done: todo.completed }" :title="todo.completed ? 'Marcar pendiente' : 'Completar'" @click="toggle(todo)">
          <Check v-if="todo.completed" :size="11" />
        </button>
        <div class="todo-body">
          <span
            class="todo-text"
            :class="{ done: todo.completed }"
            :contenteditable="!todo.completed"
            @blur="e => saveEdit(todo, e)"
            @keydown.enter.prevent="e => e.target.blur()"
          >{{ todo.text }}</span>
          <span v-if="!todo.completed" class="todo-meta">
            <button
              v-if="todo.priority"
              class="prio-chip"
              :class="todo.priority"
              title="Cambiar prioridad"
              @click="cyclePriority(todo)"
            >{{ PRIORITY_LABEL[todo.priority] }}</button>
            <DueChip :model-value="todo.dueDate" @update:model-value="(v) => setDue(todo, v)" />
          </span>
        </div>
        <button class="del-btn" title="Eliminar" @click="remove(todo)">
          <X :size="13" />
        </button>
      </li>
    </ul>

    <form class="add-todo-form" @submit.prevent="addNew">
      <input v-model="newText" placeholder="Nueva tarea… (ej. «Enviar avance el viernes»)" enterkeyhint="done" />
      <button type="submit" :disabled="!parsed.text">
        <Plus :size="16" />
      </button>
    </form>
    <p v-if="preview" class="parse-preview">→ {{ preview }}</p>
  </div>
</template>

<script setup>
import { ref, computed, onUnmounted } from 'vue'
import { ListTodo, Check, X, Plus } from 'lucide-vue-next'
import DueChip from '@/components/ui/DueChip.vue'
import { useProjectsStore } from '@/stores/projects'
import { useToast } from '@/composables/useToast'
import { parseQuick, describeQuick } from '@/utils/quick'

const props = defineProps({
  projectId: { type: String, required: true },
})

const store = useProjectsStore()
const toast = useToast()
const todos = ref([])
const newText = ref('')

const PRIORITY_LABEL = { high: 'Alta', medium: 'Media', low: 'Baja' }
const NEXT_PRIORITY = { high: 'medium', medium: 'low', low: null }

const completed = computed(() => todos.value.filter((t) => t.completed).length)
const progressPct = computed(() =>
  todos.value.length ? Math.round((completed.value / todos.value.length) * 100) : 0
)
// Pending first (in the order they were added), done at the bottom
const sortedTodos = computed(() => [...todos.value].sort((a, b) => (a.completed === b.completed ? 0 : a.completed ? 1 : -1)))

const parsed = computed(() => parseQuick(newText.value))
const preview = computed(() => describeQuick(parsed.value))

const unsub = store.subscribeTodos(props.projectId, (data) => {
  todos.value = data
})
onUnmounted(() => unsub())

async function toggle(todo) {
  await store.toggleTodo(props.projectId, todo.id, !todo.completed)
}

async function remove(todo) {
  await store.deleteTodo(props.projectId, todo.id)
  toast.undoable('Tarea eliminada', () => store.restoreTodo(props.projectId, todo))
}

/** Editing the text also understands «mañana», «el viernes» and «!». */
async function saveEdit(todo, e) {
  const p = parseQuick(e.target.innerText)
  if (!p.text) {
    e.target.innerText = todo.text
    return
  }
  e.target.innerText = p.text
  const patch = {}
  if (p.text !== todo.text) patch.text = p.text
  if (p.dueDate) patch.dueDate = p.dueDate
  if (p.priority) patch.priority = p.priority
  if (Object.keys(patch).length) await store.updateTodo(props.projectId, todo.id, patch)
}

async function setDue(todo, dueDate) {
  await store.updateTodo(props.projectId, todo.id, { dueDate })
}

async function cyclePriority(todo) {
  await store.updateTodo(props.projectId, todo.id, { priority: NEXT_PRIORITY[todo.priority] ?? null })
}

async function addNew() {
  const p = parsed.value
  if (!p.text) return
  newText.value = ''
  await store.addTodo(props.projectId, p)
}
</script>

<style scoped>
.todo-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.section-header h3 {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0;
}

.counter {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-text-muted);
  background: var(--color-bg-elevated);
  padding: 2px 8px;
  border-radius: 99px;
}

.progress-bar-wrap {
  height: 4px;
  background: var(--color-border);
  border-radius: 2px;
  overflow: hidden;
}

.progress-bar {
  height: 100%;
  background: linear-gradient(90deg, var(--color-brand), var(--color-accent));
  border-radius: 2px;
  transition: width 0.4s ease;
}

.todo-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.todo-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 6px;
  transition: background 0.1s;
}

.todo-item:hover {
  background: var(--color-bg-elevated);
}

.todo-item:hover .del-btn {
  opacity: 1;
}

.check-btn {
  margin-top: 1px;
  width: 18px;
  height: 18px;
  border-radius: 4px;
  border: 1.5px solid var(--color-border-light);
  background: transparent;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: all 0.15s;
  color: white;
}

.check-btn.done {
  background: var(--color-brand);
  border-color: var(--color-brand);
}

.todo-body {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: baseline;
  gap: 6px;
  flex-wrap: wrap;
}

.todo-meta {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

/* Empty date chip only shows on hover (always on touch) */
.todo-item .due-chip.empty { opacity: 0; transition: opacity 0.15s; }
.todo-item:hover .due-chip.empty,
.todo-item .due-chip.empty:focus-within { opacity: 0.75; }

.prio-chip {
  padding: 1px 6px;
  border-radius: 5px;
  border: none;
  font-size: 0.65rem;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  line-height: 1.5;
}
.prio-chip.high { background: color-mix(in srgb, var(--color-priority-high) 15%, transparent); color: var(--color-priority-high); }
.prio-chip.medium { background: color-mix(in srgb, var(--color-priority-medium) 15%, transparent); color: var(--color-priority-medium); }
.prio-chip.low { background: color-mix(in srgb, var(--color-priority-low) 15%, transparent); color: var(--color-priority-low); }

.parse-preview {
  margin: -6px 0 0;
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--color-brand-light);
}

.todo-text {
  min-width: 40px;
  font-size: 0.875rem;
  color: var(--color-text-primary);
  transition: all 0.15s;
  outline: none;
  border-radius: 4px;
  padding: 1px 3px;
  cursor: text;
}

.todo-text:not(.done):focus {
  background: var(--color-bg-elevated);
  box-shadow: 0 0 0 2px var(--color-brand);
}

.todo-text.done {
  text-decoration: line-through;
  color: var(--color-text-muted);
  cursor: default;
  pointer-events: none;
}

.empty-state {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8rem;
  color: var(--color-text-muted);
  font-style: italic;
  margin: 0;
  padding: 4px 0;
}

.del-btn {
  background: transparent;
  border: none;
  color: var(--color-text-muted);
  cursor: pointer;
  padding: 2px;
  border-radius: 4px;
  display: flex;
  opacity: 0;
  transition: all 0.15s;
}

.del-btn:hover {
  color: var(--color-rejected);
}

.add-todo-form {
  display: flex;
  gap: 6px;
}

.add-todo-form input {
  flex: 1;
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  color: var(--color-text-primary);
  padding: 7px 12px;
  font-size: 0.8rem;
  font-family: inherit;
  outline: none;
  transition: border-color 0.15s;
}

.add-todo-form input:focus {
  border-color: var(--color-brand);
}

.add-todo-form button {
  background: var(--color-brand);
  border: none;
  border-radius: 8px;
  color: white;
  padding: 7px 10px;
  cursor: pointer;
  display: flex;
  align-items: center;
  transition: background 0.15s;
}

.add-todo-form button:hover:not(:disabled) {
  background: var(--color-brand-dark);
}

.add-todo-form button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

/* Touch screens have no hover: keep delete visible */
@media (hover: none) {
  .del-btn { opacity: 0.6 !important; }
  .todo-item .due-chip.empty { opacity: 0.5; }
}
</style>
