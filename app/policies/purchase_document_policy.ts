import type User from '#models/user'
import type PurchaseDocument from '#models/purchase_document'
import { BasePolicy } from '@adonisjs/bouncer'
import type { AuthorizerResponse } from '@adonisjs/bouncer/types'

export default class PurchaseDocumentPolicy extends BasePolicy {
  viewAny(user: User): AuthorizerResponse {
    return user.canManagePurchases
  }

  view(user: User, _doc: PurchaseDocument): AuthorizerResponse {
    return user.canManagePurchases
  }

  create(user: User): AuthorizerResponse {
    return user.role === 'admin' || user.role === 'manager' || user.role === 'warehouse'
  }

  update(user: User, doc: PurchaseDocument): AuthorizerResponse {
    if (doc.status !== 'draft') {
      return false
    }
    return user.role === 'admin' || user.role === 'manager' || user.role === 'warehouse'
  }

  convert(user: User, doc: PurchaseDocument): AuthorizerResponse {
    if (doc.status === 'cancelled' || doc.docType === 'supplier_invoice') {
      return false
    }
    return user.canManagePurchases
  }

  receiveStock(user: User, doc: PurchaseDocument): AuthorizerResponse {
    if (doc.stockReceived || doc.status === 'cancelled') {
      return false
    }
    return user.canManageStock
  }

  cancel(user: User, doc: PurchaseDocument): AuthorizerResponse {
    if (doc.status === 'cancelled') {
      return false
    }
    if (doc.docType === 'supplier_invoice' && doc.amountPaid > 0) {
      return false
    }
    return user.role === 'admin' || user.role === 'manager'
  }

  recordPayment(user: User, doc: PurchaseDocument): AuthorizerResponse {
    if (
      doc.docType !== 'supplier_invoice' ||
      doc.status === 'cancelled' ||
      doc.remainingAmount <= 0
    ) {
      return false
    }
    return user.canManagePayments
  }
}

