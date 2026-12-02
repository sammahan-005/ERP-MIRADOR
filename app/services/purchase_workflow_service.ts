import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import PurchaseDocument, {
  PURCHASE_DOC_TYPE_PREFIXES,
  type PurchaseDocType,
} from '#models/purchase_document'
import PurchaseDocumentItem from '#models/purchase_document_item'
import Product from '#models/product'
import SupplierPayment from '#models/supplier_payment'
import type { PaymentMethod } from '#models/payment'
import DocumentNumberingService from '#services/document_numbering_service'
import StockService from '#services/stock_service'
import AuditService from '#services/audit_service'

export interface PurchaseLineInput {
  productId?: number | null
  description: string
  quantity: number
  unitCost: number
  vatRate: number
}

export interface PurchaseDocumentPayload {
  docType: PurchaseDocType
  partyId: number
  issueDate: string
  dueDate?: string | null
  notes?: string | null
  items: PurchaseLineInput[]
}

export default class PurchaseWorkflowService {
  private static computeLines(items: PurchaseLineInput[]) {
    let subtotalHt = 0
    let totalVat = 0
    let totalTtc = 0

    const computed = items.map((item) => {
      const lineTotalHt = item.quantity * item.unitCost
      const lineTotalVat = Math.round((lineTotalHt * item.vatRate) / 100)
      const lineTotalTtc = lineTotalHt + lineTotalVat

      subtotalHt += lineTotalHt
      totalVat += lineTotalVat
      totalTtc += lineTotalTtc

      return {
        productId: item.productId ?? null,
        description: item.description,
        quantity: item.quantity,
        unitCost: item.unitCost,
        vatRate: item.vatRate,
        lineTotalHt,
        lineTotalVat,
        lineTotalTtc,
      }
    })

    return { computed, subtotalHt, totalVat, totalTtc }
  }

  private static defaultStatusFor(docType: PurchaseDocType): string {
    if (docType === 'supplier_invoice') return 'unpaid'
    if (docType === 'receipt') return 'received'
    return 'ordered'
  }

  static async createDocument(
    payload: PurchaseDocumentPayload,
    userId: number | null
  ): Promise<PurchaseDocument> {
    return db.transaction(async (trx) => {
      const prefix = PURCHASE_DOC_TYPE_PREFIXES[payload.docType]
      const number = await DocumentNumberingService.nextNumber(prefix, { yearly: true, trx })
      const { computed, subtotalHt, totalVat, totalTtc } = this.computeLines(payload.items)

      const issueDate = DateTime.fromISO(payload.issueDate)
      const dueDate = payload.dueDate ? DateTime.fromISO(payload.dueDate) : null

      const doc = await PurchaseDocument.create(
        {
          docType: payload.docType,
          number,
          partyId: payload.partyId,
          userId,
          status: payload.docType === 'po' ? 'draft' : this.defaultStatusFor(payload.docType),
          issueDate: issueDate.isValid ? issueDate : DateTime.now(),
          dueDate: dueDate && dueDate.isValid ? dueDate : null,
          subtotalHt,
          totalVat,
          totalTtc,
          amountPaid: 0,
          stockReceived: false,
          notes: payload.notes ?? null,
        },
        { client: trx }
      )

      for (const line of computed) {
        await PurchaseDocumentItem.create(
          {
            purchaseDocumentId: doc.id,
            ...line,
          },
          { client: trx }
        )
      }

      return doc
    })
  }

