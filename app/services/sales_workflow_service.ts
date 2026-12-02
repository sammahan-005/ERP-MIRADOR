import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import SalesDocument, { DOC_TYPE_PREFIXES, type DocType } from '#models/sales_document'
import SalesDocumentItem from '#models/sales_document_item'
import Product from '#models/product'
import Opportunity from '#models/opportunity'
import Payment, { type PaymentMethod } from '#models/payment'
import DocumentNumberingService from '#services/document_numbering_service'
import StockService from '#services/stock_service'
import AuditService from '#services/audit_service'

export interface SalesLineInput {
  productId?: number | null
  description: string
  quantity: number
  unitPrice: number
  vatRate: number
  discountRate?: number
}

export interface SalesDocumentPayload {
  docType: DocType
  partyId: number
  issueDate: string
  dueDate?: string | null
  notes?: string | null
  opportunityId?: number | null
  globalDiscountRate?: number
  items: SalesLineInput[]
}

export default class SalesWorkflowService {
  private static computeLines(items: SalesLineInput[], globalDiscountRate = 0) {
    let subtotalHt = 0
    let totalVat = 0
    let totalTtc = 0
    const safeGlobalDiscount = Math.min(100, Math.max(0, Math.round(globalDiscountRate)))

    const computed = items.map((item) => {
      const discountRate = Math.min(100, Math.max(0, Math.round(item.discountRate ?? 0)))
      const grossHt = item.quantity * item.unitPrice
      const lineTotalHt = Math.round((grossHt * (100 - discountRate)) / 100)
      const discountedHt = Math.round((lineTotalHt * (100 - safeGlobalDiscount)) / 100)
      const lineTotalVat = Math.round((discountedHt * item.vatRate) / 100)
      const lineTotalTtc = discountedHt + lineTotalVat

      subtotalHt += discountedHt
      totalVat += lineTotalVat
      totalTtc += lineTotalTtc

      return {
        productId: item.productId ?? null,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        vatRate: item.vatRate,
        discountRate,
        lineTotalHt,
        lineTotalVat,
        lineTotalTtc,
      }
    })

    return { computed, subtotalHt, totalVat, totalTtc, globalDiscountRate: safeGlobalDiscount }
  }

  private static defaultStatusFor(docType: DocType): string {
    if (docType === 'invoice') return 'unpaid'
    if (docType === 'order') return 'confirmed'
    if (docType === 'delivery_note') return 'delivered'
    if (docType === 'credit_note') return 'credited'
    return 'draft'
  }

  static async markSent(doc: SalesDocument, userId: number | null = null): Promise<SalesDocument> {
    if (doc.docType !== 'quote') {
      throw new Error('Seuls les devis peuvent être marqués comme envoyés.')
    }
    if (doc.status !== 'draft') {
      throw new Error('Seul un devis en brouillon peut être envoyé.')
    }
    doc.status = 'sent'
    await doc.save()
    await AuditService.log({
      userId: userId ?? doc.userId,
      action: 'sales.send',
      entityType: 'sales_document',
      entityId: doc.id,
      summary: `Devis ${doc.number} marqué envoyé`,
    })
    return doc
  }

  static async markRejected(doc: SalesDocument, userId: number | null = null): Promise<SalesDocument> {
    if (doc.docType !== 'quote') {
      throw new Error('Seuls les devis peuvent être marqués comme refusés.')
    }
    if (doc.status !== 'draft' && doc.status !== 'sent') {
      throw new Error('Ce devis ne peut plus être refusé.')
    }
    doc.status = 'rejected'
    await doc.save()
    await AuditService.log({
      userId: userId ?? doc.userId,
      action: 'sales.reject',
      entityType: 'sales_document',
      entityId: doc.id,
      summary: `Devis ${doc.number} marqué refusé`,
    })
    return doc
  }

