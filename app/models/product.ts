import { ProductSchema } from '#database/schema'
import { hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import StockMovement from '#models/stock_movement'

export const PRODUCT_TYPES = ['product', 'service'] as const
export type ProductType = (typeof PRODUCT_TYPES)[number]

export const PRODUCT_TYPE_LABELS: Record<ProductType, string> = {
  product: 'Produit',
  service: 'Service',
}

export default class Product extends ProductSchema {
  @hasMany(() => StockMovement)
  declare stockMovements: HasMany<typeof StockMovement>

  get typeLabel(): string {
    return PRODUCT_TYPE_LABELS[this.type as ProductType] ?? this.type
  }

  get isLowStock(): boolean {
    return this.type === 'product' && this.stockQuantity <= this.stockAlertThreshold
  }

  get availableStock(): number {
    return Math.max(0, this.stockQuantity - (this.reservedQuantity ?? 0))
  }
}
