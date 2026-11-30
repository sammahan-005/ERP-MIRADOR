import vine from '@vinejs/vine'
import { LEAVE_TYPES } from '#models/leave_request'

export const leaveRequestValidator = vine.create({
  type: vine.enum(LEAVE_TYPES),
  startDate: vine.string().trim(),
  endDate: vine.string().trim(),
  reason: vine.string().trim().maxLength(500).nullable().optional(),
})