  static async createDocument(
    payload: SalesDocumentPayload,
    userId: number | null
  ): Promise<SalesDocument> {
    return db.transaction(async (trx) => {
      const prefix = DOC_TYPE_PREFIXES[payload.docType]
      const number = await DocumentNumberingService.nextNumber(prefix, { yearly: true, trx })
      const { computed, subtotalHt, totalVat, totalTtc, globalDiscountRate } = this.computeLines(
        payload.items,
        payload.globalDiscountRate ?? 0
      )

      const productIds = computed.map((l) => l.productId).filter((id): id is number => Boolean(id))
      const products = productIds.length
        ? await Product.query({ client: trx }).whereIn('id', productIds)
        : []
      const costMap = new Map(products.map((p) => [p.id, p.costPrice]))

      const issueDate = DateTime.fromISO(payload.issueDate)
      const dueDate = payload.dueDate ? DateTime.fromISO(payload.dueDate) : null

      const doc = await SalesDocument.create(
        {
          docType: payload.docType,
          number,
          partyId: payload.partyId,
          userId,
          opportunityId: payload.opportunityId ?? null,
          status: 'draft',
          issueDate: issueDate.isValid ? issueDate : DateTime.now(),
          dueDate: dueDate && dueDate.isValid ? dueDate : null,
          globalDiscountRate,
          subtotalHt,
          totalVat,
          totalTtc,
          amountPaid: 0,
          stockDeducted: false,
          notes: payload.notes ?? null,
        },
        { client: trx }
      )

      for (const line of computed) {
        await SalesDocumentItem.create(
          {
            salesDocumentId: doc.id,
            costPriceSnapshot: line.productId ? (costMap.get(line.productId) ?? 0) : 0,
            ...line,
          },
          { client: trx }
        )
      }

      return doc
    })
  }

  static async updateDocument(
    doc: SalesDocument,
    payload: Omit<SalesDocumentPayload, 'docType' | 'opportunityId'>
  ): Promise<SalesDocument> {
    if (doc.status !== 'draft') {
      throw new Error('Seuls les documents en brouillon peuvent être modifiés.')
    }

    return db.transaction(async (trx) => {
      const { computed, subtotalHt, totalVat, totalTtc, globalDiscountRate } = this.computeLines(
        payload.items,
        payload.globalDiscountRate ?? 0
      )
      const productIds = computed.map((l) => l.productId).filter((id): id is number => Boolean(id))
      const products = productIds.length
        ? await Product.query({ client: trx }).whereIn('id', productIds)
        : []
      const costMap = new Map(products.map((p) => [p.id, p.costPrice]))

      const issueDate = DateTime.fromISO(payload.issueDate)
      const dueDate = payload.dueDate ? DateTime.fromISO(payload.dueDate) : null

      doc.merge({
        partyId: payload.partyId,
        issueDate: issueDate.isValid ? issueDate : doc.issueDate,
        dueDate: dueDate && dueDate.isValid ? dueDate : null,
        globalDiscountRate,
        subtotalHt,
        totalVat,
        totalTtc,
        notes: payload.notes ?? null,
      })
      await doc.useTransaction(trx).save()

      await SalesDocumentItem.query({ client: trx }).where('sales_document_id', doc.id).delete()

      for (const line of computed) {
        await SalesDocumentItem.create(
          {
            salesDocumentId: doc.id,
            costPriceSnapshot: line.productId ? (costMap.get(line.productId) ?? 0) : 0,
            ...line,
          },
          { client: trx }
        )
      }

      return doc
    })
  }

