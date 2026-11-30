import { SalesDocumentItemSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import SalesDocument from '#models/sales_document'
import Product from '#models/product'

export default class SalesDocumentItem extends SalesDocumentItemSchema {
  @belongsTo(() => SalesDocument)
  declare salesDocument: BelongsTo<typeof SalesDocument>

  @belongsTo(() => Product)
  declare product: BelongsTo<typeof Product>
}
