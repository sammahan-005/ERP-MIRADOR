import type { HttpContext } from '@adonisjs/core/http'
import Product from '#models/product'
import StockMovement, { STOCK_MOVEMENT_TYPES, STOCK_MOVEMENT_LABELS } from '#models/stock_movement'
import StockService from '#services/stock_service'
import CsvExportService from '#services/csv_export_service'
import AuditService from '#services/audit_service'
import { manageStock, viewCatalog } from '#abilities/main'
import { stockMovementValidator } from '#validators/stock_movement'

export default class StockMovementsController {
  async index({ view, request, bouncer }: HttpContext) {
    await bouncer.authorize(viewCatalog)

    const productId = Number(request.input('product_id', 0))
    const page = Math.max(1, Number(request.input('page', 1)) || 1)

    const query = StockMovement.query()
      .preload('product')
      .preload('user')
      .orderBy('created_at', 'desc')
      .orderBy('id', 'desc')

    if (productId > 0) {
      query.where('product_id', productId)
    }

    const [movements, products] = await Promise.all([
      query.paginate(page, 25),
      Product.query().where('type', 'product').where('is_active', true).orderBy('name', 'asc'),
    ])
    movements.baseUrl(request.url())
    movements.queryString(request.qs())

    return view.render('pages/stock_movements/index', {
      movements,
      products,
      selectedProductId: productId,
      movementTypes: STOCK_MOVEMENT_TYPES,
      movementLabels: STOCK_MOVEMENT_LABELS,
    })
  }

  async store({ request, response, session, auth, bouncer }: HttpContext) {
    await bouncer.authorize(manageStock)
    const payload = await request.validateUsing(stockMovementValidator)

    if (payload.type !== 'adjustment' && payload.quantity <= 0) {
      session.flash('error', 'La quantité doit être supérieure à 0 pour une entrée ou une sortie.')
      return response.redirect().back()
    }

    try {
      const movement = await StockService.recordMovement({
        productId: payload.productId,
        userId: auth.user?.id ?? null,
        type: payload.type,
        quantity: payload.quantity,
        reason: payload.reason ?? null,
        reference: payload.reference ?? null,
      })

      await AuditService.log({
        userId: auth.user?.id ?? null,
        action: 'stock.movement',
        entityType: 'stock_movement',
        entityId: movement.id,
        summary: `Mouvement stock (${payload.type}) de ${payload.quantity} sur produit #${payload.productId}`,
      })

      session.flash('success', 'Mouvement de stock enregistré.')
    } catch (error) {
      session.flash('error', error instanceof Error ? error.message : 'Erreur lors du mouvement.')
    }

    return response.redirect().toRoute('stock_movements.index')
  }

  async exportCsv({ request, response, bouncer }: HttpContext) {
    await bouncer.authorize(viewCatalog)

    const productId = Number(request.input('product_id', 0))
    const query = StockMovement.query()
      .preload('product')
      .preload('user')
      .orderBy('created_at', 'desc')
      .orderBy('id', 'desc')

    if (productId > 0) {
      query.where('product_id', productId)
    }

    const movements = await query
    const csv = CsvExportService.toCsv(
      ['Date', 'SKU', 'Produit', 'Type', 'Quantité', 'Stock avant', 'Stock après', 'Motif', 'Référence', 'Utilisateur'],
      movements.map((m) => [
        m.createdAt.toFormat('dd/MM/yyyy HH:mm'),
        m.product?.sku ?? '',
        m.product?.name ?? '',
        m.typeLabel,
        m.quantity,
        m.previousStock,
        m.newStock,
        m.reason ?? '',
        m.reference ?? '',
        m.user?.fullName ?? m.user?.email ?? '',
      ])
    )

    response.header('Content-Type', 'text/csv; charset=utf-8')
    response.header('Content-Disposition', 'attachment; filename="mouvements_stock.csv"')
    return response.send(csv)
  }
}
