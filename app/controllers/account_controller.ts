import type { HttpContext } from '@adonisjs/core/http'
import hash from '@adonisjs/core/services/hash'
import CompanySetting from '#models/company_setting'
import { updatePasswordValidator, updateProfileValidator } from '#validators/user'

export default class AccountController {
  async edit({ view, auth }: HttpContext) {
    const user = auth.getUserOrFail()
    const settings = await CompanySetting.getSingleton()

    return view.render('pages/account/edit', {
      user,
      settings,
    })
  }

  async updateProfile({ request, response, session, auth }: HttpContext) {
    const user = auth.getUserOrFail()
    const payload = await request.validateUsing(updateProfileValidator, {
      meta: { userId: user.id },
    })

    user.merge({
      fullName: payload.fullName,
      email: payload.email,
      phone: payload.phone ?? null,
    })
    await user.save()

    session.flash('success', 'Vos informations personnelles ont été mises à jour.')
    return response.redirect().toRoute('account.edit')
  }

  async updatePassword({ request, response, session, auth }: HttpContext) {
    const user = auth.getUserOrFail()
    const payload = await request.validateUsing(updatePasswordValidator)

    const isValid = await hash.verify(user.password, payload.currentPassword)
    if (!isValid) {
      session.flash('error', 'Le mot de passe actuel est incorrect.')
      return response.redirect().toRoute('account.edit')
    }

    user.password = payload.password
    await user.save()

    session.flash('success', 'Votre mot de passe a été modifié avec succès.')
    return response.redirect().toRoute('account.edit')
  }
}

