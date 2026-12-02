import { InventoryCountSchema } from '#database/schema'
import { belongsTo, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import User from '#models/user'
import InventoryCountItem from '#models/inventory_count_item'

export const INVENTORY_COUNT_STATUS_LABELS: Record<string, string> = {
  draft: 'Brouillon',
  validated: 'Validé',
}

export default class InventoryCount extends InventoryCountSchema {
  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>

  @hasMany(() => InventoryCountItem)
  declare items: HasMany<typeof InventoryCountItem>

  get statusLabel(): string {
    return INVENTORY_COUNT_STATUS_LABELS[this.status] ?? this.status
  }
}

