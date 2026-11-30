import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import Attendance, { ATTENDANCE_STATUSES, ATTENDANCE_STATUS_LABELS } from '#models/attendance'
import User from '#models/user'
import { manageHrDecisions } from '#abilities/main'
import { attendanceValidator } from '#validators/attendance'

export default class AttendancesController {
  async index({ view, request, auth, bouncer }: HttpContext) {
    const user = auth.user!
    const canManage = await bouncer.allows(manageHrDecisions)
    const todayIso = DateTime.now().toISODate()!
    const selectedDate = (request.input('date', todayIso) as string).trim() || todayIso

    const [todayRecord, myHistory] = await Promise.all([
      Attendance.query().where('user_id', user.id).where('work_date', todayIso).first(),
      Attendance.query().where('user_id', user.id).orderBy('work_date', 'desc').limit(30),
    ])

    const [teamAttendances, employees] = canManage
      ? await Promise.all([
          Attendance.query()
            .where('work_date', selectedDate)
            .preload('user')
            .orderBy('check_in', 'asc'),
          User.query().where('is_active', true).orderBy('full_name', 'asc'),
        ])
      : [[], []]

    return view.render('pages/hr/attendances/index', {
      canManage,
      todayIso,
      selectedDate,
      todayRecord,
      myHistory,
      teamAttendances,
      employees,
      statuses: ATTENDANCE_STATUSES,
      statusLabels: ATTENDANCE_STATUS_LABELS,
    })
  }

  async checkIn({ response, session, auth }: HttpContext) {
    const user = auth.user!
    const now = DateTime.now()
    const todayIso = now.toISODate()!
    const timeStr = now.toFormat('HH:mm')

    const existing = await Attendance.query()
      .where('user_id', user.id)
      .where('work_date', todayIso)
      .first()

    if (existing) {
      session.flash('error', 'Vous avez déjà pointé votre arrivée aujourd’hui.')
      return response.redirect().toRoute('hr.attendances.index')
    }

    await Attendance.create({
      userId: user.id,
      workDate: now.startOf('day'),
      checkIn: timeStr,
      status: 'present',
    })

    session.flash('success', `Arrivée enregistrée à ${timeStr}.`)
    return response.redirect().toRoute('hr.attendances.index')
  }

  async checkOut({ response, session, auth }: HttpContext) {
    const user = auth.user!
    const now = DateTime.now()
    const todayIso = now.toISODate()!
    const timeStr = now.toFormat('HH:mm')

    const existing = await Attendance.query()
      .where('user_id', user.id)
      .where('work_date', todayIso)
      .first()

    if (!existing) {
      session.flash('error', 'Pointez d’abord votre arrivée avant votre départ.')
      return response.redirect().toRoute('hr.attendances.index')
    }

    if (existing.checkOut) {
      session.flash('error', 'Votre départ est déjà enregistré pour aujourd’hui.')
      return response.redirect().toRoute('hr.attendances.index')
    }

    existing.checkOut = timeStr
    await existing.save()

    session.flash('success', `Départ enregistré à ${timeStr}.`)
    return response.redirect().toRoute('hr.attendances.index')
  }

  async store({ request, response, session, bouncer }: HttpContext) {
    await bouncer.authorize(manageHrDecisions)
    const payload = await request.validateUsing(attendanceValidator)

    const workDate = DateTime.fromISO(payload.workDate)
    if (!workDate.isValid) {
      session.flash('error', 'Date invalide.')
      return response.redirect().back()
    }

    const dateIso = workDate.toISODate()!
    const existing = await Attendance.query()
      .where('user_id', payload.userId)
      .where('work_date', dateIso)
      .first()

    if (existing) {
      existing.merge({
        checkIn: payload.checkIn ?? null,
        checkOut: payload.checkOut ?? null,
        status: payload.status,
        notes: payload.notes ?? null,
      })
      await existing.save()
    } else {
      await Attendance.create({
        userId: payload.userId,
        workDate: workDate.startOf('day'),
        checkIn: payload.checkIn ?? null,
        checkOut: payload.checkOut ?? null,
        status: payload.status,
        notes: payload.notes ?? null,
      })
    }

    session.flash('success', 'Pointage enregistré.')
    return response.redirect().toRoute('hr.attendances.index', {}, { qs: { date: dateIso } })
  }
}
