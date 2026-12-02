import vine from '@vinejs/vine'
import { PURCHASE_DOC_TYPES } from '#models/purchase_document'

export const purchaseDocumentValidator = vine.create({
  docType: vine.enum(PURCHASE_DOC_TYPES).optional(),
  partyId: vine.number().positive().withoutDecimals(),
  issueDate: vine.string().trim(),
  dueDate: vine.string().trim().nullable().optional(),
  notes: vine.string().trim().maxLength(1000).nullable().optional(),
  items: vine
    .array(
      vine.object({
        productId: vine.number().positive().withoutDecimals().nullable().optional(),
        description: vine.string().trim().minLength(1).maxLength(255),
        quantity: vine.number().min(1).withoutDecimals(),
        unitCost: vine.number().min(0).withoutDecimals(),
        vatRate: vine.number().min(0).max(100).withoutDecimals(),
      })
    )
    .minLength(1),
})

