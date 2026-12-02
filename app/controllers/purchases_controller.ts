import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import PurchaseDocument, {
  PURCHASE_DOC_TYPES,
  PURCHASE_DOC_TYPE_LABELS,
  PURCHASE_STATUS_LABELS,
  type PurchaseDocType,
} from '#models/purchase_document'
import Party from '#models/party'
import Product from '#models/product'
import CompanySetting from '#models/company_setting'
import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS } from '#models/payment'
import PurchaseDocumentPolicy from '#policies/purchase_document_policy'
import PurchaseWorkflowService from '#services/purchase_workflow_service'
import { purchaseDocumentValidator } from '#validators/purchase_document'
import { paymentValidator } from '#validators/payment'

export default class PurchasesController {
  async index({ view, request, bouncer }: HttpContext) {
    await bouncer.with(PurchaseDocumentPolicy).authorize('viewAny')

    const docTypeFilter = (request.input('type', '') as string).trim()
    const statusFilter = (request.input('status', '') as string).trim()
    const search = (request.input('q', '') as string).trim()
    const page = Math.max(1, Number(request.input('page', 1)) || 1)

    const query = PurchaseDocument.query()
      .preload('party')
      .preload('user')
      .orderBy('created_at', 'desc')
      .orderBy('id', 'desc')

    if (docTypeFilter && PURCHASE_DOC_TYPES.includes(docTypeFilter as PurchaseDocType)) {
      query.where('doc_type', docTypeFilter)
    }

    if (statusFilter && statusFilter in PURCHASE_STATUS_LABELS) {
      query.where('status', statusFilter)
    }

    if (search) {
      query.where((q) => {
        q.whereILike('number', `%${search}%`).orWhereHas('party', (pq) => {
          pq.whereILike('name', `%${search}%`)
        })
      })
    }

    const [documents, settings] = await Promise.all([
      query.paginate(page, 25),
      CompanySetting.getSingleton(),
    ])
    documents.baseUrl(request.url())
    documents.queryString(request.qs())

    return view.render('pages/purchases/index', {
      documents,
      settings,
      docTypeFilter,
      statusFilter,
      search,
      docTypes: PURCHASE_DOC_TYPES,
      docTypeLabels: PURCHASE_DOC_TYPE_LABELS,
      statusLabels: PURCHASE_STATUS_LABELS,
      statuses: Object.keys(PURCHASE_STATUS_LABELS),
    })
  }

  private async loadFormOptions() {
    const [parties, products, settings] = await Promise.all([
      Party.query().whereIn('type', ['supplier', 'both']).orderBy('name', 'asc'),
      Product.query().where('is_active', true).orderBy('name', 'asc'),
      CompanySetting.getSingleton(),
    ])
    return { parties, products, settings }
  }

  async create({ view, request, bouncer }: HttpContext) {
    await bouncer.with(PurchaseDocumentPolicy).authorize('create')

    const defaultType = request.input('type', 'po') as string
    const docType: PurchaseDocType = PURCHASE_DOC_TYPES.includes(defaultType as PurchaseDocType)
      ? (defaultType as PurchaseDocType)
      : 'po'

    const { parties, products, settings } = await this.loadFormOptions()

    return view.render('pages/purchases/form', {
      document: null,
      docType,
      docTypes: PURCHASE_DOC_TYPES,
      docTypeLabels: PURCHASE_DOC_TYPE_LABELS,
      parties,
      products,
      settings,
      today: DateTime.now().toISODate(),
      defaultDueDate: DateTime.now().plus({ days: 30 }).toISODate(),
    })
  }

  async store({ request, response, session, auth, bouncer }: HttpContext) {
    await bouncer.with(PurchaseDocumentPolicy).authorize('create')
    const payload = await request.validateUsing(purchaseDocumentValidator)

    const docType: PurchaseDocType = payload.docType ?? 'po'
    const doc = await PurchaseWorkflowService.createDocument(
      {
        docType,
        partyId: payload.partyId,
        issueDate: payload.issueDate,
        dueDate: payload.dueDate,
        notes: payload.notes,
        items: payload.items,
      },
      auth.user?.id ?? null
    )

    session.flash('success', `${doc.docTypeLabel} ${doc.number} créé avec succès.`)
    return response.redirect().toRoute('purchases.show', { id: doc.id })
  }

  async show({ params, view, bouncer }: HttpContext) {
    const doc = await PurchaseDocument.query()
      .where('id', params.id)
      .preload('party')
      .preload('user')
      .preload('sourceDocument')
      .preload('items', (q) => q.preload('product'))
      .preload('payments', (q) => q.preload('user').orderBy('paid_at', 'desc'))
      .firstOrFail()

    await bouncer.with(PurchaseDocumentPolicy).authorize('view', doc)
    const settings = await CompanySetting.getSingleton()

    return view.render('pages/purchases/show', {
      document: doc,
      settings,
      paymentMethods: PAYMENT_METHODS,
      paymentMethodLabels: PAYMENT_METHOD_LABELS,
      today: DateTime.now().toISODate(),
    })
  }

