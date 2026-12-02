import type User from '#models/user'
import PayrollEntry from '#models/payroll_entry'
import Attendance from '#models/attendance'
import { DateTime } from 'luxon'

export interface MonthlyPayrollSummary {
  user: User
  period: string
  baseSalary: number
  bonuses: number
  advances: number
  salariesPaid: number
  remainingToPay: number
  absencesCount: number
  latesCount: number
}

export default class PayrollService {
  static async getMonthlySummary(user: User, period: string): Promise<MonthlyPayrollSummary> {
    const entries = await PayrollEntry.query().where('user_id', user.id).where('period', period)

    let bonuses = 0
    let advances = 0
    let salariesPaid = 0

    for (const entry of entries) {
      if (entry.type === 'bonus') bonuses += entry.amount
      else if (entry.type === 'advance') advances += entry.amount
      else if (entry.type === 'salary') salariesPaid += entry.amount
    }

    const remainingToPay = Math.max(0, user.baseSalary + bonuses - advances - salariesPaid)

    const startMonth = DateTime.fromFormat(period, 'yyyy-MM').startOf('month')
    const endMonth = startMonth.endOf('month')
    const attendanceRows = startMonth.isValid
      ? await Attendance.query()
          .where('user_id', user.id)
          .whereBetween('work_date', [startMonth.toISODate()!, endMonth.toISODate()!])
          .whereIn('status', ['absent', 'late'])
      : []

    let absencesCount = 0
    let latesCount = 0
    for (const a of attendanceRows) {
      if (a.status === 'absent') absencesCount += 1
      else if (a.status === 'late') latesCount += 1
    }

    return {
      user,
      period,
      baseSalary: user.baseSalary,
      bonuses,
      advances,
      salariesPaid,
      remainingToPay,
      absencesCount,
      latesCount,
    }
  }

  static async getMonthlySummariesForUsers(
    users: User[],
    period: string
  ): Promise<MonthlyPayrollSummary[]> {
    if (users.length === 0) return []

    const userIds = users.map((u) => u.id)
    const startMonth = DateTime.fromFormat(period, 'yyyy-MM').startOf('month')
    const endMonth = startMonth.endOf('month')

    const [rows, attendanceAgg] = await Promise.all([
      PayrollEntry.query()
        .where('period', period)
        .whereIn('user_id', userIds)
        .select('user_id', 'type')
        .sum('amount as total')
        .groupBy('user_id', 'type'),
      startMonth.isValid
        ? Attendance.query()
            .whereIn('user_id', userIds)
            .whereBetween('work_date', [startMonth.toISODate()!, endMonth.toISODate()!])
            .whereIn('status', ['absent', 'late'])
            .select('user_id', 'status')
            .count('* as total')
            .groupBy('user_id', 'status')
        : Promise.resolve([]),
    ])

    const byUser = new Map<number, { bonuses: number; advances: number; salariesPaid: number }>()
    for (const row of rows) {
      const uid = Number(row.userId)
      const totals = byUser.get(uid) ?? { bonuses: 0, advances: 0, salariesPaid: 0 }
      const amount = Number(row.$extras.total ?? 0)
      if (row.type === 'bonus') totals.bonuses += amount
      else if (row.type === 'advance') totals.advances += amount
      else if (row.type === 'salary') totals.salariesPaid += amount
      byUser.set(uid, totals)
    }

    const attByUser = new Map<number, { absencesCount: number; latesCount: number }>()
    for (const row of attendanceAgg) {
      const uid = Number(row.userId)
      const acc = attByUser.get(uid) ?? { absencesCount: 0, latesCount: 0 }
      const total = Number(row.$extras.total ?? 0)
      if (row.status === 'absent') acc.absencesCount += total
      else if (row.status === 'late') acc.latesCount += total
      attByUser.set(uid, acc)
    }

    return users.map((user) => {
      const totals = byUser.get(user.id) ?? { bonuses: 0, advances: 0, salariesPaid: 0 }
      const att = attByUser.get(user.id) ?? { absencesCount: 0, latesCount: 0 }
      const remainingToPay = Math.max(
        0,
        user.baseSalary + totals.bonuses - totals.advances - totals.salariesPaid
      )

      return {
        user,
        period,
        baseSalary: user.baseSalary,
        bonuses: totals.bonuses,
        advances: totals.advances,
        salariesPaid: totals.salariesPaid,
        remainingToPay,
        absencesCount: att.absencesCount,
        latesCount: att.latesCount,
      }
    })
  }
}