  static async convertDocument(
    source: SalesDocument,
    targetType: 'order' | 'delivery_note' | 'invoice' | 'credit_note',
    userId: number | null = null
  ): Promise<SalesDocument> {
    const allowedTargets: Record<string, string[]> = {
      quote: ['order', 'invoice'],
      order: ['delivery_note', 'invoice'],
      invoice: ['credit_note'],
    }

    const allowed = allowedTargets[source.docType] ?? []
    if (!allowed.includes(targetType)) {
      throw new Error(`Conversion de ${source.docTypeLabel} vers "${targetType}" non autorisée.`)
    }
    if (source.status === 'cancelled' || source.status === 'rejected' || source.status === 'credited') {
      throw new Error('Ce document ne peut pas être converti dans son statut actuel.')
    }

    return db.transaction(async (trx) => {
      const sourceItems = await SalesDocumentItem.query({ client: trx }).where(
        'sales_document_id',
        source.id
      )
      const prefix = DOC_TYPE_PREFIXES[targetType]
      const number = await DocumentNumberingService.nextNumber(prefix, { yearly: true, trx })

      if (source.docType === 'quote' && (source.status === 'draft' || source.status === 'sent')) {
        source.status = 'accepted'
        await source.useTransaction(trx).save()
      }

      let stockDeducted = source.docType === 'order' ? Boolean(source.stockDeducted) : false

      if (targetType === 'order') {
        for (const item of sourceItems) {
          if (!item.productId) continue
          const pQuery = Product.query({ client: trx }).where('id', item.productId)
          if (trx.dialect.name === 'postgres') pQuery.forUpdate()
          const product = await pQuery.first()
          if (!product || product.type !== 'product') continue

          product.reservedQuantity = (product.reservedQuantity ?? 0) + item.quantity
          await product.useTransaction(trx).save()
        }
      }

      if (targetType === 'delivery_note' && !source.stockDeducted) {
        for (const item of sourceItems) {
          if (!item.productId) continue
          const product = await Product.query({ client: trx }).where('id', item.productId).first()
          if (!product || product.type !== 'product') continue

          await StockService.recordMovement(
            {
              productId: product.id,
              userId: userId ?? source.userId,
              type: 'out',
              quantity: item.quantity,
              reason: `Sortie sur bon de livraison`,
              reference: number,
            },
            trx
          )

          if (source.status === 'confirmed' || source.status === 'prepared') {
            const pQuery = Product.query({ client: trx }).where('id', item.productId)
            if (trx.dialect.name === 'postgres') pQuery.forUpdate()
            const locked = await pQuery.first()
            if (locked) {
              locked.reservedQuantity = Math.max(0, (locked.reservedQuantity ?? 0) - item.quantity)
              await locked.useTransaction(trx).save()
            }
          }
        }
        stockDeducted = true
        source.stockDeducted = true
        if (source.status === 'draft' || source.status === 'confirmed') {
          source.status = 'prepared'
        }
        await source.useTransaction(trx).save()
      }

      if (targetType === 'credit_note') {
        if (source.stockDeducted) {
          for (const item of sourceItems) {
            if (!item.productId) continue
            const product = await Product.query({ client: trx }).where('id', item.productId).first()
            if (!product || product.type !== 'product') continue

            await StockService.recordMovement(
              {
                productId: product.id,
                userId: userId ?? source.userId,
                type: 'in',
                quantity: item.quantity,
                reason: `Retour suite à avoir ${number}`,
                reference: number,
              },
              trx
            )
          }
          source.stockDeducted = false
        }
        source.status = 'credited'
        await source.useTransaction(trx).save()
      }

      const targetDoc = await SalesDocument.create(
        {
          docType: targetType,
          number,
          partyId: source.partyId,
          userId: source.userId,
          sourceDocumentId: source.id,
          opportunityId: source.opportunityId,
          status: this.defaultStatusFor(targetType),
          issueDate: DateTime.now(),
          dueDate:
            targetType === 'invoice' ? DateTime.now().plus({ days: 30 }) : null,
          subtotalHt: source.subtotalHt,
          totalVat: source.totalVat,
          totalTtc: source.totalTtc,
          amountPaid: 0,
          stockDeducted,
          notes:
            targetType === 'credit_note'
              ? `Avoir sur facture ${source.number}`
              : source.notes,
        },
        { client: trx }
      )

      for (const item of sourceItems) {
        await SalesDocumentItem.create(
          {
            salesDocumentId: targetDoc.id,
            productId: item.productId,
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            vatRate: item.vatRate,
            lineTotalHt: item.lineTotalHt,
            lineTotalVat: item.lineTotalVat,
            lineTotalTtc: item.lineTotalTtc,
          },
          { client: trx }
        )
      }

      if (targetType === 'invoice' && source.opportunityId) {
        const opp = await Opportunity.query({ client: trx })
          .where('id', source.opportunityId)
          .first()
        if (opp && opp.stage !== 'won') {
          opp.stage = 'won'
          await opp.useTransaction(trx).save()
        }
      }

      await AuditService.log(
        {
          userId: userId ?? source.userId,
          action: 'sales.convert',
          entityType: 'sales_document',
          entityId: targetDoc.id,
          summary: `${source.number} converti en ${targetDoc.number}`,
        },
        trx
      )

      return targetDoc
    })
  }

