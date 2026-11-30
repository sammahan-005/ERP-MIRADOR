import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import SalesDocument, {
  DOC_TYPES,
  DOC_TYPE_LABELS,
  SALES_STATUS_LABELS,
  type DocType,
} from '#models/sales_document'
import Party from '#models/party'
import Product from '#models/product'
import CompanySetting from '#models/company_setting'
import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS } from '#models/payment'
import SalesDocumentPolicy from '#policies/sales_document_policy'
import SalesWorkflowService from '#services/sales_workflow_service'
import { salesDocumentValidator } from '#validators/sales_document'

export default class SalesDocumentsController {
  async index({ view, request, auth, bouncer }: HttpContext) {
    await bouncer.with(SalesDocumentPolicy).authorize('viewAny')

    const docTypeFilter = (request.input('type', '') as string).trim()
    const statusFilter = (request.input('status', '') as string).trim()
    const search = (request.input('q', '') as string).trim()

    const query = SalesDocument.query()
      .preload('party')
      .preload('user')
      .orderBy('created_at', 'desc')
      .orderBy('id', 'desc')

    if (auth.user?.isSales) {
      query.where('user_id', auth.user.id)
    } else if (auth.user?.isWarehouse) {
      query.where('doc_type', 'order')
    }

    if (docTypeFilter && DOC_TYPES.includes(docTypeFilter as DocType)) {
      query.where('doc_type', docTypeFilter)
    }

    if (statusFilter && statusFilter in SALES_STATUS_LABELS) {
      query.where('status', statusFilter)
    }

    if (search) {
      query.where((q) => {
        q.whereILike('number', `%${search}%`).orWhereHas('party', (pq) => {
          pq.whereILike('name', `%${search}%`)
        })
      })
    }

    const [documents, settings] = await Promise.all([query, CompanySetting.getSingleton()])

    return view.render('pages/sales/index', {
      documents,
      settings,
      docTypeFilter,
      statusFilter,
      search,
      docTypes: DOC_TYPES,
      docTypeLabels: DOC_TYPE_LABELS,
      statusLabels: SALES_STATUS_LABELS,
      statuses: Object.keys(SALES_STATUS_LABELS),
    })
  }

  private async loadFormOptions(user: HttpContext['auth']['user']) {
    const partiesQuery = Party.query().whereIn('type', ['client', 'both']).orderBy('name', 'asc')

    if (user?.isSales) {
      partiesQuery.where('assigned_user_id', user.id)
    }

    const [parties, products, settings] = await Promise.all([
      partiesQuery,
      Product.query().where('is_active', true).orderBy('name', 'asc'),
      CompanySetting.getSingleton(),
    ])

    return { parties, products, settings }
  }

  async create({ view, request, auth, bouncer }: HttpContext) {
    await bouncer.with(SalesDocumentPolicy).authorize('create')

    const defaultType = request.input('type', 'quote') as string
    const docType: DocType = DOC_TYPES.includes(defaultType as DocType)
      ? (defaultType as DocType)
      : 'quote'

    const { parties, products, settings } = await this.loadFormOptions(auth.user)

    return view.render('pages/sales/form', {
      document: null,
      docType,
      docTypes: DOC_TYPES,
      docTypeLabels: DOC_TYPE_LABELS,
      parties,
      products,
      settings,
      today: DateTime.now().toISODate(),
      defaultDueDate: DateTime.now().plus({ days: 30 }).toISODate(),
    })
  }

