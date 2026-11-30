import type { HttpContext } from '@adonisjs/core/http'
import CompanySetting from '#models/company_setting'
import { manageSettings } from '#abilities/main'
import { companySettingValidator } from '#validators/company_setting'

export default class CompanySettingsController {
  async edit({ view, bouncer }: HttpContext) {
    await bouncer.authorize(manageSettings)
    const setting = await CompanySetting.getSingleton()

    return view.render('pages/settings/company', { setting })
  }

  async update({ request, response, session, bouncer }: HttpContext) {
    await bouncer.authorize(manageSettings)
    const payload = await request.validateUsing(companySettingValidator)
    const setting = await CompanySetting.getSingleton()

    setting.merge({
      name: payload.name,
      address: payload.address ?? null,
      phone: payload.phone ?? null,
      email: payload.email ?? null,
      taxId: payload.taxId ?? null,
      currency: payload.currency,
      defaultVatRate: payload.defaultVatRate,
      invoiceFooter: payload.invoiceFooter ?? null,
    })
    await setting.save()

    session.flash('success', "Paramètres de l'entreprise mis à jour.")
    return response.redirect().toRoute('settings.company.edit')
  }
}
