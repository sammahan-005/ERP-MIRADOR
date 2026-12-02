import vine from '@vinejs/vine'
import { DOC_TYPES } from '#models/sales_document'

export const salesDocumentValidator = vine.create({
  docType: vine.enum(DOC_TYPES).optional(),
  partyId: vine.number().positive().withoutDecimals(),
  issueDate: vine.string().trim(),
  dueDate: vine.string().trim().nullable().optional(),
  notes: vine.string().trim().maxLength(1000).nullable().optional(),
  globalDiscountRate: vine.number().min(0).max(100).withoutDecimals().optional(),
  items: vine
    .array(
      vine.object({
        productId: vine.number().positive().withoutDecimals().nullable().optional(),
        description: vine.string().trim().minLength(1).maxLength(255),
        quantity: vine.number().min(1).withoutDecimals(),
        unitPrice: vine.number().min(0).withoutDecimals(),
        vatRate: vine.number().min(0).max(100).withoutDecimals(),
        discountRate: vine.number().min(0).max(100).withoutDecimals().optional(),
      })
    )
    .minLength(1),
})
