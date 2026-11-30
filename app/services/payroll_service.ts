import type User from '#models/user'
import PayrollEntry from '#models/payroll_entry'

export interface MonthlyPayrollSummary {
  user: User
  period: string
  baseSalary: number
  bonuses: number
  advances: number
  salariesPaid: number
  remainingToPay: number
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

    return {
      user,
      period,
      baseSalary: user.baseSalary,
      bonuses,
      advances,
      salariesPaid,
      remainingToPay,
    }
  }
}
