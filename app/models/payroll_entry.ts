import { PayrollEntrySchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import User from '#models/user'

export const PAYROLL_TYPES = ['salary', 'advance', 'bonus'] as const
export type PayrollType = (typeof PAYROLL_TYPES)[number]

export const PAYROLL_TYPE_LABELS: Record<PayrollType, string> = {
  salary: 'Salaire',
  advance: 'Avance sur salaire',
  bonus: 'Prime',
}

export default class PayrollEntry extends PayrollEntrySchema {
  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>

  @belongsTo(() => User, { foreignKey: 'createdBy' })
  declare creator: BelongsTo<typeof User>

  get typeLabel(): string {
    return PAYROLL_TYPE_LABELS[this.type as PayrollType] ?? this.type
  }
}
