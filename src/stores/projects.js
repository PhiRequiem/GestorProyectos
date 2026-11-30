import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  serverTimestamp,
  getDocsFromCache,
} from 'firebase/firestore'
import { db, auth, commit } from '@/firebase'

export const useProjectsStore = defineStore('projects', () => {
  const projects = ref([])
  const loading = ref(false)
  let unsubscribe = null
  // projectId -> todos[] for every live project (proposal / active / closing):
  // lets "Hoy" and the nav badges show project tasks with a due date
  const todosByProject = ref({})
  const todoUnsubs = new Map()

  function subscribe() {
    if (unsubscribe) return
    const uid = auth.currentUser?.uid
    if (!uid) return
    loading.value = true
    const q = query(
      collection(db, 'projects'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc')
    )
    unsubscribe = onSnapshot(
      q,
      (snap) => {
        projects.value = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
        loading.value = false
        _syncTodoListeners()
      },
      () => {
        loading.value = false
      }
    )
  }

  const isLive = (p) => p.status === 'pending' || p.status === 'active'

  function _syncTodoListeners() {
    const ids = new Set(projects.value.filter(isLive).map((p) => p.id))
    for (const [id, unsub] of todoUnsubs) {
      if (ids.has(id)) continue
      unsub()
      todoUnsubs.delete(id)
      const { [id]: _, ...rest } = todosByProject.value
      todosByProject.value = rest
    }
    for (const id of ids) {
      if (todoUnsubs.has(id)) continue
      todoUnsubs.set(id, subscribeSub(id, 'todos', (todos) => {
        todosByProject.value = { ...todosByProject.value, [id]: todos }
      }))
    }
  }

  /** Every todo of a live project, with the project attached. */
  const allTodos = computed(() =>
    projects.value.filter(isLive).flatMap((p) =>
      (todosByProject.value[p.id] ?? []).map((t) => ({ ...t, projectId: p.id, projectTitle: p.title }))
    )
  )

  function unsubscribeAll() {
    if (unsubscribe) {
      unsubscribe()
      unsubscribe = null
    }
    for (const unsub of todoUnsubs.values()) unsub()
    todoUnsubs.clear()
    todosByProject.value = {}
    projects.value = []
    loading.value = false
  }

  /** Creates a project and returns its id right away (works offline). */
  async function createProject(data) {
    const uid = auth.currentUser?.uid
    if (!uid) throw new Error('No autenticado')
    const ref_ = doc(collection(db, 'projects'))
    await commit(setDoc(ref_, {
      ...data,
      ownerId: uid,
      status: data.status || 'active',
      priority: data.priority || 'medium',
      notes: data.notes || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }))
    return ref_.id
  }

  async function updateProject(id, data) {
    await commit(updateDoc(doc(db, 'projects', id), {
      ...data,
      updatedAt: serverTimestamp(),
    }))
  }

  async function deleteProject(id) {
    await commit(deleteDoc(doc(db, 'projects', id)))
  }

  // --- Generic subcollection helpers ---
  function subscribeSub(projectId, sub, callback) {
    const q = query(collection(db, 'projects', projectId, sub), orderBy('createdAt', 'asc'))
    return onSnapshot(q, (snap) => {
      callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    }, () => callback([]))
  }

  async function addSub(projectId, sub, data) {
    const ref_ = doc(collection(db, 'projects', projectId, sub))
    await commit(setDoc(ref_, { ...data, createdAt: serverTimestamp() }))
    return ref_.id
  }

  // Counters are recalculated from the source (local cache includes pending writes)
  async function _syncCount(projectId, sub, field) {
    const snap = await getDocsFromCache(collection(db, 'projects', projectId, sub))
    await commit(updateDoc(doc(db, 'projects', projectId), {
      [field]: snap.size,
      updatedAt: serverTimestamp(),
    }))
  }

  async function _syncCollected(projectId) {
    const snap = await getDocsFromCache(collection(db, 'projects', projectId, 'milestones'))
    const milestonesCollected = snap.docs.reduce((sum, d) => {
      const m = d.data()
      return sum + (m.paid ? (m.amount || 0) : 0)
    }, 0)
    await commit(updateDoc(doc(db, 'projects', projectId), {
      milestonesCollected,
      updatedAt: serverTimestamp(),
    }))
  }

  // --- Todos ---
  const subscribeTodos = (projectId, cb) => subscribeSub(projectId, 'todos', cb)

  /** `input` is the text or { text, dueDate, priority } (see utils/quick.js). */
  async function addTodo(projectId, input) {
    const { text, dueDate = null, priority = null } = typeof input === 'string' ? { text: input } : input
    await addSub(projectId, 'todos', { text, dueDate, priority, completed: false })
    await _syncCount(projectId, 'todos', 'todosCount')
  }

  async function toggleTodo(projectId, todoId, completed) {
    await commit(updateDoc(doc(db, 'projects', projectId, 'todos', todoId), {
      completed,
      completedAt: completed ? new Date().toISOString() : null,
    }))
  }

  /** `data` is the new text or a partial { text, dueDate, priority }. */
  async function updateTodo(projectId, todoId, data) {
    const patch = typeof data === 'string' ? { text: data } : data
    await commit(updateDoc(doc(db, 'projects', projectId, 'todos', todoId), patch))
  }

  /** Undo a delete: writes the todo back with its original id and data. */
  async function restoreTodo(projectId, todo) {
    const { id, projectId: _p, projectTitle: _t, ...data } = todo
    await commit(setDoc(doc(db, 'projects', projectId, 'todos', id), data))
    await _syncCount(projectId, 'todos', 'todosCount')
  }

  async function deleteTodo(projectId, todoId) {
    await commit(deleteDoc(doc(db, 'projects', projectId, 'todos', todoId)))
    await _syncCount(projectId, 'todos', 'todosCount')
  }

  // --- Milestones ---
  const subscribeMilestones = (projectId, cb) => subscribeSub(projectId, 'milestones', cb)

  const milestoneData = (data) => ({
    isExtra: false,
    ...data,
    paid: !!data.paid,
    paidAt: data.paid ? new Date().toISOString() : null,
  })

  async function addMilestone(projectId, data) {
    const id = await addSub(projectId, 'milestones', milestoneData(data))
    if (data.paid) await _syncCollected(projectId)
    return id
  }

  /** Several at once (payment plan templates). Returns the new ids. */
  async function addMilestones(projectId, list) {
    const ids = await Promise.all(list.map((m) => addSub(projectId, 'milestones', milestoneData(m))))
    if (list.some((m) => m.paid)) await _syncCollected(projectId)
    return ids
  }

  async function updateMilestone(projectId, milestoneId, data) {
    await commit(updateDoc(doc(db, 'projects', projectId, 'milestones', milestoneId), data))
  }

  async function toggleMilestone(projectId, milestoneId, paid) {
    await commit(updateDoc(doc(db, 'projects', projectId, 'milestones', milestoneId), {
      paid,
      paidAt: paid ? new Date().toISOString() : null,
    }))
    await _syncCollected(projectId)
  }

  async function deleteMilestone(projectId, milestoneId) {
    await commit(deleteDoc(doc(db, 'projects', projectId, 'milestones', milestoneId)))
    await _syncCollected(projectId)
  }

  /** Undo a delete: writes the milestone back with its original id. */
  async function restoreMilestone(projectId, milestone) {
    const { id, ...data } = milestone
    await commit(setDoc(doc(db, 'projects', projectId, 'milestones', id), data))
    await _syncCollected(projectId)
  }

  // --- Documents ---
  const subscribeDocuments = (projectId, cb) => subscribeSub(projectId, 'documents', cb)

  async function addDocument(projectId, data) {
    await addSub(projectId, 'documents', data)
    await _syncCount(projectId, 'documents', 'docsCount')
  }

  async function deleteDocument(projectId, docId) {
    await commit(deleteDoc(doc(db, 'projects', projectId, 'documents', docId)))
    await _syncCount(projectId, 'documents', 'docsCount')
  }

  return {
    projects,
    loading,
    subscribe,
    unsubscribeAll,
    createProject,
    updateProject,
    deleteProject,
    subscribeTodos,
    addTodo,
    toggleTodo,
    updateTodo,
    deleteTodo,
    restoreTodo,
    todosByProject,
    allTodos,
    subscribeMilestones,
    addMilestone,
    addMilestones,
    updateMilestone,
    toggleMilestone,
    deleteMilestone,
    restoreMilestone,
    subscribeDocuments,
    addDocument,
    deleteDocument,
  }
})
