import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import AuditLog from '#models/audit_log'

export default class AuditService {
  static async log(
    params: {
      userId: number | null
      action: string
      entityType: string
      entityId?: number | null
      summary: string
    },
    trx?: TransactionClientContract
  ): Promise<void> {
    await AuditLog.create(
      {
        userId: params.userId,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        summary: params.summary.slice(0, 500),
      },
      trx ? { client: trx } : undefined
    )
  }
}

