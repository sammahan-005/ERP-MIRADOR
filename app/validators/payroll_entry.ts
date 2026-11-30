import vine from '@vinejs/vine'
import { PAYROLL_TYPES } from '#models/payroll_entry'
import { PAYMENT_METHODS } from '#models/payment'

export const payrollEntryValidator = vine.create({
  userId: vine.number().positive().withoutDecimals(),
  type: vine.enum(PAYROLL_TYPES),
  period: vine
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}$/),
  amount: vine.number().min(1).withoutDecimals(),
  paidAt: vine.string().trim(),
  method: vine.enum(PAYMENT_METHODS),
  notes: vine.string().trim().maxLength(500).nullable().optional(),
})
