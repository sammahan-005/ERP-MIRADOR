import { SalesDocumentSchema } from '#database/schema'
import { belongsTo, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import { DateTime } from 'luxon'
import Party from '#models/party'
import User from '#models/user'
import SalesDocumentItem from '#models/sales_document_item'
import Payment from '#models/payment'

export const DOC_TYPES = ['quote', 'order', 'delivery_note', 'invoice', 'credit_note'] as const
export type DocType = (typeof DOC_TYPES)[number]

export const DOC_TYPE_LABELS: Record<DocType, string> = {
  quote: 'Devis',
  order: 'Commande',
  delivery_note: 'Bon de livraison',
  invoice: 'Facture',
  credit_note: 'Avoir',
}

export const DOC_TYPE_PREFIXES: Record<DocType, string> = {
  quote: 'DEV',
  order: 'CMD',
  delivery_note: 'BL',
  invoice: 'FAC',
  credit_note: 'AV',
}

export const SALES_STATUS_LABELS: Record<string, string> = {
  draft: 'Brouillon',
  sent: 'Envoyé',
  accepted: 'Accepté',
  rejected: 'Refusé',
  confirmed: 'Confirmée',
  prepared: 'Préparée',
  delivered: 'Livré',
  unpaid: 'Impayée',
  partial: 'Partielle',
  paid: 'Payée',
  credited: 'Avoir émis',
  cancelled: 'Annulée',
}

export default class SalesDocument extends SalesDocumentSchema {
  @belongsTo(() => Party)
  declare party: BelongsTo<typeof Party>

  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>

  @belongsTo(() => SalesDocument, { foreignKey: 'sourceDocumentId' })
  declare sourceDocument: BelongsTo<typeof SalesDocument>

  @hasMany(() => SalesDocumentItem)
  declare items: HasMany<typeof SalesDocumentItem>

  @hasMany(() => Payment)
  declare payments: HasMany<typeof Payment>

  get docTypeLabel(): string {
    return DOC_TYPE_LABELS[this.docType as DocType] ?? this.docType
  }

  get statusLabel(): string {
    return SALES_STATUS_LABELS[this.status] ?? this.status
  }

  get remainingAmount(): number {
    return Math.max(0, this.totalTtc - this.amountPaid)
  }

  get isOverdue(): boolean {
    if (this.docType !== 'invoice') return false
    if (this.status !== 'unpaid' && this.status !== 'partial') return false
    if (!this.dueDate) return false
    return this.dueDate.startOf('day') < DateTime.now().startOf('day')
  }
}
