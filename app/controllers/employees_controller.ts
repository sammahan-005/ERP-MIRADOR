import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import User, { USER_ROLES, USER_ROLE_LABELS } from '#models/user'
import { manageEmployees } from '#abilities/main'
import { createEmployeeValidator, updateEmployeeValidator } from '#validators/employee'

export default class EmployeesController {
  async index({ view, request, bouncer }: HttpContext) {
    await bouncer.authorize(manageEmployees)

    const search = (request.input('q', '') as string).trim()
    const roleFilter = (request.input('role', '') as string).trim()

    const query = User.query().orderBy('is_active', 'desc').orderBy('full_name', 'asc')

    if (search) {
      query.where((q) => {
        q.whereILike('full_name', `%${search}%`)
          .orWhereILike('email', `%${search}%`)
          .orWhereILike('department', `%${search}%`)
          .orWhereILike('job_title', `%${search}%`)
      })
    }

    if (roleFilter && USER_ROLES.includes(roleFilter as (typeof USER_ROLES)[number])) {
      query.where('role', roleFilter)
    }

    const employees = await query

    return view.render('pages/hr/employees/index', {
      employees,
      search,
      roleFilter,
      roles: USER_ROLES,
      roleLabels: USER_ROLE_LABELS,
    })
  }

  async create({ view, bouncer }: HttpContext) {
    await bouncer.authorize(manageEmployees)

    return view.render('pages/hr/employees/form', {
      employee: null,
      roles: USER_ROLES,
      roleLabels: USER_ROLE_LABELS,
    })
  }

  async store({ request, response, session, bouncer }: HttpContext) {
    await bouncer.authorize(manageEmployees)

    const payload = await request.validateUsing(createEmployeeValidator)
    const hiredAt = payload.hiredAt ? DateTime.fromISO(payload.hiredAt) : null

    await User.create({
      fullName: payload.fullName,
      email: payload.email,
      password: payload.password,
      role: payload.role,
      department: payload.department ?? null,
      jobTitle: payload.jobTitle ?? null,
      phone: payload.phone ?? null,
      baseSalary: payload.baseSalary,
      hiredAt: hiredAt && hiredAt.isValid ? hiredAt : null,
      isActive: payload.isActive ?? true,
    })

    session.flash('success', 'Employé créé avec succès.')
    return response.redirect().toRoute('hr.employees.index')
  }

  async edit({ params, view, bouncer }: HttpContext) {
    await bouncer.authorize(manageEmployees)

    const employee = await User.findOrFail(params.id)

    return view.render('pages/hr/employees/form', {
      employee,
      roles: USER_ROLES,
      roleLabels: USER_ROLE_LABELS,
    })
  }

  async update({ params, request, response, session, auth, bouncer }: HttpContext) {
    await bouncer.authorize(manageEmployees)

    const employee = await User.findOrFail(params.id)
    const payload = await request.validateUsing(updateEmployeeValidator, {
      meta: { userId: employee.id },
    })

    const nextActive = Boolean(payload.isActive ?? false)
    if (auth.user?.id === employee.id && !nextActive) {
      session.flash('error', 'Vous ne pouvez pas désactiver votre propre compte.')
      return response.redirect().back()
    }

    const hiredAt = payload.hiredAt ? DateTime.fromISO(payload.hiredAt) : null

    employee.merge({
      fullName: payload.fullName,
      email: payload.email,
      role: payload.role,
      department: payload.department ?? null,
      jobTitle: payload.jobTitle ?? null,
      phone: payload.phone ?? null,
      baseSalary: payload.baseSalary,
      hiredAt: hiredAt && hiredAt.isValid ? hiredAt : null,
      isActive: nextActive,
    })

    if (payload.password) {
      employee.password = payload.password
    }

    await employee.save()

    session.flash('success', 'Fiche employé mise à jour.')
    return response.redirect().toRoute('hr.employees.index')
  }

  async toggleActive({ params, response, session, auth, bouncer }: HttpContext) {
    await bouncer.authorize(manageEmployees)

    const employee = await User.findOrFail(params.id)
    if (auth.user?.id === employee.id) {
      session.flash('error', 'Vous ne pouvez pas désactiver votre propre compte.')
      return response.redirect().back()
    }

    employee.isActive = !employee.isActive
    await employee.save()

    session.flash(
      'success',
      employee.isActive ? 'Compte employé réactivé.' : 'Compte employé désactivé.'
    )
    return response.redirect().toRoute('hr.employees.index')
  }
}
