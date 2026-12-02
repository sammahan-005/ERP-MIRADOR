import type User from '#models/user'
import type SalesDocument from '#models/sales_document'
import { BasePolicy } from '@adonisjs/bouncer'
import type { AuthorizerResponse } from '@adonisjs/bouncer/types'

export default class SalesDocumentPolicy extends BasePolicy {
  viewAny(user: User): AuthorizerResponse {
    return user.role !== 'staff'
  }

  view(user: User, doc: SalesDocument): AuthorizerResponse {
    if (user.role === 'admin' || user.role === 'manager' || user.role === 'accountant') {
      return true
    }
    if (user.role === 'sales') {
      return doc.userId === user.id
    }
    if (user.role === 'warehouse') {
      return doc.docType === 'order' || doc.docType === 'delivery_note'
    }
    return false
  }

  create(user: User): AuthorizerResponse {
    return user.role === 'admin' || user.role === 'manager' || user.role === 'sales'
  }

  update(user: User, doc: SalesDocument): AuthorizerResponse {
    if (doc.status !== 'draft') {
      return false
    }
    if (user.role === 'admin' || user.role === 'manager') {
      return true
    }
    if (user.role === 'sales') {
      return doc.userId === user.id
    }
    return false
  }

  markSent(user: User, doc: SalesDocument): AuthorizerResponse {
    if (doc.docType !== 'quote' || doc.status !== 'draft') {
      return false
    }
    if (user.role === 'admin' || user.role === 'manager') {
      return true
    }
    if (user.role === 'sales') {
      return doc.userId === user.id
    }
    return false
  }

  markRejected(user: User, doc: SalesDocument): AuthorizerResponse {
    if (doc.docType !== 'quote' || (doc.status !== 'draft' && doc.status !== 'sent')) {
      return false
    }
    if (user.role === 'admin' || user.role === 'manager') {
      return true
    }
    if (user.role === 'sales') {
      return doc.userId === user.id
    }
    return false
  }

  convert(user: User, doc: SalesDocument): AuthorizerResponse {
    if (doc.status === 'cancelled' || doc.status === 'rejected' || doc.status === 'credited') {
      return false
    }
    if (doc.docType === 'delivery_note' || doc.docType === 'credit_note') {
      return false
    }
    if (doc.docType === 'invoice') {
      return user.role === 'admin' || user.role === 'manager' || user.role === 'accountant'
    }
    if (user.role === 'admin' || user.role === 'manager') {
      return true
    }
    if (user.role === 'sales') {
      return doc.userId === user.id
    }
    return false
  }

  deductStock(user: User, doc: SalesDocument): AuthorizerResponse {
    if (doc.docType !== 'order' && doc.docType !== 'invoice' && doc.docType !== 'delivery_note') {
      return false
    }
    if (doc.stockDeducted || doc.status === 'cancelled') {
      return false
    }
    return user.canManageStock
  }

  cancel(user: User, doc: SalesDocument): AuthorizerResponse {
    if (doc.status === 'cancelled') {
      return false
    }
    if (doc.docType === 'invoice' && doc.amountPaid > 0) {
      return false
    }
    return user.role === 'admin' || user.role === 'manager'
  }

  recordPayment(user: User, doc: SalesDocument): AuthorizerResponse {
    if (doc.docType !== 'invoice' || doc.status === 'cancelled' || doc.remainingAmount <= 0) {
      return false
    }
    return user.canManagePayments
  }
}