  static async updateDocument(
    doc: PurchaseDocument,
    payload: Omit<PurchaseDocumentPayload, 'docType'>
  ): Promise<PurchaseDocument> {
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

      await PurchaseDocumentItem.query({ client: trx })
        .where('purchase_document_id', doc.id)
        .delete()

      for (const line of computed) {
        await PurchaseDocumentItem.create(
          {
            purchaseDocumentId: doc.id,
            ...line,
          },
          { client: trx }
        )
      }

      return doc
    })
  }

  static async convertDocument(
    source: PurchaseDocument,
    targetType: 'receipt' | 'supplier_invoice',
    userId: number | null = null
  ): Promise<PurchaseDocument> {
    const allowed: Record<string, string[]> = {
      po: ['receipt', 'supplier_invoice'],
      receipt: ['supplier_invoice'],
    }
    if (!(allowed[source.docType] ?? []).includes(targetType)) {
      throw new Error(`Conversion de ${source.docTypeLabel} vers "${targetType}" non autorisée.`)
    }
    if (source.status === 'cancelled') {
      throw new Error('Un document annulé ne peut pas être converti.')
    }

    return db.transaction(async (trx) => {
      const sourceItems = await PurchaseDocumentItem.query({ client: trx }).where(
        'purchase_document_id',
        source.id
      )
      const prefix = PURCHASE_DOC_TYPE_PREFIXES[targetType]
      const number = await DocumentNumberingService.nextNumber(prefix, { yearly: true, trx })

      if (source.docType === 'po' && source.status === 'draft') {
        source.status = 'ordered'
        await source.useTransaction(trx).save()
      }

      let stockReceived = Boolean(source.stockReceived)

      if (targetType === 'receipt' && !source.stockReceived) {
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
              reason: `Réception fournisseur`,
              reference: number,
            },
            trx
          )
        }
        stockReceived = true
        source.stockReceived = true
        source.status = 'received'
        await source.useTransaction(trx).save()
      }

      const targetDoc = await PurchaseDocument.create(
        {
          docType: targetType,
          number,
          partyId: source.partyId,
          userId: source.userId,
          sourceDocumentId: source.id,
          status: this.defaultStatusFor(targetType),
          issueDate: DateTime.now(),
          dueDate: targetType === 'supplier_invoice' ? DateTime.now().plus({ days: 30 }) : null,
          subtotalHt: source.subtotalHt,
          totalVat: source.totalVat,
          totalTtc: source.totalTtc,
          amountPaid: 0,
          stockReceived,
          notes: source.notes,
        },
        { client: trx }
      )

      for (const item of sourceItems) {
        await PurchaseDocumentItem.create(
          {
            purchaseDocumentId: targetDoc.id,
            productId: item.productId,
            description: item.description,
            quantity: item.quantity,
            unitCost: item.unitCost,
            vatRate: item.vatRate,
            lineTotalHt: item.lineTotalHt,
            lineTotalVat: item.lineTotalVat,
            lineTotalTtc: item.lineTotalTtc,
          },
          { client: trx }
        )
      }

      await AuditService.log(
        {
          userId: userId ?? source.userId,
          action: 'purchase.convert',
          entityType: 'purchase_document',
          entityId: targetDoc.id,
          summary: `${source.number} converti en ${targetDoc.number}`,
        },
        trx
      )

      return targetDoc
    })
  }

  static async receiveStock(doc: PurchaseDocument, userId: number | null): Promise<void> {
    if (doc.stockReceived) {
      throw new Error('Le stock a déjà été réceptionné pour ce document.')
    }

    await db.transaction(async (trx) => {
      const docItems = await PurchaseDocumentItem.query({ client: trx }).where(
        'purchase_document_id',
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
            type: 'in',
            quantity: item.quantity,
            reason: `Réception sur ${doc.docTypeLabel.toLowerCase()}`,
            reference: doc.number,
          },
          trx
        )
      }

      doc.stockReceived = true
      if (doc.docType === 'po') {
        doc.status = 'received'
      }
      await doc.useTransaction(trx).save()

      await AuditService.log(
        {
          userId,
          action: 'purchase.receive_stock',
          entityType: 'purchase_document',
          entityId: doc.id,
          summary: `Stock réceptionné sur ${doc.number}`,
        },
        trx
      )
    })
  }

  static async cancelDocument(doc: PurchaseDocument, userId: number | null): Promise<void> {
    if (doc.status === 'cancelled') {
      throw new Error('Ce document est déjà annulé.')
    }
    if (doc.docType === 'supplier_invoice' && doc.amountPaid > 0) {
      throw new Error('Impossible d’annuler une facture fournisseur ayant reçu un règlement.')
    }

    await db.transaction(async (trx) => {
      if (doc.stockReceived) {
        const docItems = await PurchaseDocumentItem.query({ client: trx }).where(
          'purchase_document_id',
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
              reason: `Annulation réception ${doc.number}`,
              reference: doc.number,
              allowNegative: true,
            },
            trx
          )
        }
        doc.stockReceived = false
      }

      doc.status = 'cancelled'
      await doc.useTransaction(trx).save()

      await AuditService.log(
        {
          userId,
          action: 'purchase.cancel',
          entityType: 'purchase_document',
          entityId: doc.id,
          summary: `Document d'achat ${doc.number} annulé`,
        },
        trx
      )
    })
  }

  static async recordPayment(
    doc: PurchaseDocument,
    payload: {
      amount: number
      method: PaymentMethod
      reference?: string | null
      paidAt: string
      notes?: string | null
    },
    userId: number | null
  ): Promise<SupplierPayment> {
    if (doc.docType !== 'supplier_invoice') {
      throw new Error('Les règlements ne peuvent être enregistrés que sur une facture fournisseur.')
    }
    if (doc.status === 'cancelled') {
      throw new Error('Impossible de régler une facture annulée.')
    }
    if (payload.amount > doc.remainingAmount) {
      throw new Error(
        `Le montant (${payload.amount}) dépasse le reste à payer (${doc.remainingAmount}).`
      )
    }

    return db.transaction(async (trx) => {
      const paidAt = DateTime.fromISO(payload.paidAt)
      const payment = await SupplierPayment.create(
        {
          purchaseDocumentId: doc.id,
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
          action: 'purchase.payment',
          entityType: 'purchase_document',
          entityId: doc.id,
          summary: `Règlement fournisseur de ${payload.amount} sur ${doc.number}`,
        },
        trx
      )

      return payment
    })
  }
}

