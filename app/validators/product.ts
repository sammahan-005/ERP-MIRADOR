import vine from '@vinejs/vine'
import { PRODUCT_TYPES } from '#models/product'

export const createProductValidator = vine.create({
  sku: vine
    .string()
    .trim()
    .minLength(2)
    .maxLength(50)
    .unique({ table: 'products', column: 'sku' })
    .nullable()
    .optional(),
  type: vine.enum(PRODUCT_TYPES),
  name: vine.string().trim().minLength(2).maxLength(150),
  description: vine.string().trim().maxLength(1000).nullable().optional(),
  unit: vine.string().trim().minLength(1).maxLength(30),
  unitPrice: vine.number().min(0).withoutDecimals(),
  costPrice: vine.number().min(0).withoutDecimals(),
  vatRate: vine.number().min(0).max(100).withoutDecimals(),
  stockQuantity: vine.number().min(0).withoutDecimals(),
  stockAlertThreshold: vine.number().min(0).withoutDecimals(),
  isActive: vine.boolean().optional(),
})

export const updateProductValidator = vine.create({
  sku: vine
    .string()
    .trim()
    .minLength(2)
    .maxLength(50)
    .unique(async (db, value, field) => {
      const productId = field.meta.productId as number
      const existing = await db
        .from('products')
        .where('sku', value)
        .whereNot('id', productId)
        .first()
      return !existing
    }),
  type: vine.enum(PRODUCT_TYPES),
  name: vine.string().trim().minLength(2).maxLength(150),
  description: vine.string().trim().maxLength(1000).nullable().optional(),
  unit: vine.string().trim().minLength(1).maxLength(30),
  unitPrice: vine.number().min(0).withoutDecimals(),
  costPrice: vine.number().min(0).withoutDecimals(),
  vatRate: vine.number().min(0).max(100).withoutDecimals(),
  stockAlertThreshold: vine.number().min(0).withoutDecimals(),
  isActive: vine.boolean().optional(),
})
