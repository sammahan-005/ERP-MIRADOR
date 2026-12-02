import type { HttpContext } from '@adonisjs/core/http'
import AuditLog from '#models/audit_log'
import { viewAuditLogs } from '#abilities/main'

export default class AuditLogsController {
  async index({ view, request, bouncer }: HttpContext) {
    await bouncer.authorize(viewAuditLogs)

    const page = Math.max(1, Number(request.input('page', 1)) || 1)
    const actionFilter = (request.input('action', '') as string).trim()

    const query = AuditLog.query()
      .preload('user')
      .orderBy('created_at', 'desc')
      .orderBy('id', 'desc')

    if (actionFilter) {
      query.whereILike('action', `%${actionFilter}%`)
    }

    const logs = await query.paginate(page, 30)
    logs.baseUrl(request.url())
    logs.queryString(request.qs())

    return view.render('pages/settings/audit_logs', {
      logs,
      actionFilter,
    })
  }
}

