import { PurchaseDocumentItemSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import PurchaseDocument from '#models/purchase_document'
import Product from '#models/product'

export default class PurchaseDocumentItem extends PurchaseDocumentItemSchema {
  @belongsTo(() => PurchaseDocument)
  declare purchaseDocument: BelongsTo<typeof PurchaseDocument>

  @belongsTo(() => Product)
  declare product: BelongsTo<typeof Product>
}

