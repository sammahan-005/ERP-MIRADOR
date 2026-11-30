import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { DateTime } from 'luxon'
import User from '#models/user'
import Party from '#models/party'
import Product from '#models/product'
import SalesWorkflowService from '#services/sales_workflow_service'

test.group('Ventes, Déstockage & Règlements', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('chaîne Devis → Facture → Déstockage → Paiement partiel puis soldé en FCFA', async ({
    assert,
  }) => {
    const user = await User.create({
      fullName: 'Admin ERP',
      email: 'admin.sales@erp.test',
      password: 'password123',
      role: 'admin',
      isActive: true,
    })

    const party = await Party.create({
      code: 'CLI-8001',
      type: 'client',
      name: 'Entreprise Douala',
    })

    const product = await Product.create({
      sku: 'PRD-8001',
      type: 'product',
      name: 'Imprimante Laser',
      unit: 'unité',
      unitPrice: 150000,
      costPrice: 110000,
      vatRate: 18,
      stockQuantity: 10,
      stockAlertThreshold: 2,
      isActive: true,
    })

    const quote = await SalesWorkflowService.createDocument(
      {
        docType: 'quote',
        partyId: party.id,
        issueDate: DateTime.now().toISODate()!,
        items: [
          {
            productId: product.id,
            description: product.name,
            quantity: 2,
            unitPrice: 150000,
            vatRate: 18,
          },
        ],
      },
      user.id
    )

    assert.equal(quote.subtotalHt, 300000)
    assert.equal(quote.totalVat, 54000)
    assert.equal(quote.totalTtc, 354000)

    const invoice = await SalesWorkflowService.convertDocument(quote, 'invoice')
    assert.equal(invoice.docType, 'invoice')
    assert.equal(invoice.status, 'unpaid')
    assert.equal(invoice.totalTtc, 354000)

    await SalesWorkflowService.deductStock(invoice, user.id)
    await product.refresh()
    await invoice.refresh()
    assert.isTrue(Boolean(invoice.stockDeducted))
    assert.equal(product.stockQuantity, 8)

    await SalesWorkflowService.recordPayment(
      invoice,
      {
        amount: 200000,
        method: 'mobile_money',
        paidAt: DateTime.now().toISODate()!,
      },
      user.id
    )
    await invoice.refresh()
    assert.equal(invoice.status, 'partial')
    assert.equal(invoice.remainingAmount, 154000)

    await SalesWorkflowService.recordPayment(
      invoice,
      {
        amount: 154000,
        method: 'cash',
        paidAt: DateTime.now().toISODate()!,
      },
      user.id
    )
    await invoice.refresh()
    assert.equal(invoice.status, 'paid')
    assert.equal(invoice.remainingAmount, 0)
  })
})

