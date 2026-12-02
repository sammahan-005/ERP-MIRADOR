import { PurchaseDocumentSchema } from '#database/schema'
import { belongsTo, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Party from '#models/party'
import User from '#models/user'
import PurchaseDocumentItem from '#models/purchase_document_item'
import SupplierPayment from '#models/supplier_payment'

export const PURCHASE_DOC_TYPES = ['po', 'receipt', 'supplier_invoice'] as const
export type PurchaseDocType = (typeof PURCHASE_DOC_TYPES)[number]

export const PURCHASE_DOC_TYPE_LABELS: Record<PurchaseDocType, string> = {
  po: 'Commande fournisseur',
  receipt: 'Bon de réception',
  supplier_invoice: 'Facture fournisseur',
}

export const PURCHASE_DOC_TYPE_PREFIXES: Record<PurchaseDocType, string> = {
  po: 'BCF',
  receipt: 'REC',
  supplier_invoice: 'FAF',
}

export const PURCHASE_STATUS_LABELS: Record<string, string> = {
  draft: 'Brouillon',
  ordered: 'Commandée',
  received: 'Reçue',
  unpaid: 'À payer',
  partial: 'Partielle',
  paid: 'Payée',
  cancelled: 'Annulée',
}

export default class PurchaseDocument extends PurchaseDocumentSchema {
  @belongsTo(() => Party)
  declare party: BelongsTo<typeof Party>

  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>

  @belongsTo(() => PurchaseDocument, { foreignKey: 'sourceDocumentId' })
  declare sourceDocument: BelongsTo<typeof PurchaseDocument>

  @hasMany(() => PurchaseDocumentItem)
  declare items: HasMany<typeof PurchaseDocumentItem>

  @hasMany(() => SupplierPayment)
  declare payments: HasMany<typeof SupplierPayment>

  get docTypeLabel(): string {
    return PURCHASE_DOC_TYPE_LABELS[this.docType as PurchaseDocType] ?? this.docType
  }

  get statusLabel(): string {
    return PURCHASE_STATUS_LABELS[this.status] ?? this.status
  }

  get remainingAmount(): number {
    return Math.max(0, this.totalTtc - this.amountPaid)
  }
}

