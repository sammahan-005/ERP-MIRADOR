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

    const baseOppQuery = () => {
      const q = Opportunity.query()
      if (selectedUserId > 0) q.where('user_id', selectedUserId)
      return q
    }
    const baseDocQuery = () => {
      const q = SalesDocument.query()
      if (selectedUserId > 0) q.where('user_id', selectedUserId)
      return q
    }

    const [
      recentOpportunities,
      recentQuotes,
      invoiceAgg,
      openQuotesAgg,
      openOppsAgg,
      stageCounts,
      settings,
      salesUsers,
    ] = await Promise.all([
      baseOppQuery().preload('party').preload('user').orderBy('updated_at', 'desc').limit(6),
      baseDocQuery()
        .where('doc_type', 'quote')
        .preload('party')
        .orderBy('created_at', 'desc')
        .limit(6),
      baseDocQuery()
        .where('doc_type', 'invoice')
        .whereNot('status', 'cancelled')
        .sum('total_ttc as total_revenue')
        .sum('amount_paid as total_collected')
        .first(),
      baseDocQuery()
        .where('doc_type', 'quote')
        .whereIn('status', ['draft', 'sent'])
        .count('* as total')
        .first(),
      baseOppQuery()
        .whereNotIn('stage', ['won', 'lost'])
        .count('* as open_count')
        .sum('estimated_amount as pipeline_value')
        .first(),
      baseOppQuery()
        .whereIn('stage', ['won', 'lost'])
        .select('stage')
        .count('* as total')
        .groupBy('stage'),
      CompanySetting.getSingleton(),
      currentUser.isSales
        ? Promise.resolve([])
        : User.query()
            .where('is_active', true)
            .whereIn('role', ['admin', 'manager', 'sales'])
            .orderBy('full_name', 'asc'),
    ])

    const totalRevenue = Number(invoiceAgg?.$extras.total_revenue ?? 0)
    const totalCollected = Number(invoiceAgg?.$extras.total_collected ?? 0)
    const openQuotesCount = Number(openQuotesAgg?.$extras.total ?? 0)
    const openOppsCount = Number(openOppsAgg?.$extras.open_count ?? 0)
    const pipelineValue = Number(openOppsAgg?.$extras.pipeline_value ?? 0)

    let wonCount = 0
    let lostCount = 0
    for (const row of stageCounts) {
      if (row.stage === 'won') wonCount = Number(row.$extras.total ?? 0)
      else if (row.stage === 'lost') lostCount = Number(row.$extras.total ?? 0)
    }
    const closedCount = wonCount + lostCount
    const conversionRate = closedCount > 0 ? Math.round((wonCount / closedCount) * 100) : 0

    return view.render('pages/sales_space/index', {
      settings,
      salesUsers,
      selectedUserId,
      stageLabels: OPPORTUNITY_STAGE_LABELS,
      kpis: {
        totalRevenue,
        totalCollected,
        openQuotesCount,
        openOppsCount,
        pipelineValue,
        conversionRate,
      },
      recentOpportunities,
      recentQuotes,
    })
  }
}
