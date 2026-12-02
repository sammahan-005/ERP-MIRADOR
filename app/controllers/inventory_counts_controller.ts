import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import InventoryCount from '#models/inventory_count'
import InventoryCountItem from '#models/inventory_count_item'
import Product from '#models/product'
import DocumentNumberingService from '#services/document_numbering_service'
import StockService from '#services/stock_service'
import AuditService from '#services/audit_service'
import { manageStock, viewCatalog } from '#abilities/main'

export default class InventoryCountsController {
  async index({ view, request, bouncer }: HttpContext) {
    await bouncer.authorize(viewCatalog)

    const page = Math.max(1, Number(request.input('page', 1)) || 1)
    const counts = await InventoryCount.query()
      .preload('user')
      .orderBy('created_at', 'desc')
      .orderBy('id', 'desc')
      .paginate(page, 25)

    counts.baseUrl(request.url())
    counts.queryString(request.qs())

    return view.render('pages/inventory_counts/index', { counts })
  }

  async create({ view, bouncer }: HttpContext) {
    await bouncer.authorize(manageStock)
    const products = await Product.query()
      .where('type', 'product')
      .where('is_active', true)
      .orderBy('name', 'asc')

    return view.render('pages/inventory_counts/form', { products })
  }

  async store({ request, response, session, auth, bouncer }: HttpContext) {
    await bouncer.authorize(manageStock)

    const notes = String(request.input('notes') ?? '').trim() || null
    const rawItems = request.input('items', []) as
      | Array<{ productId?: string | number; countedQuantity?: string | number }>
      | Record<string, { productId?: string | number; countedQuantity?: string | number }>

    const products = await Product.query().where('type', 'product').where('is_active', true)
    const productMap = new Map(products.map((p) => [String(p.id), p]))

    const entries = Array.isArray(rawItems)
      ? rawItems.map((data, idx) => [String(data?.productId ?? idx), data] as const)
      : Object.entries(rawItems ?? {}).map(
          ([key, data]) => [String(data?.productId ?? key), data] as const
        )

    const linesToCreate: { productId: number; expectedQuantity: number; countedQuantity: number }[] = []
    for (const [prodId, data] of entries) {
      const prod = productMap.get(prodId)
      if (!prod) continue
      const counted = Math.max(0, Math.round(Number(data?.countedQuantity ?? prod.stockQuantity)))
      linesToCreate.push({
        productId: prod.id,
        expectedQuantity: prod.stockQuantity,
        countedQuantity: Number.isNaN(counted) ? prod.stockQuantity : counted,
      })
    }

    if (linesToCreate.length === 0) {
      session.flash('error', 'Aucun produit physique à inventorier.')
      return response.redirect().back()
    }

    const count = await db.transaction(async (trx) => {
      const reference = await DocumentNumberingService.nextNumber('INV', { yearly: true, trx })
      const created = await InventoryCount.create(
        {
          reference,
          status: 'draft',
          userId: auth.user?.id ?? null,
          notes,
        },
        { client: trx }
      )

      for (const line of linesToCreate) {
        await InventoryCountItem.create(
          {
            inventoryCountId: created.id,
            ...line,
          },
          { client: trx }
        )
      }

      return created
    })

    session.flash('success', `Session d'inventaire ${count.reference} créée.`)
    return response.redirect().toRoute('inventory_counts.show', { id: count.id })
  }

  async show({ params, view, bouncer }: HttpContext) {
    await bouncer.authorize(viewCatalog)

    const count = await InventoryCount.query()
      .where('id', params.id)
      .preload('user')
      .preload('items', (q) => q.preload('product'))
      .firstOrFail()

    return view.render('pages/inventory_counts/show', { count })
  }

  async validateCount({ params, response, session, auth, bouncer }: HttpContext) {
    await bouncer.authorize(manageStock)

    const count = await InventoryCount.query()
      .where('id', params.id)
      .preload('items')
      .firstOrFail()

    if (count.status === 'validated') {
      session.flash('error', 'Cet inventaire est déjà validé.')
      return response.redirect().toRoute('inventory_counts.show', { id: count.id })
    }

    await db.transaction(async (trx) => {
      for (const item of count.items) {
        if (item.countedQuantity === item.expectedQuantity) continue

        await StockService.recordMovement(
          {
            productId: item.productId,
            userId: auth.user?.id ?? null,
            type: 'adjustment',
            quantity: item.countedQuantity,
            reason: `Inventaire physique ${count.reference}`,
            reference: count.reference,
          },
          trx
        )
      }

      count.status = 'validated'
      count.validatedAt = DateTime.now()
      await count.useTransaction(trx).save()

      await AuditService.log(
        {
          userId: auth.user?.id ?? null,
          action: 'inventory.validate',
          entityType: 'inventory_count',
          entityId: count.id,
          summary: `Inventaire physique ${count.reference} validé`,
        },
        trx
      )
    })

    session.flash('success', `Inventaire ${count.reference} validé et stocks ajustés.`)
    return response.redirect().toRoute('inventory_counts.show', { id: count.id })
  }
}

