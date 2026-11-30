import { LeaveRequestSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import User from '#models/user'

export const LEAVE_TYPES = ['annual', 'sick', 'unpaid', 'other'] as const
export type LeaveType = (typeof LEAVE_TYPES)[number]

export const LEAVE_TYPE_LABELS: Record<LeaveType, string> = {
  annual: 'Congé annuel',
  sick: 'Congé maladie',
  unpaid: 'Sans solde',
  other: 'Autre',
}

export const LEAVE_STATUS_LABELS: Record<string, string> = {
  pending: 'En attente',
  approved: 'Approuvé',
  rejected: 'Refusé',
}

export default class LeaveRequest extends LeaveRequestSchema {
  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>

  @belongsTo(() => User, { foreignKey: 'approvedBy' })
  declare approver: BelongsTo<typeof User>

  get typeLabel(): string {
    return LEAVE_TYPE_LABELS[this.type as LeaveType] ?? this.type
  }

  get statusLabel(): string {
    return LEAVE_STATUS_LABELS[this.status] ?? this.status
  }
}
