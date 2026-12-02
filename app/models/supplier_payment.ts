import { SupplierPaymentSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import PurchaseDocument from '#models/purchase_document'
import User from '#models/user'
import { PAYMENT_METHOD_LABELS, type PaymentMethod } from '#models/payment'

export default class SupplierPayment extends SupplierPaymentSchema {
  @belongsTo(() => PurchaseDocument)
  declare purchaseDocument: BelongsTo<typeof PurchaseDocument>

  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>

  get methodLabel(): string {
    return PAYMENT_METHOD_LABELS[this.method as PaymentMethod] ?? this.method
  }
}

