import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import User from '#models/user'
import PayrollEntry, { PAYROLL_TYPES, PAYROLL_TYPE_LABELS } from '#models/payroll_entry'
import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS } from '#models/payment'
import CompanySetting from '#models/company_setting'
import PayrollService from '#services/payroll_service'
import { managePayroll } from '#abilities/main'
import { payrollEntryValidator } from '#validators/payroll_entry'

export default class PayrollController {
  async index({ view, request, auth, bouncer }: HttpContext) {
    const user = auth.user!
    const canManage = await bouncer.allows(managePayroll)

    const periodInput = (request.input('period', '') as string).trim()
    const period = /^\d{4}-\d{2}$/.test(periodInput)
      ? periodInput
      : DateTime.now().toFormat('yyyy-MM')

    const settings = await CompanySetting.getSingleton()

    if (canManage) {
      const employees = await User.query().where('is_active', true).orderBy('full_name', 'asc')
      const summaries = await Promise.all(
        employees.map((emp) => PayrollService.getMonthlySummary(emp, period))
      )
      const entries = await PayrollEntry.query()
        .where('period', period)
        .preload('user')
        .preload('creator')
        .orderBy('paid_at', 'desc')
        .orderBy('id', 'desc')

      return view.render('pages/hr/payroll/index', {
        canManage: true,
        period,
        summaries,
        entries,
        employees,
        settings,
        payrollTypes: PAYROLL_TYPES,
        payrollTypeLabels: PAYROLL_TYPE_LABELS,
        paymentMethods: PAYMENT_METHODS,
        paymentMethodLabels: PAYMENT_METHOD_LABELS,
        today: DateTime.now().toISODate(),
      })
    }

    const mySummary = await PayrollService.getMonthlySummary(user, period)
    const myEntries = await PayrollEntry.query()
      .where('user_id', user.id)
      .where('period', period)
      .preload('creator')
      .orderBy('paid_at', 'desc')
      .orderBy('id', 'desc')

    return view.render('pages/hr/payroll/index', {
      canManage: false,
      period,
      summaries: [mySummary],
      entries: myEntries,
      employees: [],
      settings,
      payrollTypes: PAYROLL_TYPES,
      payrollTypeLabels: PAYROLL_TYPE_LABELS,
      paymentMethods: PAYMENT_METHODS,
      paymentMethodLabels: PAYMENT_METHOD_LABELS,
      today: DateTime.now().toISODate(),
    })
  }

  async store({ request, response, session, auth, bouncer }: HttpContext) {
    await bouncer.authorize(managePayroll)
    const payload = await request.validateUsing(payrollEntryValidator)

    const paidAt = DateTime.fromISO(payload.paidAt)
    if (!paidAt.isValid) {
      session.flash('error', 'Date de paiement invalide.')
      return response.redirect().back()
    }

    await PayrollEntry.create({
      userId: payload.userId,
      createdBy: auth.user!.id,
      type: payload.type,
      period: payload.period,
      amount: payload.amount,
      paidAt,
      method: payload.method,
      notes: payload.notes ?? null,
    })

    session.flash('success', 'Opération de paie enregistrée.')
    return response.redirect().toRoute('hr.payroll.index', {}, { qs: { period: payload.period } })
  }
}