  async store({ request, response, session, auth, bouncer }: HttpContext) {
    await bouncer.with(SalesDocumentPolicy).authorize('create')
    const payload = await request.validateUsing(salesDocumentValidator)

    if (auth.user?.isSales) {
      const party = await Party.findOrFail(payload.partyId)
      if (party.assignedUserId !== auth.user.id) {
        session.flash('error', "Vous n'êtes pas autorisé à facturer ce client.")
        return response.redirect().back()
      }
    }

    const docType: DocType = payload.docType ?? 'quote'
    const doc = await SalesWorkflowService.createDocument(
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
    return response.redirect().toRoute('sales.show', { id: doc.id })
  }

  async show({ params, view, bouncer }: HttpContext) {
    const doc = await SalesDocument.query()
      .where('id', params.id)
      .preload('party')
      .preload('user')
      .preload('sourceDocument')
      .preload('items', (q) => q.preload('product'))
      .preload('payments', (q) => q.preload('user').orderBy('paid_at', 'desc'))
      .firstOrFail()

    await bouncer.with(SalesDocumentPolicy).authorize('view', doc)
    const settings = await CompanySetting.getSingleton()

    return view.render('pages/sales/show', {
      document: doc,
      settings,
      paymentMethods: PAYMENT_METHODS,
      paymentMethodLabels: PAYMENT_METHOD_LABELS,
      today: DateTime.now().toISODate(),
    })
  }

  async edit({ params, view, auth, bouncer }: HttpContext) {
    const doc = await SalesDocument.query().where('id', params.id).preload('items').firstOrFail()
    await bouncer.with(SalesDocumentPolicy).authorize('update', doc)

    const { parties, products, settings } = await this.loadFormOptions(auth.user)

    return view.render('pages/sales/form', {
      document: doc,
      docType: doc.docType as DocType,
      docTypes: DOC_TYPES,
      docTypeLabels: DOC_TYPE_LABELS,
      parties,
      products,
      settings,
      today: doc.issueDate.toISODate(),
      defaultDueDate: doc.dueDate?.toISODate() ?? '',
    })
  }

  async update({ params, request, response, session, auth, bouncer }: HttpContext) {
    const doc = await SalesDocument.findOrFail(params.id)
    await bouncer.with(SalesDocumentPolicy).authorize('update', doc)

    const payload = await request.validateUsing(salesDocumentValidator)

    if (auth.user?.isSales) {
      const party = await Party.findOrFail(payload.partyId)
      if (party.assignedUserId !== auth.user.id) {
        session.flash('error', "Vous n'êtes pas autorisé à facturer ce client.")
        return response.redirect().back()
      }
    }

    try {
      await SalesWorkflowService.updateDocument(doc, {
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

    return response.redirect().toRoute('sales.show', { id: doc.id })
  }

  async convert({ params, request, response, session, bouncer }: HttpContext) {
    const doc = await SalesDocument.findOrFail(params.id)
    await bouncer.with(SalesDocumentPolicy).authorize('convert', doc)

    const target = request.input('target') as 'order' | 'invoice'
    if (target !== 'order' && target !== 'invoice') {
      session.flash('error', 'Type de document cible invalide.')
      return response.redirect().back()
    }

    try {
      const newDoc = await SalesWorkflowService.convertDocument(doc, target)
      session.flash('success', `${doc.number} converti en ${newDoc.docTypeLabel} ${newDoc.number}.`)
      return response.redirect().toRoute('sales.show', { id: newDoc.id })
    } catch (error) {
      session.flash('error', error instanceof Error ? error.message : 'Conversion impossible.')
      return response.redirect().back()
    }
  }

  async deductStock({ params, response, session, auth, bouncer }: HttpContext) {
    const doc = await SalesDocument.findOrFail(params.id)
    await bouncer.with(SalesDocumentPolicy).authorize('deductStock', doc)

    try {
      await SalesWorkflowService.deductStock(doc, auth.user?.id ?? null)
      session.flash('success', `Stock déduit pour ${doc.number}.`)
    } catch (error) {
      session.flash('error', error instanceof Error ? error.message : 'Déstockage impossible.')
    }

    return response.redirect().toRoute('sales.show', { id: doc.id })
  }

  async cancel({ params, response, session, auth, bouncer }: HttpContext) {
    const doc = await SalesDocument.findOrFail(params.id)
    await bouncer.with(SalesDocumentPolicy).authorize('cancel', doc)

    try {
      await SalesWorkflowService.cancelDocument(doc, auth.user?.id ?? null)
      session.flash('success', `${doc.number} annulé.`)
    } catch (error) {
      session.flash('error', error instanceof Error ? error.message : 'Annulation impossible.')
    }

    return response.redirect().toRoute('sales.show', { id: doc.id })
  }

  async print({ params, view, bouncer }: HttpContext) {
    const doc = await SalesDocument.query()
      .where('id', params.id)
      .preload('party')
      .preload('user')
      .preload('items')
      .firstOrFail()

    await bouncer.with(SalesDocumentPolicy).authorize('view', doc)
    const settings = await CompanySetting.getSingleton()

    return view.render('pages/sales/print', {
      document: doc,
      settings,
    })
  }
}
