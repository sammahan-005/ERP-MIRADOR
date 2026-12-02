import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import Product from '#models/product'
import StockMovement, { type StockMovementType } from '#models/stock_movement'

export interface StockMovementInput {
  productId: number
  userId: number | null
  type: StockMovementType
  quantity: number
  reason?: string | null
  reference?: string | null
  allowNegative?: boolean
}

export default class StockService {
  /**
   * Records a stock movement and updates product.stockQuantity transactionally.
   */
  static async recordMovement(
    input: StockMovementInput,
    externalTrx?: TransactionClientContract
  ): Promise<StockMovement> {
    const run = async (trx: TransactionClientContract) => {
      const query = Product.query({ client: trx }).where('id', input.productId)
      if (trx.dialect.name === 'postgres') {
        query.forUpdate()
      }
      const product = await query.firstOrFail()

      if (product.type !== 'product') {
        throw new Error(`Le produit "${product.name}" est un service et ne gère pas de stock.`)
      }

      const previousStock = product.stockQuantity
      let newStock = previousStock

      if (input.type === 'in') {
        newStock = previousStock + input.quantity
      } else if (input.type === 'out') {
        newStock = previousStock - input.quantity
        if (newStock < 0 && !input.allowNegative) {
          throw new Error(
            `Stock insuffisant pour "${product.name}" (disponible : ${previousStock}, demandé : ${input.quantity}).`
          )
        }
      } else if (input.type === 'adjustment') {
        newStock = input.quantity
      }

      product.stockQuantity = newStock
      await product.useTransaction(trx).save()

      return StockMovement.create(
        {
          productId: product.id,
          userId: input.userId,
          type: input.type,
          quantity: input.quantity,
          previousStock,
          newStock,
          reason: input.reason ?? null,
          reference: input.reference ?? null,
        },
        { client: trx }
      )
    }

    if (externalTrx) {
      return run(externalTrx)
    }

    return db.transaction(run)
  }
}
