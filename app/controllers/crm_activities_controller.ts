import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import CrmActivity, { CRM_ACTIVITY_TYPES } from '#models/crm_activity'
import Party from '#models/party'
import PartyPolicy from '#policies/party_policy'

export default class CrmActivitiesController {
  async store({ params, request, response, session, auth, bouncer }: HttpContext) {
    const party = await Party.findOrFail(params.partyId)
    await bouncer.with(PartyPolicy).authorize('view', party)

    const type = String(request.input('type', 'note') ?? 'note').trim()
    const subject = String(request.input('subject') ?? '').trim()
    const body = String(request.input('body') ?? '').trim() || null
    const dueAtRaw = String(request.input('dueAt') ?? '').trim()

    if (!subject) {
      session.flash('error', 'Le sujet de l’activité est requis.')
      return response.redirect().back()
    }

    const safeType = CRM_ACTIVITY_TYPES.includes(type as (typeof CRM_ACTIVITY_TYPES)[number])
      ? type
      : 'note'
    const dueAt = dueAtRaw ? DateTime.fromISO(dueAtRaw) : null

    await CrmActivity.create({
      partyId: party.id,
      userId: auth.user!.id,
      type: safeType,
      subject: subject.slice(0, 200),
      body,
      dueAt: dueAt && dueAt.isValid ? dueAt : null,
    })

    session.flash('success', 'Activité ajoutée à la fiche client.')
    return response.redirect().toRoute('parties.show', { id: party.id })
  }

  async toggleComplete({ params, response, session, bouncer }: HttpContext) {
    const activity = await CrmActivity.findOrFail(params.id)
    const party = await Party.findOrFail(activity.partyId)
    await bouncer.with(PartyPolicy).authorize('view', party)

    activity.completedAt = activity.completedAt ? null : DateTime.now()
    await activity.save()

    session.flash('success', activity.completedAt ? 'Activité marquée terminée.' : 'Activité rouverte.')
    return response.redirect().toRoute('parties.show', { id: party.id })
  }
}

