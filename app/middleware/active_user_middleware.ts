import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

/**
 * Ensures the authenticated user still has an active account.
 * If an administrator deactivates an employee, their active session is terminated.
 */
export default class ActiveUserMiddleware {
  async handle({ auth, response, session }: HttpContext, next: NextFn) {
    const user = auth.user
    if (user && !user.isActive) {
      await auth.use('web').logout()
      session.flash('error', 'Votre compte a été désactivé. Contactez un administrateur.')
      return response.redirect().toRoute('session.create')
    }

    return next()
  }
}
