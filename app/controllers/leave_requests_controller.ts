import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import LeaveRequest, { LEAVE_TYPES, LEAVE_TYPE_LABELS } from '#models/leave_request'
import User from '#models/user'
import LeaveService from '#services/leave_service'
import AuditService from '#services/audit_service'
import { manageHrDecisions } from '#abilities/main'
import { leaveRequestValidator } from '#validators/leave_request'

export default class LeaveRequestsController {
  async index({ view, auth, bouncer }: HttpContext) {
    const user = auth.user!
    const canDecide = await bouncer.allows(manageHrDecisions)

    const myLeaves = await LeaveRequest.query()
      .where('user_id', user.id)
      .preload('approver')
      .orderBy('created_at', 'desc')

    const teamLeaves = canDecide
      ? await LeaveRequest.query()
          .preload('user')
          .preload('approver')
          .orderByRaw("CASE WHEN status = 'pending' THEN 0 ELSE 1 END")
          .orderBy('created_at', 'desc')
      : []

    return view.render('pages/hr/leaves/index', {
      myLeaves,
      teamLeaves,
      canDecide,
      leaveTypes: LEAVE_TYPES,
      leaveTypeLabels: LEAVE_TYPE_LABELS,
      today: DateTime.now().toISODate(),
    })
  }

  async store({ request, response, session, auth }: HttpContext) {
    const payload = await request.validateUsing(leaveRequestValidator)

    const start = DateTime.fromISO(payload.startDate)
    const end = DateTime.fromISO(payload.endDate)

    if (!start.isValid || !end.isValid || end < start) {
      session.flash('error', 'Les dates de congé sont invalides.')
      return response.redirect().back()
    }

    const daysCount = LeaveService.countWorkingDays(start, end)
    if (daysCount <= 0) {
      session.flash('error', 'La période sélectionnée ne contient aucun jour ouvré.')
      return response.redirect().back()
    }

    const user = auth.user!
    if (await LeaveService.hasOverlap(user.id, start, end)) {
      session.flash('error', 'Vous avez déjà une demande de congé sur cette période.')
      return response.redirect().back()
    }

    if (payload.type === 'annual' && daysCount > (user.annualLeaveBalance ?? 0)) {
      session.flash(
        'error',
        `Solde de congés annuels insuffisant (${user.annualLeaveBalance ?? 0} j disponibles, ${daysCount} j demandés).`
      )
      return response.redirect().back()
    }

    await LeaveRequest.create({
      userId: user.id,
      type: payload.type,
      startDate: start,
      endDate: end,
      daysCount,
      reason: payload.reason ?? null,
      status: 'pending',
    })

    session.flash('success', `Demande de congé envoyée (${daysCount} jour(s) ouvré(s)).`)
    return response.redirect().toRoute('hr.leaves.index')
  }

  async decide({ params, request, response, session, auth, bouncer }: HttpContext) {
    await bouncer.authorize(manageHrDecisions)

    const leave = await LeaveRequest.findOrFail(params.id)
    const decision = request.input('decision') as string
    if (decision !== 'approved' && decision !== 'rejected') {
      session.flash('error', 'Décision invalide.')
      return response.redirect().back()
    }

    const note = String(request.input('decisionNote') ?? '').trim() || null

    await db.transaction(async (trx) => {
      const wasPending = leave.status === 'pending'
      leave.status = decision
      leave.approvedBy = auth.user!.id
      leave.decisionNote = note
      await leave.useTransaction(trx).save()

      if (wasPending && decision === 'approved' && leave.type === 'annual') {
        const employee = await User.query({ client: trx }).where('id', leave.userId).first()
        if (employee) {
          employee.annualLeaveBalance = Math.max(
            0,
            (employee.annualLeaveBalance ?? 0) - leave.daysCount
          )
          await employee.useTransaction(trx).save()
        }
      }

      await AuditService.log(
        {
          userId: auth.user!.id,
          action: decision === 'approved' ? 'leave.approve' : 'leave.reject',
          entityType: 'leave_request',
          entityId: leave.id,
          summary: `Congé #${leave.id} (${leave.daysCount}j) ${decision === 'approved' ? 'approuvé' : 'refusé'}`,
        },
        trx
      )
    })

    session.flash(
      'success',
      decision === 'approved' ? 'Demande de congé approuvée.' : 'Demande de congé refusée.'
    )
    return response.redirect().toRoute('hr.leaves.index')
  }
}
