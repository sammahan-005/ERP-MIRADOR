import { PartySchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import User from '#models/user'

export const PARTY_TYPES = ['client', 'supplier', 'both'] as const
export type PartyType = (typeof PARTY_TYPES)[number]

export const PARTY_TYPE_LABELS: Record<PartyType, string> = {
  client: 'Client',
  supplier: 'Fournisseur',
  both: 'Client & Fournisseur',
}

export default class Party extends PartySchema {
  @belongsTo(() => User, { foreignKey: 'assignedUserId' })
  declare assignedUser: BelongsTo<typeof User>

  get typeLabel(): string {
    return PARTY_TYPE_LABELS[this.type as PartyType] ?? this.type
  }
}
