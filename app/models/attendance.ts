import { AttendanceSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import User from '#models/user'

export const ATTENDANCE_STATUSES = ['present', 'late', 'absent', 'remote'] as const
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number]

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  present: 'Présent',
  late: 'En retard',
  absent: 'Absent',
  remote: 'Télétravail',
}

export default class Attendance extends AttendanceSchema {
  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>

  get statusLabel(): string {
    return ATTENDANCE_STATUS_LABELS[this.status as AttendanceStatus] ?? this.status
  }
}
