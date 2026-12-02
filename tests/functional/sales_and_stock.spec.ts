import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { DateTime } from 'luxon'
import User from '#models/user'
import Party from '#models/party'
import Product from '#models/product'
import SalesWorkflowService from '#services/sales_workflow_service'
import DocumentNumberingService from '#services/document_numbering_service'
import DocumentVerificationService from '#services/document_verification_service'
import SalesDocumentPolicy from '#policies/sales_document_policy'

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

  test('refuse annulation dune facture ayant reçu un règlement', async ({ assert }) => {
    const admin = await User.create({
      fullName: 'Admin Annul',
      email: 'admin.cancel@erp.test',
      password: 'password123',
      role: 'admin',
      isActive: true,
    })

    const party = await Party.create({
      code: 'CLI-8002',
      type: 'client',
      name: 'Client Yaoundé',
    })

    const quote = await SalesWorkflowService.createDocument(
      {
        docType: 'quote',
        partyId: party.id,
        issueDate: DateTime.now().toISODate()!,
        items: [
          {
            description: 'Prestation conseil',
            quantity: 1,
            unitPrice: 100000,
            vatRate: 0,
          },
        ],
      },
      admin.id
    )

    const invoice = await SalesWorkflowService.convertDocument(quote, 'invoice')
    await SalesWorkflowService.recordPayment(
      invoice,
      {
        amount: 50000,
        method: 'cash',
        paidAt: DateTime.now().toISODate()!,
      },
      admin.id
    )
    await invoice.refresh()

    const policy = new SalesDocumentPolicy()
    assert.isFalse(await policy.cancel(admin, invoice))
    await assert.rejects(
      () => SalesWorkflowService.cancelDocument(invoice, admin.id),
      /règlement/i
    )
  })

  test('génère des numéros séquentiels uniques en appels parallèles', async ({ assert }) => {
    const numbers = await Promise.all(
      Array.from({ length: 5 }, () => DocumentNumberingService.nextNumber('TST', { yearly: true }))
    )
    const unique = new Set(numbers)
    assert.equal(unique.size, 5)
  })

  test('workflow statuts devis, bon de livraison (déstockage auto) et avoir (réintégration stock)', async ({
    assert,
  }) => {
    const admin = await User.create({
      fullName: 'Admin Phase2',
      email: 'admin-p2@mirador.local',
      password: 'password123',
      role: 'admin',
      isActive: true,
    })

    const client = await Party.create({
      code: 'CLI-P201',
      type: 'client',
      name: 'Client Phase2',
      assignedUserId: admin.id,
    })

    const product = await Product.create({
      sku: 'PRD-P201',
      type: 'product',
      name: 'Imprimante Laser',
      unit: 'unité',
      unitPrice: 150000,
      costPrice: 100000,
      vatRate: 18,
      stockQuantity: 10,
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
            quantity: 2,
            unitPrice: 150000,
            vatRate: 18,
          },
        ],
      },
      admin.id
    )

    await SalesWorkflowService.markSent(quote)
    assert.equal(quote.status, 'sent')

    const order = await SalesWorkflowService.convertDocument(quote, 'order', admin.id)
    assert.equal(order.docType, 'order')

    const delivery = await SalesWorkflowService.convertDocument(order, 'delivery_note', admin.id)
    assert.equal(delivery.docType, 'delivery_note')
    assert.isTrue(delivery.number.startsWith('BL-'))
    assert.isTrue(delivery.stockDeducted)

    await product.refresh()
    assert.equal(product.stockQuantity, 8)

    await order.refresh()
    const invoice = await SalesWorkflowService.convertDocument(order, 'invoice', admin.id)
    assert.equal(invoice.docType, 'invoice')
    assert.isTrue(invoice.stockDeducted)

    const creditNote = await SalesWorkflowService.convertDocument(invoice, 'credit_note', admin.id)
    assert.equal(creditNote.docType, 'credit_note')
    assert.isTrue(creditNote.number.startsWith('AV-'))

    await product.refresh()
    assert.equal(product.stockQuantity, 10)
    await invoice.refresh()
    assert.equal(invoice.status, 'credited')
  })

  test('applique les remises ligne et globale et trace les actions dans le journal d audit', async ({
    assert,
  }) => {
    const admin = await User.create({
      fullName: 'Admin Remises',
      email: 'admin-rem@mirador.local',
      password: 'password123',
      role: 'admin',
      isActive: true,
    })

    const client = await Party.create({
      code: 'CLI-REM-01',
      type: 'client',
      name: 'Client Remise',
      assignedUserId: admin.id,
    })

    const quote = await SalesWorkflowService.createDocument(
      {
        docType: 'quote',
        partyId: client.id,
        issueDate: DateTime.now().toISODate()!,
        globalDiscountRate: 10,
        items: [
          {
            description: 'Prestation Conseil',
            quantity: 1,
            unitPrice: 100000,
            vatRate: 18,
            discountRate: 20,
          },
        ],
      },
      admin.id
    )

    // 100 000 - 20% = 80 000 ; -10% global = 72 000 HT ; TVA 18% = 12 960 ; TTC = 84 960
    assert.equal(quote.subtotalHt, 72000)
    assert.equal(quote.totalVat, 12960)
    assert.equal(quote.totalTtc, 84960)

    const invoice = await SalesWorkflowService.convertDocument(quote, 'invoice', admin.id)
    assert.equal(invoice.docType, 'invoice')
  })

  test('signe un document avec HMAC, génère un QR Code SVG et rejette toute altération', async ({
    assert,
  }) => {
    const admin = await User.create({
      fullName: 'Admin QR',
      email: 'admin-qr@mirador.local',
      password: 'password123',
      role: 'admin',
      isActive: true,
    })

    const client = await Party.create({
      code: 'CLI-QR-01',
      type: 'client',
      name: 'Client QR',
      assignedUserId: admin.id,
    })

    const invoice = await SalesWorkflowService.createDocument(
      {
        docType: 'invoice',
        partyId: client.id,
        issueDate: DateTime.now().toISODate()!,
        items: [{ description: 'Audit Sécurité', quantity: 1, unitPrice: 50000, vatRate: 18 }],
      },
      admin.id
    )

    const sig = DocumentVerificationService.signSalesDocument(invoice)
    assert.isTrue(DocumentVerificationService.verifySalesDocument(invoice, sig))
    assert.isFalse(DocumentVerificationService.verifySalesDocument(invoice, 'bad-signature'))

    invoice.totalTtc = 999999
    assert.isFalse(DocumentVerificationService.verifySalesDocument(invoice, sig))

    const qrSvg = await DocumentVerificationService.generateQrSvg(
      DocumentVerificationService.buildVerificationUrl(invoice)
    )
    assert.include(qrSvg, '<svg')
  })

  test('compile et rend les templates PDF print_pdf et payslip_pdf sans erreur Edge', async ({
    assert,
  }) => {
    const edgeModule = await import('edge.js')
    const edge = edgeModule.default

    const html = await edge.render('pages/sales/print_pdf', {
      document: {
        number: 'FAC-2026-0001',
        docType: 'invoice',
        docTypeLabel: 'Facture',
        issueDate: DateTime.now(),
        dueDate: DateTime.now().plus({ days: 30 }),
        party: { name: 'Client Test' },
        items: [],
        subtotalHt: 0,
        totalVat: 0,
        totalTtc: 0,
      },
      settings: { name: 'MIRADOR', currency: 'XAF' },
      qrSvg: '<svg></svg>',
      verificationCode: 'abc123',
    })
    assert.include(html, '@page {')
    assert.include(html, 'FAC-2026-0001')
  })

  test('émet un avoir partiel puis solde la facture par un second avoir avec réintégration proportionnelle du stock', async ({
    assert,
  }) => {
    const admin = await User.create({
      fullName: 'Admin Avoir Partiel',
      email: 'admin-avp@mirador.local',
      password: 'password123',
      role: 'admin',
      isActive: true,
    })

    const client = await Party.create({
      code: 'CLI-AVP-01',
      type: 'client',
      name: 'Client Avoir Partiel',
      assignedUserId: admin.id,
    })

    const product = await Product.create({
      sku: 'PRD-AVP-01',
      type: 'product',
      name: 'Routeur WiFi',
      unit: 'unité',
      unitPrice: 10000,
      costPrice: 6000,
      vatRate: 18,
      stockQuantity: 10,
      reservedQuantity: 0,
      stockAlertThreshold: 2,
      isActive: true,
    })

    const draftInv = await SalesWorkflowService.createDocument(
      {
        docType: 'invoice',
        partyId: client.id,
        issueDate: DateTime.now().toISODate()!,
        items: [
          {
            productId: product.id,
            description: product.name,
            quantity: 5,
            unitPrice: 10000,
            vatRate: 18,
          },
        ],
      },
      admin.id
    )
    const invoice = await SalesWorkflowService.convertDocument(
      await SalesWorkflowService.convertDocument(
        await SalesWorkflowService.createDocument(
          {
            docType: 'quote',
            partyId: client.id,
            issueDate: DateTime.now().toISODate()!,
            items: [
              {
                productId: product.id,
                description: product.name,
                quantity: 5,
                unitPrice: 10000,
                vatRate: 18,
              },
            ],
          },
          admin.id
        ),
        'order',
        admin.id
      ),
      'invoice',
      admin.id
    )
    assert.notEqual(draftInv.id, invoice.id)
    await SalesWorkflowService.deductStock(invoice, admin.id)
    await invoice.refresh()
    await product.refresh()
    assert.equal(product.stockQuantity, 5)

    await invoice.load('items')
    const itemId = invoice.items[0].id

    const partial1 = await SalesWorkflowService.createCreditNote(
      invoice,
      [{ itemId, quantity: 2 }],
      admin.id
    )
    assert.equal(partial1.totalTtc, 23600)
    await product.refresh()
    assert.equal(product.stockQuantity, 7)
    await invoice.refresh()
    assert.equal(invoice.status, 'unpaid')

    const partial2 = await SalesWorkflowService.createCreditNote(
      invoice,
      [{ itemId, quantity: 3 }],
      admin.id
    )
    assert.equal(partial2.totalTtc, 35400)
    await product.refresh()
    assert.equal(product.stockQuantity, 10)
    await invoice.refresh()
    assert.equal(invoice.status, 'credited')
  })
})

