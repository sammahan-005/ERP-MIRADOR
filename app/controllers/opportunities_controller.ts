import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import Opportunity, {
  OPPORTUNITY_STAGES,
  OPPORTUNITY_STAGE_LABELS,
  type OpportunityStage,
} from '#models/opportunity'
import Party from '#models/party'
import User from '#models/user'
import CompanySetting from '#models/company_setting'
import OpportunityPolicy from '#policies/opportunity_policy'
import SalesWorkflowService from '#services/sales_workflow_service'
import { opportunityValidator } from '#validators/opportunity'

export default class OpportunitiesController {
  async index({ view, auth, bouncer }: HttpContext) {
    await bouncer.with(OpportunityPolicy).authorize('viewAny')

    const query = Opportunity.query().preload('party').preload('user').orderBy('updated_at', 'desc')

    if (auth.user?.isSales) {
      query.where('user_id', auth.user.id)
    }

    const [opportunities, settings] = await Promise.all([query, CompanySetting.getSingleton()])

    const byStage: Record<OpportunityStage, Opportunity[]> = {
      prospect: [],
      proposal: [],
      negotiation: [],
      won: [],
      lost: [],
    }
    for (const opp of opportunities) {
      const st = opp.stage as OpportunityStage
      if (byStage[st]) {
        byStage[st].push(opp)
      }
    }

    return view.render('pages/opportunities/index', {
      stages: OPPORTUNITY_STAGES,
      stageLabels: OPPORTUNITY_STAGE_LABELS,
      byStage,
      settings,
    })
  }

  private async loadFormOptions(user: HttpContext['auth']['user']) {
    const partiesQuery = Party.query().whereIn('type', ['client', 'both']).orderBy('name', 'asc')

    if (user?.isSales) {
      partiesQuery.where('assigned_user_id', user.id)
    }

    const [parties, salesUsers, settings] = await Promise.all([
      partiesQuery,
      user?.isSales
        ? Promise.resolve([])
        : User.query()
            .where('is_active', true)
            .whereIn('role', ['admin', 'manager', 'sales'])
            .orderBy('full_name', 'asc'),
      CompanySetting.getSingleton(),
    ])

    return { parties, salesUsers, settings }
  }

  async create({ view, auth, bouncer }: HttpContext) {
    await bouncer.with(OpportunityPolicy).authorize('create')
    const { parties, salesUsers, settings } = await this.loadFormOptions(auth.user)

    return view.render('pages/opportunities/form', {
      opportunity: null,
      stages: OPPORTUNITY_STAGES,
      stageLabels: OPPORTUNITY_STAGE_LABELS,
      parties,
      salesUsers,
      settings,
    })
  }

  async store({ request, response, session, auth, bouncer }: HttpContext) {
    await bouncer.with(OpportunityPolicy).authorize('create')
    const payload = await request.validateUsing(opportunityValidator)

    if (auth.user?.isSales) {
      const party = await Party.findOrFail(payload.partyId)
      if (party.assignedUserId !== auth.user.id) {
        session.flash('error', "Vous n'êtes pas autorisé à créer une opportunité pour ce client.")
        return response.redirect().back()
      }
    }

    const expectedCloseDate = payload.expectedCloseDate
      ? DateTime.fromISO(payload.expectedCloseDate)
      : null

    const ownerId = auth.user?.isSales ? auth.user.id : (payload.userId ?? auth.user!.id)

    await Opportunity.create({
      partyId: payload.partyId,
      userId: ownerId,
      title: payload.title,
      stage: payload.stage,
      estimatedAmount: payload.estimatedAmount,
      probability: payload.probability,
      expectedCloseDate: expectedCloseDate && expectedCloseDate.isValid ? expectedCloseDate : null,
      notes: payload.notes ?? null,
    })

    session.flash('success', 'Opportunité créée avec succès.')
    return response.redirect().toRoute('opportunities.index')
  }

  async edit({ params, view, auth, bouncer }: HttpContext) {
    const opportunity = await Opportunity.findOrFail(params.id)
    await bouncer.with(OpportunityPolicy).authorize('update', opportunity)

    const { parties, salesUsers, settings } = await this.loadFormOptions(auth.user)

    return view.render('pages/opportunities/form', {
      opportunity,
      stages: OPPORTUNITY_STAGES,
      stageLabels: OPPORTUNITY_STAGE_LABELS,
      parties,
      salesUsers,
      settings,
    })
  }

  async update({ params, request, response, session, auth, bouncer }: HttpContext) {
    const opportunity = await Opportunity.findOrFail(params.id)
    await bouncer.with(OpportunityPolicy).authorize('update', opportunity)

    const payload = await request.validateUsing(opportunityValidator)

    if (auth.user?.isSales) {
      const party = await Party.findOrFail(payload.partyId)
      if (party.assignedUserId !== auth.user.id) {
        session.flash('error', "Vous n'êtes pas autorisé à associer ce client.")
        return response.redirect().back()
      }
    }

    const expectedCloseDate = payload.expectedCloseDate
      ? DateTime.fromISO(payload.expectedCloseDate)
      : null

    const ownerId = auth.user?.isSales ? auth.user.id : (payload.userId ?? opportunity.userId)

    opportunity.merge({
      partyId: payload.partyId,
      userId: ownerId,
      title: payload.title,
      stage: payload.stage,
      estimatedAmount: payload.estimatedAmount,
      probability: payload.probability,
      expectedCloseDate: expectedCloseDate && expectedCloseDate.isValid ? expectedCloseDate : null,
      notes: payload.notes ?? null,
    })
    await opportunity.save()

    session.flash('success', 'Opportunité mise à jour.')
    return response.redirect().toRoute('opportunities.index')
  }

  async moveStage({ params, request, response, session, bouncer }: HttpContext) {
    const opportunity = await Opportunity.findOrFail(params.id)
    await bouncer.with(OpportunityPolicy).authorize('update', opportunity)

    const stage = request.input('stage') as OpportunityStage
    if (!OPPORTUNITY_STAGES.includes(stage)) {
      session.flash('error', 'Étape invalide.')
      return response.redirect().back()
    }

    opportunity.stage = stage
    await opportunity.save()

    session.flash('success', `Opportunité déplacée vers "${opportunity.stageLabel}".`)
    return response.redirect().toRoute('opportunities.index')
  }

  async convertToQuote({ params, response, session, bouncer }: HttpContext) {
    const opportunity = await Opportunity.findOrFail(params.id)
    await bouncer.with(OpportunityPolicy).authorize('convertToQuote', opportunity)

    const settings = await CompanySetting.getSingleton()

    const quote = await SalesWorkflowService.createDocument(
      {
        docType: 'quote',
        partyId: opportunity.partyId,
        opportunityId: opportunity.id,
        issueDate: DateTime.now().toISODate()!,
        dueDate: DateTime.now().plus({ days: 30 }).toISODate(),
        notes: `Généré depuis l'opportunité : ${opportunity.title}`,
        items: [
          {
            productId: null,
            description: opportunity.title,
            quantity: 1,
            unitPrice: opportunity.estimatedAmount,
            vatRate: settings.defaultVatRate,
          },
        ],
      },
      opportunity.userId
    )

    if (opportunity.stage === 'prospect') {
      opportunity.stage = 'proposal'
      await opportunity.save()
    }

    session.flash('success', `Devis ${quote.number} généré depuis l'opportunité.`)
    return response.redirect().toRoute('sales.edit', { id: quote.id })
  }
}
