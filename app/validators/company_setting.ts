import vine from '@vinejs/vine'

export const companySettingValidator = vine.create({
  name: vine.string().trim().minLength(2).maxLength(150),
  address: vine.string().trim().maxLength(500).nullable().optional(),
  phone: vine.string().trim().maxLength(40).nullable().optional(),
  email: vine.string().trim().email().maxLength(254).nullable().optional(),
  taxId: vine.string().trim().maxLength(80).nullable().optional(),
  currency: vine.enum(['XAF', 'XOF', 'EUR', 'USD']),
  defaultVatRate: vine.number().min(0).max(100).withoutDecimals(),
  invoiceFooter: vine.string().trim().maxLength(1000).nullable().optional(),
})
