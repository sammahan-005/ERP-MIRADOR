import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { Bouncer } from '@adonisjs/bouncer'
import * as abilities from '#abilities/main'
import User from '#models/user'
import Party from '#models/party'
import SalesDocument from '#models/sales_document'
import PartyPolicy from '#policies/party_policy'
import SalesDocumentPolicy from '#policies/sales_document_policy'
import OpportunityPolicy from '#policies/opportunity_policy'
import Opportunity from '#models/opportunity'
import { DateTime } from 'luxon'

test.group('RBAC & Cloisonnement Bouncer', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('un commercial (sales) ne voit que ses propres clients, opportunités et ventes', async ({
    assert,
  }) => {
    const salesA = await User.create({
      fullName: 'Commercial A',
      email: 'sales.a@erp.test',
      password: 'password123',
      role: 'sales',
      isActive: true,
    })

    const salesB = await User.create({
      fullName: 'Commercial B',
      email: 'sales.b@erp.test',
      password: 'password123',
      role: 'sales',
      isActive: true,
    })

    const partyA = await Party.create({
      code: 'CLI-9001',
      type: 'client',
      name: 'Client A',
      assignedUserId: salesA.id,
    })

    const partyB = await Party.create({
      code: 'CLI-9002',
      type: 'client',
      name: 'Client B',
      assignedUserId: salesB.id,
    })

    const oppB = await Opportunity.create({
      partyId: partyB.id,
      userId: salesB.id,
      title: 'Affaire B',
      stage: 'prospect',
      estimatedAmount: 500000,
      probability: 30,
    })

    const docB = await SalesDocument.create({
      docType: 'quote',
      number: 'DEV-2026-9001',
      partyId: partyB.id,
      userId: salesB.id,
      status: 'draft',
      issueDate: DateTime.now(),
      subtotalHt: 100000,
      totalVat: 18000,
      totalTtc: 118000,
      amountPaid: 0,
      stockDeducted: false,
    })

    const bouncerA = new Bouncer(() => salesA, abilities, {
      PartyPolicy: () => Promise.resolve({ default: PartyPolicy }),
      SalesDocumentPolicy: () => Promise.resolve({ default: SalesDocumentPolicy }),
      OpportunityPolicy: () => Promise.resolve({ default: OpportunityPolicy }),
    })

    assert.isTrue(await bouncerA.with(PartyPolicy).allows('view', partyA))
    assert.isFalse(await bouncerA.with(PartyPolicy).allows('view', partyB))
    assert.isFalse(await bouncerA.with(OpportunityPolicy).allows('view', oppB))
    assert.isFalse(await bouncerA.with(SalesDocumentPolicy).allows('view', docB))
    assert.isFalse(await bouncerA.allows(abilities.manageEmployees))
    assert.isFalse(await bouncerA.allows(abilities.managePayroll))
    assert.isFalse(await bouncerA.allows(abilities.manageSettings))
  })

  test('magasinier (warehouse) et comptable (accountant) ont les droits exacts', async ({
    assert,
  }) => {
    const warehouse = await User.create({
      fullName: 'Magasinier',
      email: 'warehouse@erp.test',
      password: 'password123',
      role: 'warehouse',
      isActive: true,
    })

    const accountant = await User.create({
      fullName: 'Comptable',
      email: 'accountant@erp.test',
      password: 'password123',
      role: 'accountant',
      isActive: true,
    })

    const party = await Party.create({
      code: 'CLI-9003',
      type: 'client',
      name: 'Client Test',
    })

    const order = await SalesDocument.create({
      docType: 'order',
      number: 'CMD-2026-9001',
      partyId: party.id,
      userId: accountant.id,
      status: 'confirmed',
      issueDate: DateTime.now(),
      subtotalHt: 100000,
      totalVat: 18000,
      totalTtc: 118000,
      amountPaid: 0,
      stockDeducted: false,
    })

    const invoice = await SalesDocument.create({
      docType: 'invoice',
      number: 'FAC-2026-9001',
      partyId: party.id,
      userId: accountant.id,
      status: 'unpaid',
      issueDate: DateTime.now(),
      subtotalHt: 100000,
      totalVat: 18000,
      totalTtc: 118000,
      amountPaid: 0,
      stockDeducted: false,
    })

    const bouncerW = new Bouncer(() => warehouse, abilities, {
      SalesDocumentPolicy: () => Promise.resolve({ default: SalesDocumentPolicy }),
    })
    assert.isTrue(await bouncerW.allows(abilities.manageStock))
    assert.isTrue(await bouncerW.with(SalesDocumentPolicy).allows('view', order))
    assert.isTrue(await bouncerW.with(SalesDocumentPolicy).allows('deductStock', order))
    assert.isFalse(await bouncerW.with(SalesDocumentPolicy).allows('view', invoice))

    const bouncerAcc = new Bouncer(() => accountant, abilities, {
      SalesDocumentPolicy: () => Promise.resolve({ default: SalesDocumentPolicy }),
    })
    assert.isTrue(await bouncerAcc.allows(abilities.managePayroll))
    assert.isTrue(await bouncerAcc.allows(abilities.manageSettings))
    assert.isTrue(await bouncerAcc.with(SalesDocumentPolicy).allows('recordPayment', invoice))
    assert.isFalse(await bouncerAcc.allows(abilities.manageEmployees))
    assert.isFalse(await bouncerAcc.allows(abilities.viewAuditLogs))
  })

  test("le journal d'audit est strictement réservé à l'administrateur", async ({ assert }) => {
    const admin = await User.create({
      fullName: 'Admin',
      email: 'admin-audit@erp.test',
      password: 'password123',
      role: 'admin',
      isActive: true,
    })
    const manager = await User.create({
      fullName: 'Manager',
      email: 'manager-audit@erp.test',
      password: 'password123',
      role: 'manager',
      isActive: true,
    })

    const bouncerAdmin = new Bouncer(() => admin, abilities)
    const bouncerManager = new Bouncer(() => manager, abilities)

    assert.isTrue(await bouncerAdmin.allows(abilities.viewAuditLogs))
    assert.isFalse(await bouncerManager.allows(abilities.viewAuditLogs))
  })
})
