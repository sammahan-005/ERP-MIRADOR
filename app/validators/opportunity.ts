import vine from '@vinejs/vine'
import { OPPORTUNITY_STAGES } from '#models/opportunity'

export const opportunityValidator = vine.create({
  partyId: vine.number().positive().withoutDecimals(),
  userId: vine.number().positive().withoutDecimals().optional(),
  title: vine.string().trim().minLength(2).maxLength(180),
  stage: vine.enum(OPPORTUNITY_STAGES),
  estimatedAmount: vine.number().min(0).withoutDecimals(),
  probability: vine.number().min(0).max(100).withoutDecimals(),
  expectedCloseDate: vine.string().trim().nullable().optional(),
  notes: vine.string().trim().maxLength(1000).nullable().optional(),
})
