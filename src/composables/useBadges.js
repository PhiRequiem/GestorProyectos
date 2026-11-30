import { computed } from 'vue'
import { useProjectsStore } from '@/stores/projects'
import { useTasksStore } from '@/stores/tasks'
import { projectStage } from '@/utils/project'
import { daysUntil } from '@/utils/dates'

/** Counts shown on navigation items: what needs attention today. */
export function useBadges() {
  const projects = useProjectsStore()
  const tasks = useTasksStore()

  const urgent = computed(() =>
    projects.projects.filter((p) => {
      const s = projectStage(p)
      if (s !== 'active' && s !== 'proposal') return false
      const d = daysUntil(p.deliveryDate)
      return d !== null && d <= 3
    }).length
  )

  // Task-list tasks and project tasks due today or overdue
  const isDue = (t) => !t.completed && t.dueDate && daysUntil(t.dueDate) <= 0
  const tasksDue = computed(() =>
    tasks.allTasks.filter(isDue).length + projects.allTodos.filter(isDue).length
  )

  const today = computed(() => urgent.value + tasksDue.value)

  return { urgent, tasksDue, today }
}
