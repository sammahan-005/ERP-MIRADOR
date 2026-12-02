import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import User from '#models/user'
import Party from '#models/party'
import Product from '#models/product'
import PurchaseWorkflowService from '#services/purchase_workflow_service'
import SalesWorkflowService from '#services/sales_workflow_service'

test.group('Achats & Stock avancé', () => {
  test('chaîne Commande fournisseur → Réception (entrée stock) → Facture fournisseur → Paiement', async ({
    assert,
  }) => {
    const admin = await User.create({
      fullName: 'Admin Achats',
      email: 'admin-achats@mirador.local',
      password: 'password123',
      role: 'admin',
      isActive: true,
    })

    const supplier = await Party.create({
      code: 'FOU-001',
      type: 'supplier',
      name: 'Fournisseur Tech SARL',
    })

    const product = await Product.create({
      sku: 'PRD-ACH-01',
      type: 'product',
      name: 'Câble HDMI',
      unit: 'unité',
      unitPrice: 5000,
      costPrice: 3000,
      vatRate: 18,
      stockQuantity: 4,
      reservedQuantity: 0,
      stockAlertThreshold: 2,
      isActive: true,
    })

    const po = await PurchaseWorkflowService.createDocument(
      {
        docType: 'po',
        partyId: supplier.id,
        issueDate: DateTime.now().toISODate()!,
        items: [
          {
            productId: product.id,
            description: product.name,
            quantity: 10,
            unitCost: 3000,
            vatRate: 18,
          },
        ],
      },
      admin.id
    )
    assert.isTrue(po.number.startsWith('BCF-'))
    assert.equal(po.totalTtc, 35400)

    const receipt = await PurchaseWorkflowService.convertDocument(po, 'receipt', admin.id)
    assert.isTrue(receipt.number.startsWith('REC-'))
    assert.isTrue(receipt.stockReceived)

    await product.refresh()
    assert.equal(product.stockQuantity, 14)

    await receipt.refresh()
    const supInv = await PurchaseWorkflowService.convertDocument(
      receipt,
      'supplier_invoice',
      admin.id
    )
    assert.isTrue(supInv.number.startsWith('FAF-'))
    assert.equal(supInv.status, 'unpaid')

    await PurchaseWorkflowService.recordPayment(
      supInv,
      {
        amount: 35400,
        method: 'bank_transfer',
        paidAt: DateTime.now().toISODate()!,
      },
      admin.id
    )
    await supInv.refresh()
    assert.equal(supInv.status, 'paid')
    assert.equal(supInv.remainingAmount, 0)
  })

  test('réserve le stock à la confirmation de commande et le libère au bon de livraison', async ({
    assert,
  }) => {
    const admin = await User.create({
      fullName: 'Admin Stock',
      email: 'admin-stock@mirador.local',
      password: 'password123',
      role: 'admin',
      isActive: true,
    })

    const client = await Party.create({
      code: 'CLI-RES-01',
      type: 'client',
      name: 'Client Réservation',
    })

    const product = await Product.create({
      sku: 'PRD-RES-01',
      type: 'product',
      name: 'Clavier Sans Fil',
      unit: 'unité',
      unitPrice: 20000,
      costPrice: 12000,
      vatRate: 18,
      stockQuantity: 10,
      reservedQuantity: 0,
      stockAlertThreshold: 2,
      isActive: true,
    })

    const quote = await SalesWorkflowService.createDocument(
      {
        docType: 'quote',
        partyId: client.id,
        issueDate: DateTime.now().toISODate()!,
        items: [
          {
            productId: product.id,
            description: product.name,
            quantity: 3,
            unitPrice: 20000,
            vatRate: 18,
          },
        ],
      },
      admin.id
    )

    const order = await SalesWorkflowService.convertDocument(quote, 'order', admin.id)
    await product.refresh()
    assert.equal(product.stockQuantity, 10)
    assert.equal(product.reservedQuantity, 3)
    assert.equal(product.availableStock, 7)

    await SalesWorkflowService.convertDocument(order, 'delivery_note', admin.id)
    await product.refresh()
    assert.equal(product.stockQuantity, 7)
    assert.equal(product.reservedQuantity, 0)
    assert.equal(product.availableStock, 7)
  })
})
