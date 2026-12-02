import type { HttpContext } from '@adonisjs/core/http'
import SalesDocument from '#models/sales_document'
import CompanySetting from '#models/company_setting'
import DocumentVerificationService from '#services/document_verification_service'

export default class VerifyController {
  async show({ params, request, view }: HttpContext) {
    const number = decodeURIComponent(String(params.number ?? '')).trim()
    const sig = (request.input('sig', '') as string).trim()

    const [doc, settings] = await Promise.all([
      SalesDocument.query().where('number', number).preload('party').first(),
      CompanySetting.getSingleton(),
    ])

    const isAuthentic = doc ? DocumentVerificationService.verifySalesDocument(doc, sig) : false

    return view.render('pages/verify/show', {
      number,
      document: isAuthentic ? doc : null,
      isAuthentic,
      settings,
    })
  }
}

