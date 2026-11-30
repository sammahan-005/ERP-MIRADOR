import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import { DateTime } from 'luxon'
import DocumentSequence from '#models/document_sequence'

export default class DocumentNumberingService {
  /**
   * Generates an atomic sequential code like CLI-0001 or DEV-2026-0001.
   */
  static async nextNumber(
    prefix: string,
    options: { yearly?: boolean; pad?: number; trx?: TransactionClientContract } = {}
  ): Promise<string> {
    const yearly = options.yearly ?? false
    const pad = options.pad ?? 4
    const year = yearly ? DateTime.now().year : 0

    const run = async (trx: TransactionClientContract) => {
      let sequence = await DocumentSequence.query({ client: trx })
        .where('prefix', prefix)
        .where('year', year)
        .first()

      if (!sequence) {
        sequence = await DocumentSequence.create(
          {
            prefix,
            year,
            lastNumber: 1,
          },
          { client: trx }
        )
      } else {
        sequence.lastNumber += 1
        await sequence.useTransaction(trx).save()
      }

      const num = String(sequence.lastNumber).padStart(pad, '0')
      return yearly ? `${prefix}-${year}-${num}` : `${prefix}-${num}`
    }

    if (options.trx) {
      return run(options.trx)
    }

    return db.transaction(run)
  }
}
