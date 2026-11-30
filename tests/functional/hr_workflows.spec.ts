import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { DateTime } from 'luxon'
import User from '#models/user'
import PayrollEntry from '#models/payroll_entry'
import PayrollService from '#services/payroll_service'
import LeaveRequest from '#models/leave_request'
import Attendance from '#models/attendance'

test.group('RH : Paie, Congés & Pointage', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('calcule correctement le reste à payer mensuel après prime, avance et salaire', async ({
    assert,
  }) => {
    const employee = await User.create({
      fullName: 'Jean Mbarga',
      email: 'jean.mbarga@erp.test',
      password: 'password123',
      role: 'staff',
      baseSalary: 250000,
      isActive: true,
    })

    const period = '2026-11'
    await PayrollEntry.create({
      userId: employee.id,
      type: 'bonus',
      period,
      amount: 50000,
      paidAt: DateTime.now(),
      method: 'cash',
    })

    await PayrollEntry.create({
      userId: employee.id,
      type: 'advance',
      period,
      amount: 80000,
      paidAt: DateTime.now(),
      method: 'mobile_money',
    })

    const summary = await PayrollService.getMonthlySummary(employee, period)
    assert.equal(summary.baseSalary, 250000)
    assert.equal(summary.bonuses, 50000)
    assert.equal(summary.advances, 80000)
    assert.equal(summary.remainingToPay, 220000)
  })

  test('enregistre un congé et un pointage journalier unique', async ({ assert }) => {
    const employee = await User.create({
      fullName: 'Awa Diallo',
      email: 'awa.diallo@erp.test',
      password: 'password123',
      role: 'sales',
      isActive: true,
    })

    const leave = await LeaveRequest.create({
      userId: employee.id,
      type: 'annual',
      startDate: DateTime.fromISO('2026-12-01'),
      endDate: DateTime.fromISO('2026-12-05'),
      daysCount: 5,
      status: 'pending',
    })
    assert.equal(leave.status, 'pending')

    const attendance = await Attendance.create({
      userId: employee.id,
      workDate: DateTime.fromISO('2026-11-30'),
      checkIn: '08:15',
      status: 'present',
    })
    assert.equal(attendance.checkIn, '08:15')
  })
})
