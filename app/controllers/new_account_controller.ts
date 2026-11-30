import User, { USER_ROLES, USER_ROLE_LABELS } from '#models/user'
import { signupValidator } from '#validators/user'
import type { HttpContext } from '@adonisjs/core/http'

/**
 * NewAccountController handles user registration.
 */
export default class NewAccountController {
  /**
   * Display the signup page
   */
  async create({ view }: HttpContext) {
    return view.render('pages/auth/signup', {
      roles: USER_ROLES,
      roleLabels: USER_ROLE_LABELS,
    })
  }

  /**
   * Create the user account and authenticate the user
   */
  async store({ request, response, auth, session }: HttpContext) {
    const { fullName, email, role, password } = await request.validateUsing(signupValidator)
    const selectedRole = role ?? 'admin'

    const user = await User.create({
      fullName,
      email,
      password,
      role: selectedRole,
      jobTitle: USER_ROLE_LABELS[selectedRole],
      isActive: true,
    })

    await auth.use('web').login(user)
    session.flash('success', 'Votre compte a été créé avec succès.')
    return response.redirect().toRoute('dashboard')
  }
}
