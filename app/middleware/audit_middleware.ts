import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import AuditService from '#services/audit_service'

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

/**
 * Routes qui enregistrent déjà une entrée d'audit métier détaillée.
 */
const DETAILED_AUDITED_ROUTES = new Set([
  'sales.send',
  'sales.reject',
  'sales.convert',
  'sales.deductStock',
  'sales.cancel',
  'sales.payments.store',
  'purchases.convert',
  'purchases.receiveStock',
  'purchases.cancel',
  'purchases.payments.store',
  'inventory_counts.validate',
  'stock_movements.store',
  'hr.employees.store',
  'hr.employees.update',
  'hr.employees.toggleActive',
  'hr.leaves.decide',
  'settings.company.update',
])

export default class AuditMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    const { request, response, auth } = ctx
    const method = request.method().toUpperCase()

    if (!MUTATING_METHODS.has(method)) {
      return next()
    }

    const userIdBefore = auth.user?.id ?? null
    await next()

    const status = response.getStatus()
    if (status >= 400) {
      return
    }

    const routeName = ctx.route?.name ?? ''
    if (routeName && DETAILED_AUDITED_ROUTES.has(routeName)) {
      return
    }

    // Ne pas tracer si un flash d'erreur de validation/métier a été émis sans succès
    const action = routeName || `${method.toLowerCase()}.${request.url()}`
    const entityType = routeName ? routeName.split('.')[0] : 'http'
    const rawId =
      request.param('id') ?? request.param('partyId') ?? request.param('userId') ?? null
    const parsedId = rawId !== null && Number.isFinite(Number(rawId)) ? Number(rawId) : null
    const actorId = auth.user?.id ?? userIdBefore

    try {
      await AuditService.log({
        userId: actorId,
        action,
        entityType,
        entityId: parsedId,
        summary: `${method} ${request.url()} (HTTP ${status})`,
      })
    } catch {
      // L'audit ne doit jamais bloquer la réponse HTTP
    }
  }
}