  /**
   * Émet un avoir total ou partiel sur une facture, avec réintégration proportionnelle du stock.
   */
  static async createCreditNote(
    source: SalesDocument,
    selections: { itemId: number; quantity: number }[],
    userId: number | null = null
  ): Promise<SalesDocument> {
    if (source.docType !== 'invoice') {
      throw new Error('Un avoir ne peut être émis que sur une facture.')
    }
    if (source.status === 'cancelled' || source.status === 'credited') {
      throw new Error('Cette facture ne peut pas recevoir d’avoir dans son statut actuel.')
    }

    return db.transaction(async (trx) => {
      const sourceItems = await SalesDocumentItem.query({ client: trx }).where(
        'sales_document_id',
        source.id
      )
      const qtyByItemId = new Map<number, number>()
      for (const sel of selections) {
        if (sel.quantity > 0) {
          qtyByItemId.set(sel.itemId, Math.round(sel.quantity))
        }
      }

      const linesInput: (SalesLineInput & { costPriceSnapshot: number })[] = []
      for (const item of sourceItems) {
        const reqQty = qtyByItemId.get(item.id) ?? 0
        if (reqQty <= 0) continue
        if (reqQty > item.quantity) {
          throw new Error(
            `La quantité à créditer pour "${item.description}" (${reqQty}) dépasse la quantité facturée (${item.quantity}).`
          )
        }
        linesInput.push({
          productId: item.productId,
          description: item.description,
          quantity: reqQty,
          unitPrice: item.unitPrice,
          vatRate: item.vatRate,
          discountRate: item.discountRate ?? 0,
          costPriceSnapshot: item.costPriceSnapshot ?? 0,
        })
      }

      if (linesInput.length === 0) {
        throw new Error('Sélectionnez au moins une quantité supérieure à 0 pour émettre un avoir.')
      }

      const existingCreditsAgg = await SalesDocument.query({ client: trx })
        .where('source_document_id', source.id)
        .where('doc_type', 'credit_note')
        .whereNot('status', 'cancelled')
        .sum('total_ttc as total')
        .first()
      const alreadyCredited = Number(existingCreditsAgg?.$extras.total ?? 0)

      const { computed, subtotalHt, totalVat, totalTtc, globalDiscountRate } = this.computeLines(
        linesInput,
        source.globalDiscountRate ?? 0
      )

      if (alreadyCredited + totalTtc > source.totalTtc) {
        throw new Error(
          `Le total des avoirs (${alreadyCredited + totalTtc}) dépasse le montant de la facture (${source.totalTtc}).`
        )
      }

      const number = await DocumentNumberingService.nextNumber(DOC_TYPE_PREFIXES.credit_note, {
        yearly: true,
        trx,
      })

      let stockReintegrated = false
      if (source.stockDeducted) {
        for (const line of computed) {
          if (!line.productId) continue
          const product = await Product.query({ client: trx }).where('id', line.productId).first()
          if (!product || product.type !== 'product') continue

          await StockService.recordMovement(
            {
              productId: product.id,
              userId: userId ?? source.userId,
              type: 'in',
              quantity: line.quantity,
              reason: `Retour suite à avoir ${number}`,
              reference: number,
            },
            trx
          )
          stockReintegrated = true
        }
      }

      const isTotalCredit = alreadyCredited + totalTtc >= source.totalTtc
      if (isTotalCredit) {
        source.status = 'credited'
        if (stockReintegrated) {
          source.stockDeducted = false
        }
        await source.useTransaction(trx).save()
      }

      const creditDoc = await SalesDocument.create(
        {
          docType: 'credit_note',
          number,
          partyId: source.partyId,
          userId: source.userId,
          sourceDocumentId: source.id,
          opportunityId: source.opportunityId,
          status: 'credited',
          issueDate: DateTime.now(),
          dueDate: null,
          globalDiscountRate,
          subtotalHt,
          totalVat,
          totalTtc,
          amountPaid: 0,
          stockDeducted: false,
          notes: `${isTotalCredit ? 'Avoir total' : 'Avoir partiel'} sur facture ${source.number}`,
        },
        { client: trx }
      )

      for (let i = 0; i < computed.length; i++) {
        await SalesDocumentItem.create(
          {
            salesDocumentId: creditDoc.id,
            costPriceSnapshot: linesInput[i].costPriceSnapshot,
            ...computed[i],
          },
          { client: trx }
        )
      }

      await AuditService.log(
        {
          userId: userId ?? source.userId,
          action: 'sales.convert',
          entityType: 'sales_document',
          entityId: creditDoc.id,
          summary: `${isTotalCredit ? 'Avoir total' : 'Avoir partiel'} ${creditDoc.number} (${totalTtc}) émis sur ${source.number}`,
        },
        trx
      )

      return creditDoc
    })
  }

