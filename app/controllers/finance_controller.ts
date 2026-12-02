import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import SalesDocument from '#models/sales_document'
import Payment from '#models/payment'
import SupplierPayment from '#models/supplier_payment'
import PayrollEntry from '#models/payroll_entry'
import CompanySetting from '#models/company_setting'
import { managePayments } from '#abilities/main'

export default class FinanceController {
  async aging({ view, bouncer }: HttpContext) {
    await bouncer.authorize(managePayments)

    const [openInvoices, settings] = await Promise.all([
      SalesDocument.query()
        .where('doc_type', 'invoice')
        .whereIn('status', ['unpaid', 'partial'])
        .preload('party')
        .orderBy('due_date', 'asc'),
      CompanySetting.getSingleton(),
    ])

    const today = DateTime.now().startOf('day')
    const buckets = {
      upcoming: { label: 'À échoir', total: 0, count: 0 },
      days1to30: { label: '1 à 30 j', total: 0, count: 0 },
      days31to60: { label: '31 à 60 j', total: 0, count: 0 },
      over60: { label: '+ 60 j', total: 0, count: 0 },
    }

    const rows = openInvoices.map((inv) => {
      const remaining = inv.remainingAmount
      const daysOverdue = inv.dueDate
        ? Math.floor(today.diff(inv.dueDate.startOf('day'), 'days').days)
        : 0

      if (daysOverdue <= 0) {
        buckets.upcoming.total += remaining
        buckets.upcoming.count += 1
      } else if (daysOverdue <= 30) {
        buckets.days1to30.total += remaining
        buckets.days1to30.count += 1
      } else if (daysOverdue <= 60) {
        buckets.days31to60.total += remaining
        buckets.days31to60.count += 1
      } else {
        buckets.over60.total += remaining
        buckets.over60.count += 1
      }

      return {
        document: inv,
        remaining,
        daysOverdue: Math.max(0, daysOverdue),
      }
    })

    const totalReceivable = rows.reduce((acc, r) => acc + r.remaining, 0)

    return view.render('pages/finance/aging', {
      rows,
      buckets,
      totalReceivable,
      settings,
    })
  }

  async cashflow({ view, bouncer }: HttpContext) {
    await bouncer.authorize(managePayments)

    const now = DateTime.now().startOf('month')
    const months: string[] = []
    for (let i = 5; i >= 0; i--) {
      months.push(now.minus({ months: i }).toFormat('yyyy-MM'))
    }
    const startIso = now.minus({ months: 5 }).toISODate()!

    const [payments, supplierPayments, payrollEntries, settings] = await Promise.all([
      Payment.query().where('paid_at', '>=', startIso),
      SupplierPayment.query().where('paid_at', '>=', startIso),
      PayrollEntry.query().whereIn('period', months),
      CompanySetting.getSingleton(),
    ])

    const byMonth = new Map<string, { inflow: number; outflow: number }>()
    for (const m of months) {
      byMonth.set(m, { inflow: 0, outflow: 0 })
    }

    for (const p of payments) {
      const key = p.paidAt.toFormat('yyyy-MM')
      const entry = byMonth.get(key)
      if (entry) entry.inflow += p.amount
    }

    for (const sp of supplierPayments) {
      const key = sp.paidAt.toFormat('yyyy-MM')
      const entry = byMonth.get(key)
      if (entry) entry.outflow += sp.amount
    }

    for (const pe of payrollEntries) {
      if (pe.type === 'salary' || pe.type === 'advance' || pe.type === 'bonus') {
        const entry = byMonth.get(pe.period)
        if (entry) entry.outflow += pe.amount
      }
    }

    const monthlyRows = months.map((m) => {
      const data = byMonth.get(m)!
      return {
        month: m,
        inflow: data.inflow,
        outflow: data.outflow,
        net: data.inflow - data.outflow,
      }
    })

    const totalInflow = monthlyRows.reduce((acc, r) => acc + r.inflow, 0)
    const totalOutflow = monthlyRows.reduce((acc, r) => acc + r.outflow, 0)

    return view.render('pages/finance/cashflow', {
      monthlyRows,
      totalInflow,
      totalOutflow,
      totalNet: totalInflow - totalOutflow,
      settings,
    })
  }
}

