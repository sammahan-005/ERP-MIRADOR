import User, { USER_ROLE_LABELS, type UserRole } from '#models/user'
import { signupValidator } from '#validators/user'
import type { HttpContext } from '@adonisjs/core/http'

/**
 * NewAccountController handles user self-registration.
 * - The very first account registered becomes 'admin' (initial administrator).
 * - Every subsequent self-registered account receives the least-privileged
 *   role 'staff' (Employé). Only an Admin or Manager can promote their role
 *   from the HR > Employees module.
 */
export default class NewAccountController {
  private async hasExistingUsers(): Promise<boolean> {
    const first = await User.query().select('id').first()
    return Boolean(first)
  }

  /**
   * Display the signup page
   */
  async create({ view }: HttpContext) {
    return view.render('pages/auth/signup')
  }

  /**
   * Create the user account and authenticate the user
   */
  async store({ request, response, auth, session }: HttpContext) {
    const { fullName, email, password } = await request.validateUsing(signupValidator)
    const isFirstUser = !(await this.hasExistingUsers())
    const assignedRole: UserRole = isFirstUser ? 'admin' : 'staff'

    const user = await User.create({
      fullName,
      email,
      password,
      role: assignedRole,
      jobTitle: USER_ROLE_LABELS[assignedRole],
      isActive: true,
    })

    await auth.use('web').login(user)
    session.flash('showOnboarding', true)
    session.flash(
      'success',
      isFirstUser
        ? 'Compte administrateur initial créé avec succès.'
        : 'Votre compte collaborateur a été créé. Un administrateur pourra ajuster vos habilitations.'
    )
    return response.redirect().toRoute('dashboard')
  }
}
