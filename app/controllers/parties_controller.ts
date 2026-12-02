import type { HttpContext } from '@adonisjs/core/http'
import Party, { PARTY_TYPES, PARTY_TYPE_LABELS } from '#models/party'
import CrmActivity, { CRM_ACTIVITY_TYPES, CRM_ACTIVITY_TYPE_LABELS } from '#models/crm_activity'
import User from '#models/user'
import PartyPolicy from '#policies/party_policy'
import DocumentNumberingService from '#services/document_numbering_service'
import { partyValidator } from '#validators/party'

export default class PartiesController {
  async index({ view, request, auth, bouncer }: HttpContext) {
    await bouncer.with(PartyPolicy).authorize('viewAny')

    const search = (request.input('q', '') as string).trim()
    const typeFilter = (request.input('type', '') as string).trim()
    const page = Math.max(1, Number(request.input('page', 1)) || 1)

    const query = Party.query().preload('assignedUser').orderBy('name', 'asc')

    if (auth.user?.isSales) {
      query.where('assigned_user_id', auth.user.id)
    }

    if (search) {
      query.where((q) => {
        q.whereILike('name', `%${search}%`)
          .orWhereILike('code', `%${search}%`)
          .orWhereILike('email', `%${search}%`)
          .orWhereILike('phone', `%${search}%`)
          .orWhereILike('city', `%${search}%`)
      })
    }

    if (typeFilter && PARTY_TYPES.includes(typeFilter as (typeof PARTY_TYPES)[number])) {
      query.where('type', typeFilter)
    }

    const parties = await query.paginate(page, 25)
    parties.baseUrl(request.url())
    parties.queryString(request.qs())

    return view.render('pages/parties/index', {
      parties,
      search,
      typeFilter,
      types: PARTY_TYPES,
      typeLabels: PARTY_TYPE_LABELS,
    })
  }

  async create({ view, bouncer }: HttpContext) {
    await bouncer.with(PartyPolicy).authorize('create')

    const assignees = await User.query()
      .where('is_active', true)
      .whereIn('role', ['admin', 'manager', 'sales'])
      .orderBy('full_name', 'asc')

    return view.render('pages/parties/form', {
      party: null,
      types: PARTY_TYPES,
      typeLabels: PARTY_TYPE_LABELS,
      assignees,
    })
  }

  async store({ request, response, session, auth, bouncer }: HttpContext) {
    await bouncer.with(PartyPolicy).authorize('create')

    const payload = await request.validateUsing(partyValidator)
    const prefix = payload.type === 'supplier' ? 'FOU' : 'CLI'
    const code = await DocumentNumberingService.nextNumber(prefix)

    const assignedUserId = auth.user?.isSales ? auth.user.id : (payload.assignedUserId ?? null)

    const party = await Party.create({
      code,
      type: payload.type,
      name: payload.name,
      email: payload.email ?? null,
      phone: payload.phone ?? null,
      address: payload.address ?? null,
      city: payload.city ?? null,
      taxId: payload.taxId ?? null,
      assignedUserId,
      notes: payload.notes ?? null,
    })

    session.flash('success', `Tiers ${party.code} créé avec succès.`)
    return response.redirect().toRoute('parties.show', { id: party.id })
  }

  async show({ params, view, bouncer }: HttpContext) {
    const party = await Party.query().where('id', params.id).preload('assignedUser').firstOrFail()
    await bouncer.with(PartyPolicy).authorize('view', party)

    const activities = await CrmActivity.query()
      .where('party_id', party.id)
      .preload('user')
      .orderBy('created_at', 'desc')
      .limit(30)

    return view.render('pages/parties/show', {
      party,
      activities,
      activityTypes: CRM_ACTIVITY_TYPES,
      activityTypeLabels: CRM_ACTIVITY_TYPE_LABELS,
    })
  }

  async edit({ params, view, bouncer }: HttpContext) {
    const party = await Party.findOrFail(params.id)
    await bouncer.with(PartyPolicy).authorize('update', party)

    const assignees = await User.query()
      .where('is_active', true)
      .whereIn('role', ['admin', 'manager', 'sales'])
      .orderBy('full_name', 'asc')

    return view.render('pages/parties/form', {
      party,
      types: PARTY_TYPES,
      typeLabels: PARTY_TYPE_LABELS,
      assignees,
    })
  }

  async update({ params, request, response, session, auth, bouncer }: HttpContext) {
    const party = await Party.findOrFail(params.id)
    await bouncer.with(PartyPolicy).authorize('update', party)

    const payload = await request.validateUsing(partyValidator)
    const assignedUserId = auth.user?.isSales ? auth.user.id : (payload.assignedUserId ?? null)

    party.merge({
      type: payload.type,
      name: payload.name,
      email: payload.email ?? null,
      phone: payload.phone ?? null,
      address: payload.address ?? null,
      city: payload.city ?? null,
      taxId: payload.taxId ?? null,
      assignedUserId,
      notes: payload.notes ?? null,
    })
    await party.save()

    session.flash('success', `Tiers ${party.code} mis à jour.`)
    return response.redirect().toRoute('parties.show', { id: party.id })
  }
}
