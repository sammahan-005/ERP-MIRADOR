import { PaymentSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import SalesDocument from '#models/sales_document'
import User from '#models/user'

export const PAYMENT_METHODS = ['cash', 'bank_transfer', 'mobile_money', 'check', 'card'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Espèces',
  bank_transfer: 'Virement bancaire',
  mobile_money: 'Mobile Money',
  check: 'Chèque',
  card: 'Carte bancaire',
}

export default class Payment extends PaymentSchema {
  @belongsTo(() => SalesDocument)
  declare salesDocument: BelongsTo<typeof SalesDocument>

  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>

  get methodLabel(): string {
    return PAYMENT_METHOD_LABELS[this.method as PaymentMethod] ?? this.method
  }
}
