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
      const [invoices, lowStockProducts] = await Promise.all([
        SalesDocument.query().where('doc_type', 'invoice').whereNot('status', 'cancelled'),
        Product.query()
          .where('type', 'product')
          .where('is_active', true)
          .whereRaw('stock_quantity <= stock_alert_threshold'),
      ])

      const totalInvoiced = invoices.reduce((acc, d) => acc + d.totalTtc, 0)
      const totalUnpaid = invoices.reduce((acc, d) => acc + d.remainingAmount, 0)

      stats = {
        totalInvoiced,
        totalUnpaid,
        lowStockCount: lowStockProducts.length,
        pendingLeavesCount,
      }
    } else if (user.isSales) {
      const [myOpps, myInvoices] = await Promise.all([
        Opportunity.query().where('user_id', user.id).whereNotIn('stage', ['won', 'lost']),
        SalesDocument.query()
          .where('user_id', user.id)
          .where('doc_type', 'invoice')
          .whereNot('status', 'cancelled'),
      ])

      stats = {
        myPipelineValue: myOpps.reduce((acc, o) => acc + o.estimatedAmount, 0),
        myOpenOpps: myOpps.length,
        myInvoiced: myInvoices.reduce((acc, d) => acc + d.totalTtc, 0),
      }
    } else if (user.isWarehouse) {
      const [lowStockProducts, ordersToPrepare] = await Promise.all([
        Product.query()
          .where('type', 'product')
          .where('is_active', true)
          .whereRaw('stock_quantity <= stock_alert_threshold'),
        SalesDocument.query()
          .where('doc_type', 'order')
          .where('stock_deducted', false)
          .whereNot('status', 'cancelled'),
      ])

      stats = {
        lowStockCount: lowStockProducts.length,
        ordersToPrepare: ordersToPrepare.length,
      }
    }

    return view.render('pages/dashboard', {
      settings,
      todayAttendance,
      stats,
    })
  }
}
