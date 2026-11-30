import vine from '@vinejs/vine'
import { PARTY_TYPES } from '#models/party'

export const partyValidator = vine.create({
  type: vine.enum(PARTY_TYPES),
  name: vine.string().trim().minLength(2).maxLength(150),
  email: vine.string().trim().email().maxLength(254).nullable().optional(),
  phone: vine.string().trim().maxLength(40).nullable().optional(),
  address: vine.string().trim().maxLength(500).nullable().optional(),
  city: vine.string().trim().maxLength(100).nullable().optional(),
  taxId: vine.string().trim().maxLength(80).nullable().optional(),
  assignedUserId: vine.number().positive().withoutDecimals().nullable().optional(),
  notes: vine.string().trim().maxLength(1000).nullable().optional(),
})
