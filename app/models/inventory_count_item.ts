import { InventoryCountItemSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import InventoryCount from '#models/inventory_count'
import Product from '#models/product'

export default class InventoryCountItem extends InventoryCountItemSchema {
  @belongsTo(() => InventoryCount)
  declare inventoryCount: BelongsTo<typeof InventoryCount>

  @belongsTo(() => Product)
  declare product: BelongsTo<typeof Product>

  get difference(): number {
    return this.countedQuantity - this.expectedQuantity
  }
}

