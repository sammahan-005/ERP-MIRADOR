import { CrmActivitySchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Party from '#models/party'
import Opportunity from '#models/opportunity'
import User from '#models/user'

export const CRM_ACTIVITY_TYPES = ['note', 'call', 'email', 'meeting'] as const
export type CrmActivityType = (typeof CRM_ACTIVITY_TYPES)[number]

export const CRM_ACTIVITY_TYPE_LABELS: Record<CrmActivityType, string> = {
  note: 'Note',
  call: 'Appel',
  email: 'E-mail',
  meeting: 'Rendez-vous',
}

export default class CrmActivity extends CrmActivitySchema {
  @belongsTo(() => Party)
  declare party: BelongsTo<typeof Party>

  @belongsTo(() => Opportunity)
  declare opportunity: BelongsTo<typeof Opportunity>

  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>

  get typeLabel(): string {
    return CRM_ACTIVITY_TYPE_LABELS[this.type as CrmActivityType] ?? this.type
  }
}

