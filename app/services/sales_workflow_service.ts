import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import SalesDocument, { DOC_TYPE_PREFIXES, type DocType } from '#models/sales_document'
import SalesDocumentItem from '#models/sales_document_item'
import Product from '#models/product'
import Payment, { type PaymentMethod } from '#models/payment'
import DocumentNumberingService from '#services/document_numbering_service'
import StockService from '#services/stock_service'

export interface SalesLineInput {
  productId?: number | null
  description: string
  quantity: number
  unitPrice: number
  vatRate: number
}

export interface SalesDocumentPayload {
  docType: DocType
  partyId: number
  issueDate: string
  dueDate?: string | null
  notes?: string | null
  opportunityId?: number | null
  items: SalesLineInput[]
}

export default class SalesWorkflowService {
  private static computeLines(items: SalesLineInput[]) {
    let subtotalHt = 0
    let totalVat = 0
    let totalTtc = 0

    const computed = items.map((item) => {
      const lineTotalHt = item.quantity * item.unitPrice
      const lineTotalVat = Math.round((lineTotalHt * item.vatRate) / 100)
      const lineTotalTtc = lineTotalHt + lineTotalVat

      subtotalHt += lineTotalHt
      totalVat += lineTotalVat
      totalTtc += lineTotalTtc

      return {
        productId: item.productId ?? null,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        vatRate: item.vatRate,
        lineTotalHt,
        lineTotalVat,
        lineTotalTtc,
      }
    })

    return { computed, subtotalHt, totalVat, totalTtc }
  }

  private static defaultStatusFor(docType: DocType): string {
    if (docType === 'invoice') return 'unpaid'
    if (docType === 'order') return 'confirmed'
    return 'draft'
  }

  static async createDocument(
    payload: SalesDocumentPayload,
    userId: number | null
  ): Promise<SalesDocument> {
    return db.transaction(async (trx) => {
      const prefix = DOC_TYPE_PREFIXES[payload.docType]
      const number = await DocumentNumberingService.nextNumber(prefix, { yearly: true, trx })
      const { computed, subtotalHt, totalVat, totalTtc } = this.computeLines(payload.items)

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
      const { computed, subtotalHt, totalVat, totalTtc } = this.computeLines(payload.items)
      const issueDate = DateTime.fromISO(payload.issueDate)
      const dueDate = payload.dueDate ? DateTime.fromISO(payload.dueDate) : null

      doc.merge({
        partyId: payload.partyId,
        issueDate: issueDate.isValid ? issueDate : doc.issueDate,
        dueDate: dueDate && dueDate.isValid ? dueDate : null,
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
    targetType: 'order' | 'invoice'
  ): Promise<SalesDocument> {
    if (source.docType === 'invoice') {
      throw new Error('Une facture ne peut pas être convertie.')
    }
    if (source.docType === 'order' && targetType === 'order') {
      throw new Error('Ce document est déjà une commande.')
    }

    return db.transaction(async (trx) => {
      await source.load('items')
      const prefix = DOC_TYPE_PREFIXES[targetType]
      const number = await DocumentNumberingService.nextNumber(prefix, { yearly: true, trx })

      if (source.docType === 'quote' && (source.status === 'draft' || source.status === 'sent')) {
        source.status = 'accepted'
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
          dueDate: DateTime.now().plus({ days: 30 }),
          subtotalHt: source.subtotalHt,
          totalVat: source.totalVat,
          totalTtc: source.totalTtc,
          amountPaid: 0,
          stockDeducted: source.docType === 'order' ? source.stockDeducted : false,
          notes: source.notes,
        },
        { client: trx }
      )

      for (const item of source.items) {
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

      return targetDoc
    })
  }

  static async deductStock(doc: SalesDocument, userId: number | null): Promise<void> {
    if (doc.stockDeducted) {
      throw new Error('Le stock a déjà été déduit pour ce document.')
    }

    await db.transaction(async (trx) => {
      await doc.load('items')

      for (const item of doc.items) {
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
      }

      doc.stockDeducted = true
      if (doc.docType === 'order' && (doc.status === 'draft' || doc.status === 'confirmed')) {
        doc.status = 'prepared'
      }
      await doc.useTransaction(trx).save()
    })
  }

  static async cancelDocument(doc: SalesDocument, userId: number | null): Promise<void> {
    if (doc.status === 'cancelled') {
      throw new Error('Ce document est déjà annulé.')
    }

    await db.transaction(async (trx) => {
      if (doc.stockDeducted) {
        await doc.load('items')
        for (const item of doc.items) {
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

      return payment
    })
  }
}
