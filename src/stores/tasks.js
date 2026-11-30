import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import {
  collection, doc, setDoc, updateDoc, deleteDoc,
  onSnapshot, query, where, orderBy, serverTimestamp, getDocsFromCache,
} from 'firebase/firestore'
import { db, auth, commit } from '@/firebase'
import { parseQuick } from '@/utils/quick'

const DEFAULT_LIST_KEY = 'defaultTaskList'
const INBOX_NAME = 'Bandeja'

export const useTasksStore = defineStore('tasks', () => {
  const lists = ref([])
  // listId -> tasks[]  (live, every list) — powers "Hoy" and quick capture
  const tasksByList = ref({})
  const defaultListId = ref(localStorage.getItem(DEFAULT_LIST_KEY) || '')
  let unsubLists = null
  const taskUnsubs = new Map()

  function subscribeLists() {
    if (unsubLists) return
    const uid = auth.currentUser?.uid
    if (!uid) return
    const q = query(collection(db, 'taskLists'), where('ownerId', '==', uid))
    unsubLists = onSnapshot(q, (snap) => {
      lists.value = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.createdAt?.seconds ?? Infinity) - (b.createdAt?.seconds ?? Infinity))
      _syncTaskListeners()
    }, () => {})
  }

  function _syncTaskListeners() {
    const ids = new Set(lists.value.map((l) => l.id))
    for (const [id, unsub] of taskUnsubs) {
      if (!ids.has(id)) {
        unsub()
        taskUnsubs.delete(id)
        const { [id]: _, ...rest } = tasksByList.value
        tasksByList.value = rest
      }
    }
    for (const id of ids) {
      if (taskUnsubs.has(id)) continue
      taskUnsubs.set(id, subscribeTasks(id, (tasks) => {
        tasksByList.value = { ...tasksByList.value, [id]: tasks }
      }))
    }
  }

  function unsubscribeAll() {
    if (unsubLists) { unsubLists(); unsubLists = null }
    for (const unsub of taskUnsubs.values()) unsub()
    taskUnsubs.clear()
    lists.value = []
    tasksByList.value = {}
  }

  /** Every task with its list info attached. */
  const allTasks = computed(() =>
    lists.value.flatMap((l) =>
      (tasksByList.value[l.id] ?? []).map((t) => ({ ...t, listId: l.id, listName: l.name, listColor: l.color }))
    )
  )

  const defaultList = computed(() =>
    lists.value.find((l) => l.id === defaultListId.value) ?? lists.value[0] ?? null
  )

  function setDefaultList(id) {
    defaultListId.value = id
    localStorage.setItem(DEFAULT_LIST_KEY, id)
  }

  async function createList(name, color = '#6366f1') {
    const uid = auth.currentUser?.uid
    if (!uid) return null
    const ref_ = doc(collection(db, 'taskLists'))
    await commit(setDoc(ref_, { name, color, ownerId: uid, pendingCount: 0, createdAt: serverTimestamp() }))
    return ref_.id
  }

  async function updateList(listId, data) {
    await commit(updateDoc(doc(db, 'taskLists', listId), data))
  }

  async function deleteList(listId) {
    await commit(deleteDoc(doc(db, 'taskLists', listId)))
    if (defaultListId.value === listId) setDefaultList('')
  }

  // --- Tasks within a list ---
  function subscribeTasks(listId, callback) {
    const q = query(collection(db, 'taskLists', listId, 'tasks'), orderBy('createdAt', 'asc'))
    return onSnapshot(q, (snap) => {
      callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    }, () => callback([]))
  }

  async function _syncPendingCount(listId) {
    const snap = await getDocsFromCache(collection(db, 'taskLists', listId, 'tasks'))
    const pending = snap.docs.filter((d) => !d.data().completed).length
    await commit(updateDoc(doc(db, 'taskLists', listId), { pendingCount: pending }))
  }

  /** Deletes the completed tasks and returns them (for undo). */
  async function clearCompletedTasks(listId) {
    const snap = await getDocsFromCache(collection(db, 'taskLists', listId, 'tasks'))
    const completed = snap.docs.filter((d) => d.data().completed)
    await Promise.all(completed.map((d) => commit(deleteDoc(doc(db, 'taskLists', listId, 'tasks', d.id)))))
    await _syncPendingCount(listId)
    return completed.map((d) => ({ id: d.id, ...d.data() }))
  }

  async function addTask(listId, { text, priority = null, dueDate = null }) {
    const ref_ = doc(collection(db, 'taskLists', listId, 'tasks'))
    await commit(setDoc(ref_, { text, priority, dueDate, completed: false, createdAt: serverTimestamp() }))
    await _syncPendingCount(listId)
    return ref_.id
  }

  async function toggleTask(listId, taskId, completed) {
    await commit(updateDoc(doc(db, 'taskLists', listId, 'tasks', taskId), {
      completed,
      completedAt: completed ? new Date().toISOString() : null,
    }))
    await _syncPendingCount(listId)
  }

  async function deleteTask(listId, taskId) {
    await commit(deleteDoc(doc(db, 'taskLists', listId, 'tasks', taskId)))
    await _syncPendingCount(listId)
  }

  async function updateTask(listId, taskId, data) {
    await commit(updateDoc(doc(db, 'taskLists', listId, 'tasks', taskId), data))
  }

  /** Undo a delete / "Limpiar": writes the tasks back with their original ids. */
  async function restoreTasks(listId, list) {
    await Promise.all(list.map(({ id, listId: _l, listName: _n, listColor: _c, ...data }) =>
      commit(setDoc(doc(db, 'taskLists', listId, 'tasks', id), data))
    ))
    await _syncPendingCount(listId)
  }

  /**
   * Quick capture: "Llamar a Ana el viernes" → task due Friday in the default list.
   * Parsing rules live in utils/quick.js. Creates a "Bandeja" list if the user has
   * none. Returns { id, listId, listName, text, dueDate, priority } or null.
   */
  async function quickAdd(raw) {
    const parsed = parseQuick(raw)
    if (!parsed.text) return null
    let list = defaultList.value
    if (!list) {
      const id = await createList(INBOX_NAME, '#6366f1')
      list = { id, name: INBOX_NAME }
      setDefaultList(id)
    }
    const id = await addTask(list.id, parsed)
    return { id, listId: list.id, listName: list.name, ...parsed }
  }

  return {
    lists, tasksByList, allTasks, defaultList, defaultListId,
    subscribeLists, unsubscribeAll, setDefaultList,
    createList, updateList, deleteList,
    subscribeTasks, addTask, toggleTask, deleteTask, updateTask, clearCompletedTasks, restoreTasks,
    quickAdd,
  }
})

// Kept for older imports; the parser lives in utils/quick.js
export { parseQuick as parseQuickTask }
