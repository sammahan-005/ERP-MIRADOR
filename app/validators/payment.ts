import vine from '@vinejs/vine'
import { PAYMENT_METHODS } from '#models/payment'

export const paymentValidator = vine.create({
  amount: vine.number().min(1).withoutDecimals(),
  method: vine.enum(PAYMENT_METHODS),
  reference: vine.string().trim().maxLength(80).nullable().optional(),
  paidAt: vine.string().trim(),
  notes: vine.string().trim().maxLength(500).nullable().optional(),
})
