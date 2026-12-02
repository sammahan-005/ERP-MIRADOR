import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import { DateTime } from 'luxon'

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
      const result = await trx.rawQuery(
        `INSERT INTO document_sequences (prefix, year, last_number)
         VALUES (?, ?, 1)
         ON CONFLICT (prefix, year) DO UPDATE SET last_number = document_sequences.last_number + 1
         RETURNING last_number`,
        [prefix, year]
      )
      const rows = Array.isArray(result) ? result : (result?.rows ?? [])
      const lastNumber = Number(rows[0]?.last_number ?? rows[0]?.lastNumber ?? 1)

      const num = String(lastNumber).padStart(pad, '0')
      return yearly ? `${prefix}-${year}-${num}` : `${prefix}-${num}`
    }

    if (options.trx) {
      return run(options.trx)
    }

    return db.transaction(run)
  }
}
