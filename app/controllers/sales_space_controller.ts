import type { HttpContext } from '@adonisjs/core/http'
import { accessSalesSpace } from '#abilities/main'
import Opportunity, { OPPORTUNITY_STAGE_LABELS } from '#models/opportunity'
import SalesDocument from '#models/sales_document'
import CompanySetting from '#models/company_setting'
import User from '#models/user'

export default class SalesSpaceController {
  async index({ view, request, auth, bouncer }: HttpContext) {
    await bouncer.authorize(accessSalesSpace)

    const currentUser = auth.user!
    const selectedUserId = currentUser.isSales
      ? currentUser.id
      : Number(request.input('user_id', 0))

    const oppQuery = Opportunity.query()
      .preload('party')
      .preload('user')
      .orderBy('updated_at', 'desc')
    const docQuery = SalesDocument.query().preload('party').orderBy('created_at', 'desc')

    if (selectedUserId > 0) {
      oppQuery.where('user_id', selectedUserId)
      docQuery.where('user_id', selectedUserId)
    }

    const [opportunities, documents, settings, salesUsers] = await Promise.all([
      oppQuery,
      docQuery,
      CompanySetting.getSingleton(),
      currentUser.isSales
        ? Promise.resolve([])
        : User.query()
            .where('is_active', true)
            .whereIn('role', ['admin', 'manager', 'sales'])
            .orderBy('full_name', 'asc'),
    ])

    const invoices = documents.filter((d) => d.docType === 'invoice' && d.status !== 'cancelled')
    const quotes = documents.filter((d) => d.docType === 'quote')
    const openQuotes = quotes.filter((d) => d.status === 'draft' || d.status === 'sent')

    const totalRevenue = invoices.reduce((acc, inv) => acc + inv.totalTtc, 0)
    const totalCollected = invoices.reduce((acc, inv) => acc + inv.amountPaid, 0)

    const openOpps = opportunities.filter((o) => o.stage !== 'won' && o.stage !== 'lost')
    const pipelineValue = openOpps.reduce((acc, o) => acc + o.estimatedAmount, 0)
    const wonCount = opportunities.filter((o) => o.stage === 'won').length
    const closedCount = opportunities.filter((o) => o.stage === 'won' || o.stage === 'lost').length
    const conversionRate = closedCount > 0 ? Math.round((wonCount / closedCount) * 100) : 0

    return view.render('pages/sales_space/index', {
      settings,
      salesUsers,
      selectedUserId,
      stageLabels: OPPORTUNITY_STAGE_LABELS,
      kpis: {
        totalRevenue,
        totalCollected,
        openQuotesCount: openQuotes.length,
        openOppsCount: openOpps.length,
        pipelineValue,
        conversionRate,
      },
      recentOpportunities: opportunities.slice(0, 6),
      recentQuotes: quotes.slice(0, 6),
    })
  }
}
