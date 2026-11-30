import vine from '@vinejs/vine'
import { ATTENDANCE_STATUSES } from '#models/attendance'

export const attendanceValidator = vine.create({
  userId: vine.number().positive().withoutDecimals(),
  workDate: vine.string().trim(),
  checkIn: vine
    .string()
    .trim()
    .regex(/^\d{2}:\d{2}$/)
    .nullable()
    .optional(),
  checkOut: vine
    .string()
    .trim()
    .regex(/^\d{2}:\d{2}$/)
    .nullable()
    .optional(),
  status: vine.enum(ATTENDANCE_STATUSES),
  notes: vine.string().trim().maxLength(500).nullable().optional(),
})
