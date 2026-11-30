import { OpportunitySchema } from '#database/schema'
import { belongsTo, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Party from '#models/party'
import User from '#models/user'
import SalesDocument from '#models/sales_document'

export const OPPORTUNITY_STAGES = ['prospect', 'proposal', 'negotiation', 'won', 'lost'] as const
export type OpportunityStage = (typeof OPPORTUNITY_STAGES)[number]

export const OPPORTUNITY_STAGE_LABELS: Record<OpportunityStage, string> = {
  prospect: 'Prospection',
  proposal: 'Proposition',
  negotiation: 'Négociation',
  won: 'Gagnée',
  lost: 'Perdue',
}

export default class Opportunity extends OpportunitySchema {
  @belongsTo(() => Party)
  declare party: BelongsTo<typeof Party>

  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>

  @hasMany(() => SalesDocument, { foreignKey: 'opportunityId' })
  declare salesDocuments: HasMany<typeof SalesDocument>

  get stageLabel(): string {
    return OPPORTUNITY_STAGE_LABELS[this.stage as OpportunityStage] ?? this.stage
  }
}
