import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import CompanySetting from '#models/company_setting'
import SalesDocument from '#models/sales_document'
import Product from '#models/product'
import LeaveRequest from '#models/leave_request'
import Attendance from '#models/attendance'
import Opportunity from '#models/opportunity'

export default class DashboardController {
  async index({ view, auth }: HttpContext) {
    const user = auth.user!
    const todayIso = DateTime.now().toISODate()!

    const [settings, todayAttendance, pendingLeavesCount] = await Promise.all([
      CompanySetting.getSingleton(),
      Attendance.query().where('user_id', user.id).where('work_date', todayIso).first(),
      user.canManageHr
        ? LeaveRequest.query()
            .where('status', 'pending')
            .count('* as total')
            .first()
            .then((r) => Number(r?.$extras.total ?? 0))
        : Promise.resolve(0),
    ])

    let stats: Record<string, number> = {}

    if (user.isAdmin || user.isManager || user.isAccountant) {
      const [invoiceAgg, lowStockAgg] = await Promise.all([
        SalesDocument.query()
          .where('doc_type', 'invoice')
          .whereNot('status', 'cancelled')
          .select(
            SalesDocument.query().client.raw('COALESCE(SUM(total_ttc), 0) as total_invoiced'),
            SalesDocument.query().client.raw(
              'COALESCE(SUM(CASE WHEN total_ttc > amount_paid THEN total_ttc - amount_paid ELSE 0 END), 0) as total_unpaid'
            )
          )
          .first(),
        Product.query()
          .where('type', 'product')
          .where('is_active', true)
          .whereRaw('stock_quantity <= stock_alert_threshold')
          .count('* as total')
          .first(),
      ])

      stats = {
        totalInvoiced: Number(invoiceAgg?.$extras.total_invoiced ?? 0),
        totalUnpaid: Number(invoiceAgg?.$extras.total_unpaid ?? 0),
        lowStockCount: Number(lowStockAgg?.$extras.total ?? 0),
        pendingLeavesCount,
      }
    } else if (user.isSales) {
      const [oppAgg, invoiceAgg] = await Promise.all([
        Opportunity.query()
          .where('user_id', user.id)
          .whereNotIn('stage', ['won', 'lost'])
          .count('* as open_count')
          .sum('estimated_amount as pipeline_value')
          .first(),
        SalesDocument.query()
          .where('user_id', user.id)
          .where('doc_type', 'invoice')
          .whereNot('status', 'cancelled')
          .sum('total_ttc as total_invoiced')
          .first(),
      ])

      stats = {
        myPipelineValue: Number(oppAgg?.$extras.pipeline_value ?? 0),
        myOpenOpps: Number(oppAgg?.$extras.open_count ?? 0),
        myInvoiced: Number(invoiceAgg?.$extras.total_invoiced ?? 0),
      }
    } else if (user.isWarehouse) {
      const [lowStockAgg, ordersAgg] = await Promise.all([
        Product.query()
          .where('type', 'product')
          .where('is_active', true)
          .whereRaw('stock_quantity <= stock_alert_threshold')
          .count('* as total')
          .first(),
        SalesDocument.query()
          .where('doc_type', 'order')
          .where('stock_deducted', false)
          .whereNot('status', 'cancelled')
          .count('* as total')
          .first(),
      ])

      stats = {
        lowStockCount: Number(lowStockAgg?.$extras.total ?? 0),
        ordersToPrepare: Number(ordersAgg?.$extras.total ?? 0),
      }
    }

    return view.render('pages/dashboard', {
      settings,
      todayAttendance,
      stats,
    })
  }
}
