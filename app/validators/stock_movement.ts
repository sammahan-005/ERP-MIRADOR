import vine from '@vinejs/vine'
import { STOCK_MOVEMENT_TYPES } from '#models/stock_movement'

export const stockMovementValidator = vine.create({
  productId: vine.number().positive().withoutDecimals(),
  type: vine.enum(STOCK_MOVEMENT_TYPES),
  quantity: vine.number().min(0).withoutDecimals(),
  reason: vine.string().trim().maxLength(255).nullable().optional(),
  reference: vine.string().trim().maxLength(80).nullable().optional(),
})
