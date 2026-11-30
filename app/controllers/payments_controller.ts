import type { HttpContext } from '@adonisjs/core/http'
import SalesDocument from '#models/sales_document'
import SalesDocumentPolicy from '#policies/sales_document_policy'
import SalesWorkflowService from '#services/sales_workflow_service'
import { paymentValidator } from '#validators/payment'

export default class PaymentsController {
  async store({ params, request, response, session, auth, bouncer }: HttpContext) {
    const doc = await SalesDocument.findOrFail(params.id)
    await bouncer.with(SalesDocumentPolicy).authorize('recordPayment', doc)

    const payload = await request.validateUsing(paymentValidator)

    try {
      await SalesWorkflowService.recordPayment(doc, payload, auth.user?.id ?? null)
      session.flash('success', 'Règlement enregistré.')
    } catch (error) {
      session.flash('error', error instanceof Error ? error.message : 'Erreur lors du règlement.')
    }

    return response.redirect().toRoute('sales.show', { id: doc.id })
  }
}