  static async deductStock(doc: SalesDocument, userId: number | null): Promise<void> {
    if (doc.stockDeducted) {
      throw new Error('Le stock a déjà été déduit pour ce document.')
    }

    await db.transaction(async (trx) => {
      const docItems = await SalesDocumentItem.query({ client: trx }).where(
        'sales_document_id',
        doc.id
      )

      for (const item of docItems) {
        if (!item.productId) continue
        const product = await Product.query({ client: trx }).where('id', item.productId).first()
        if (!product || product.type !== 'product') continue

        await StockService.recordMovement(
          {
            productId: product.id,
            userId,
            type: 'out',
            quantity: item.quantity,
            reason: `Sortie sur ${doc.docTypeLabel.toLowerCase()}`,
            reference: doc.number,
          },
          trx
        )

        if (doc.docType === 'order' && (doc.status === 'confirmed' || doc.status === 'prepared')) {
          const pQuery = Product.query({ client: trx }).where('id', item.productId)
          if (trx.dialect.name === 'postgres') pQuery.forUpdate()
          const locked = await pQuery.first()
          if (locked) {
            locked.reservedQuantity = Math.max(0, (locked.reservedQuantity ?? 0) - item.quantity)
            await locked.useTransaction(trx).save()
          }
        }
      }

      doc.stockDeducted = true
      if (doc.docType === 'order' && (doc.status === 'draft' || doc.status === 'confirmed')) {
        doc.status = 'prepared'
      }
      await doc.useTransaction(trx).save()

      await AuditService.log(
        {
          userId,
          action: 'sales.deduct_stock',
          entityType: 'sales_document',
          entityId: doc.id,
          summary: `Stock déduit pour ${doc.number}`,
        },
        trx
      )
    })
  }

  static async cancelDocument(doc: SalesDocument, userId: number | null): Promise<void> {
    if (doc.status === 'cancelled') {
      throw new Error('Ce document est déjà annulé.')
    }
    if (doc.docType === 'invoice' && doc.amountPaid > 0) {
      throw new Error('Impossible d’annuler une facture ayant déjà reçu un règlement.')
    }
    if (doc.docType === 'invoice' && doc.amountPaid > 0) {
      throw new Error('Impossible d’annuler une facture ayant déjà reçu un règlement.')
    }

    await db.transaction(async (trx) => {
      const docItems = await SalesDocumentItem.query({ client: trx }).where(
        'sales_document_id',
        doc.id
      )

      if (
        doc.docType === 'order' &&
        !doc.stockDeducted &&
        (doc.status === 'confirmed' || doc.status === 'prepared')
      ) {
        for (const item of docItems) {
          if (!item.productId) continue
          const pQuery = Product.query({ client: trx }).where('id', item.productId)
          if (trx.dialect.name === 'postgres') pQuery.forUpdate()
          const locked = await pQuery.first()
          if (locked && locked.type === 'product') {
            locked.reservedQuantity = Math.max(0, (locked.reservedQuantity ?? 0) - item.quantity)
            await locked.useTransaction(trx).save()
          }
        }
      }

      if (doc.stockDeducted) {
        for (const item of docItems) {
          if (!item.productId) continue
          const product = await Product.query({ client: trx }).where('id', item.productId).first()
          if (!product || product.type !== 'product') continue

          await StockService.recordMovement(
            {
              productId: product.id,
              userId,
              type: 'in',
              quantity: item.quantity,
              reason: `Réintégration suite annulation ${doc.number}`,
              reference: doc.number,
            },
            trx
          )
        }
        doc.stockDeducted = false
      }

      doc.status = 'cancelled'
      await doc.useTransaction(trx).save()

      await AuditService.log(
        {
          userId,
          action: 'sales.cancel',
          entityType: 'sales_document',
          entityId: doc.id,
          summary: `Document ${doc.number} annulé`,
        },
        trx
      )
    })
  }

  static async recordPayment(
    doc: SalesDocument,
    payload: {
      amount: number
      method: PaymentMethod
      reference?: string | null
      paidAt: string
      notes?: string | null
    },
    userId: number | null
  ): Promise<Payment> {
    if (doc.docType !== 'invoice') {
      throw new Error('Les règlements ne peuvent être enregistrés que sur une facture.')
    }
    if (doc.status === 'cancelled') {
      throw new Error('Impossible d’encaisser une facture annulée.')
    }
    if (payload.amount > doc.remainingAmount) {
      throw new Error(
        `Le montant (${payload.amount}) dépasse le reste à payer (${doc.remainingAmount}).`
      )
    }

    return db.transaction(async (trx) => {
      const paidAt = DateTime.fromISO(payload.paidAt)
      const payment = await Payment.create(
        {
          salesDocumentId: doc.id,
          userId,
          amount: payload.amount,
          method: payload.method,
          reference: payload.reference ?? null,
          paidAt: paidAt.isValid ? paidAt : DateTime.now(),
          notes: payload.notes ?? null,
        },
        { client: trx }
      )

      doc.amountPaid += payload.amount
      doc.status = doc.amountPaid >= doc.totalTtc ? 'paid' : 'partial'
      await doc.useTransaction(trx).save()

      await AuditService.log(
        {
          userId,
          action: 'sales.payment',
          entityType: 'sales_document',
          entityId: doc.id,
          summary: `Règlement de ${payload.amount} sur ${doc.number}`,
        },
        trx
      )

      return payment
    })
  }
}