  async edit({ params, view, bouncer }: HttpContext) {
    const doc = await PurchaseDocument.query()
      .where('id', params.id)
      .preload('items')
      .firstOrFail()
    await bouncer.with(PurchaseDocumentPolicy).authorize('update', doc)

    const { parties, products, settings } = await this.loadFormOptions()

    return view.render('pages/purchases/form', {
      document: doc,
      docType: doc.docType as PurchaseDocType,
      docTypes: PURCHASE_DOC_TYPES,
      docTypeLabels: PURCHASE_DOC_TYPE_LABELS,
      parties,
      products,
      settings,
      today: doc.issueDate.toISODate(),
      defaultDueDate: doc.dueDate?.toISODate() ?? '',
    })
  }

  async update({ params, request, response, session, bouncer }: HttpContext) {
    const doc = await PurchaseDocument.findOrFail(params.id)
    await bouncer.with(PurchaseDocumentPolicy).authorize('update', doc)

    const payload = await request.validateUsing(purchaseDocumentValidator)

    try {
      await PurchaseWorkflowService.updateDocument(doc, {
        partyId: payload.partyId,
        issueDate: payload.issueDate,
        dueDate: payload.dueDate,
        notes: payload.notes,
        items: payload.items,
      })
      session.flash('success', `${doc.number} mis à jour.`)
    } catch (error) {
      session.flash(
        'error',
        error instanceof Error ? error.message : 'Erreur lors de la mise à jour.'
      )
    }

    return response.redirect().toRoute('purchases.show', { id: doc.id })
  }

  async convert({ params, request, response, session, auth, bouncer }: HttpContext) {
    const doc = await PurchaseDocument.findOrFail(params.id)
    await bouncer.with(PurchaseDocumentPolicy).authorize('convert', doc)

    const target = request.input('target') as 'receipt' | 'supplier_invoice'
    if (target !== 'receipt' && target !== 'supplier_invoice') {
      session.flash('error', 'Type de document cible invalide.')
      return response.redirect().back()
    }

    try {
      const newDoc = await PurchaseWorkflowService.convertDocument(
        doc,
        target,
        auth.user?.id ?? null
      )
      session.flash('success', `${doc.number} converti en ${newDoc.docTypeLabel} ${newDoc.number}.`)
      return response.redirect().toRoute('purchases.show', { id: newDoc.id })
    } catch (error) {
      session.flash('error', error instanceof Error ? error.message : 'Conversion impossible.')
      return response.redirect().back()
    }
  }

  async receiveStock({ params, response, session, auth, bouncer }: HttpContext) {
    const doc = await PurchaseDocument.findOrFail(params.id)
    await bouncer.with(PurchaseDocumentPolicy).authorize('receiveStock', doc)

    try {
      await PurchaseWorkflowService.receiveStock(doc, auth.user?.id ?? null)
      session.flash('success', `Stock réceptionné pour ${doc.number}.`)
    } catch (error) {
      session.flash('error', error instanceof Error ? error.message : 'Réception impossible.')
    }

    return response.redirect().toRoute('purchases.show', { id: doc.id })
  }

  async cancel({ params, response, session, auth, bouncer }: HttpContext) {
    const doc = await PurchaseDocument.findOrFail(params.id)
    await bouncer.with(PurchaseDocumentPolicy).authorize('cancel', doc)

    try {
      await PurchaseWorkflowService.cancelDocument(doc, auth.user?.id ?? null)
      session.flash('success', `${doc.number} annulé.`)
    } catch (error) {
      session.flash('error', error instanceof Error ? error.message : 'Annulation impossible.')
    }

    return response.redirect().toRoute('purchases.show', { id: doc.id })
  }

  async recordPayment({ params, request, response, session, auth, bouncer }: HttpContext) {
    const doc = await PurchaseDocument.findOrFail(params.id)
    await bouncer.with(PurchaseDocumentPolicy).authorize('recordPayment', doc)

    const payload = await request.validateUsing(paymentValidator)

    try {
      await PurchaseWorkflowService.recordPayment(doc, payload, auth.user?.id ?? null)
      session.flash('success', 'Règlement fournisseur enregistré.')
    } catch (error) {
      session.flash('error', error instanceof Error ? error.message : 'Erreur lors du règlement.')
    }

    return response.redirect().toRoute('purchases.show', { id: doc.id })
  }
}

