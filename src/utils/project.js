// Single source of truth for how a project's lifecycle is presented.
// Firestore keeps `status` + `waitingClose`; the UI shows one "stage".

export const STAGES = {
  proposal: { label: 'Propuesta', color: 'var(--color-pending)' },
  active: { label: 'En curso', color: 'var(--color-active)' },
  closing: { label: 'Por cerrar', color: '#06b6d4' },
  closed: { label: 'Cerrado', color: 'var(--color-archived)' },
  rejected: { label: 'No aprobada', color: 'var(--color-rejected)' },
}

export function projectStage(p) {
  if (!p) return 'active'
  switch (p.status) {
    case 'pending': return 'proposal'
    case 'archived': return 'closed'
    case 'not_approved': return 'rejected'
    default: return p.waitingClose ? 'closing' : 'active'
  }
}

export const stageLabel = (stage) => STAGES[stage]?.label ?? stage

/** 'client' | 'probono' | 'personal' | 'grant' */
export function projectKind(p) {
  if (p?.isGrant) return 'grant'
  if (p?.probono) return 'probono'
  if (p?.isPersonal) return 'personal'
  return 'client'
}

/** Pro bono and personal projects carry no billing. */
export const isUnpaid = (p) => !!(p?.probono || p?.isPersonal) && !p?.isGrant

/** Counts toward client revenue (excludes pro bono, personal and grants). */
export const isBillable = (p) => !p?.probono && !p?.isPersonal && !p?.isGrant

export const collectedOf = (p) => (p?.advanceAmount || 0) + (p?.milestonesCollected || 0)
export const pendingOf = (p) => Math.max(0, (p?.totalAmount || 0) - collectedOf(p))

/** Name shown in the "client" slot: grants fall back to the funder. */
export const displayClient = (p) => p?.client || (p?.isGrant ? p?.funder : '') || ''

export const money = (n) => '$' + (n || 0).toLocaleString()
