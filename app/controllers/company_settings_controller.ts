import type { HttpContext } from '@adonisjs/core/http'
import CompanySetting from '#models/company_setting'
import AuditService from '#services/audit_service'
import { manageSettings } from '#abilities/main'
import { companySettingValidator } from '#validators/company_setting'

export default class CompanySettingsController {
  async edit({ view, bouncer }: HttpContext) {
    await bouncer.authorize(manageSettings)
    const setting = await CompanySetting.getSingleton()

    return view.render('pages/settings/company', { setting })
  }

  async update({ request, response, session, auth, bouncer }: HttpContext) {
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

    await AuditService.log({
      userId: auth.user?.id ?? null,
      action: 'settings.update',
      entityType: 'company_setting',
      entityId: setting.id,
      summary: `Paramètres entreprise mis à jour (${setting.name}, ${setting.currency})`,
    })

    session.flash('success', "Paramètres de l'entreprise mis à jour.")
    return response.redirect().toRoute('settings.company.edit')
  }
}
