/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

import { middleware } from '#start/kernel'
import { controllers } from '#generated/controllers'
import router from '@adonisjs/core/services/router'

router.on('/').render('pages/home').as('home')
router.get('/verify/:number', [controllers.Verify, 'show']).as('verify.document')

router
  .group(() => {
    router.get('signup', [controllers.NewAccount, 'create'])
    router.post('signup', [controllers.NewAccount, 'store'])

    router.get('login', [controllers.Session, 'create'])
    router.post('login', [controllers.Session, 'store'])
  })
  .use(middleware.guest())

router
  .group(() => {
    router.get('/dashboard', [controllers.Dashboard, 'index']).as('dashboard')
    router.get('/search', [controllers.Search, 'global']).as('search.global')
    router.post('logout', [controllers.Session, 'destroy'])

    // Gestion du compte utilisateur
    router.get('/account', [controllers.Account, 'edit']).as('account.edit')
    router.post('/account/profile', [controllers.Account, 'updateProfile']).as('account.updateProfile')
    router.post('/account/password', [controllers.Account, 'updatePassword']).as('account.updatePassword')

    // Espace Commerciaux & Pipeline d'opportunités
    router.get('/sales-space', [controllers.SalesSpace, 'index']).as('sales_space.index')
    router.get('/opportunities', [controllers.Opportunities, 'index']).as('opportunities.index')
    router
      .get('/opportunities/create', [controllers.Opportunities, 'create'])
      .as('opportunities.create')
    router.post('/opportunities', [controllers.Opportunities, 'store']).as('opportunities.store')
    router
      .get('/opportunities/:id/edit', [controllers.Opportunities, 'edit'])
      .as('opportunities.edit')
    router
      .post('/opportunities/:id', [controllers.Opportunities, 'update'])
      .as('opportunities.update')
    router
      .post('/opportunities/:id/stage', [controllers.Opportunities, 'moveStage'])
      .as('opportunities.moveStage')
    router
      .post('/opportunities/:id/convert-to-quote', [controllers.Opportunities, 'convertToQuote'])
      .as('opportunities.convertToQuote')

    // Tiers (Clients & Fournisseurs)
    router.get('/parties', [controllers.Parties, 'index']).as('parties.index')
    router.get('/parties/create', [controllers.Parties, 'create']).as('parties.create')
    router.post('/parties', [controllers.Parties, 'store']).as('parties.store')
    router.get('/parties/:id', [controllers.Parties, 'show']).as('parties.show')
    router.get('/parties/:id/edit', [controllers.Parties, 'edit']).as('parties.edit')
    router.post('/parties/:id', [controllers.Parties, 'update']).as('parties.update')
    router
      .post('/parties/:partyId/activities', [controllers.CrmActivities, 'store'])
      .as('parties.activities.store')
    router
      .post('/activities/:id/toggle', [controllers.CrmActivities, 'toggleComplete'])
      .as('activities.toggle')

    // Catalogue & Stocks
    router.get('/products', [controllers.Products, 'index']).as('products.index')
    router.get('/products/create', [controllers.Products, 'create']).as('products.create')
    router.post('/products', [controllers.Products, 'store']).as('products.store')
    router.get('/products/:id/edit', [controllers.Products, 'edit']).as('products.edit')
    router.post('/products/:id', [controllers.Products, 'update']).as('products.update')

    router
      .get('/stock-movements', [controllers.StockMovements, 'index'])
      .as('stock_movements.index')
    router
      .get('/stock-movements/export', [controllers.StockMovements, 'exportCsv'])
      .as('stock_movements.export')
    router
      .post('/stock-movements', [controllers.StockMovements, 'store'])
      .as('stock_movements.store')

    router
      .get('/inventory-counts', [controllers.InventoryCounts, 'index'])
      .as('inventory_counts.index')
    router
      .get('/inventory-counts/create', [controllers.InventoryCounts, 'create'])
      .as('inventory_counts.create')
    router
      .post('/inventory-counts', [controllers.InventoryCounts, 'store'])
      .as('inventory_counts.store')
    router
      .get('/inventory-counts/:id', [controllers.InventoryCounts, 'show'])
      .as('inventory_counts.show')
    router
      .post('/inventory-counts/:id/validate', [controllers.InventoryCounts, 'validateCount'])
      .as('inventory_counts.validate')

    // Achats & Approvisionnements
    router.get('/purchases', [controllers.Purchases, 'index']).as('purchases.index')
    router.get('/purchases/create', [controllers.Purchases, 'create']).as('purchases.create')
    router.post('/purchases', [controllers.Purchases, 'store']).as('purchases.store')
    router.get('/purchases/:id', [controllers.Purchases, 'show']).as('purchases.show')
    router.get('/purchases/:id/edit', [controllers.Purchases, 'edit']).as('purchases.edit')
    router.post('/purchases/:id', [controllers.Purchases, 'update']).as('purchases.update')
    router.post('/purchases/:id/convert', [controllers.Purchases, 'convert']).as('purchases.convert')
    router
      .post('/purchases/:id/receive-stock', [controllers.Purchases, 'receiveStock'])
      .as('purchases.receiveStock')
    router.post('/purchases/:id/cancel', [controllers.Purchases, 'cancel']).as('purchases.cancel')
    router
      .post('/purchases/:id/payments', [controllers.Purchases, 'recordPayment'])
      .as('purchases.payments.store')

    // Ventes & Facturation
    router.get('/sales', [controllers.SalesDocuments, 'index']).as('sales.index')
    router.get('/sales/export', [controllers.SalesDocuments, 'exportCsv']).as('sales.export')
    router.get('/sales/create', [controllers.SalesDocuments, 'create']).as('sales.create')
    router.post('/sales', [controllers.SalesDocuments, 'store']).as('sales.store')
    router.get('/sales/:id', [controllers.SalesDocuments, 'show']).as('sales.show')
    router.get('/sales/:id/edit', [controllers.SalesDocuments, 'edit']).as('sales.edit')
    router.post('/sales/:id', [controllers.SalesDocuments, 'update']).as('sales.update')
    router.post('/sales/:id/send', [controllers.SalesDocuments, 'send']).as('sales.send')
    router.post('/sales/:id/reject', [controllers.SalesDocuments, 'reject']).as('sales.reject')
    router.post('/sales/:id/convert', [controllers.SalesDocuments, 'convert']).as('sales.convert')
    router
      .post('/sales/:id/deduct-stock', [controllers.SalesDocuments, 'deductStock'])
      .as('sales.deductStock')
    router.post('/sales/:id/cancel', [controllers.SalesDocuments, 'cancel']).as('sales.cancel')
    router.get('/sales/:id/print', [controllers.SalesDocuments, 'print']).as('sales.print')
    router.get('/sales/:id/pdf', [controllers.SalesDocuments, 'pdf']).as('sales.pdf')
    router.post('/sales/:id/payments', [controllers.Payments, 'store']).as('sales.payments.store')

    // Finance : Balance âgée & Trésorerie
    router.get('/finance/aging', [controllers.Finance, 'aging']).as('finance.aging')
    router.get('/finance/cashflow', [controllers.Finance, 'cashflow']).as('finance.cashflow')

    // Paramètres entreprise
    router
      .get('/settings/company', [controllers.CompanySettings, 'edit'])
      .as('settings.company.edit')
    router
      .post('/settings/company', [controllers.CompanySettings, 'update'])
      .as('settings.company.update')
    router
      .get('/settings/audit-logs', [controllers.AuditLogs, 'index'])
      .as('settings.audit_logs.index')

    // RH : Annuaire, Congés, Paie, Pointage
    router.get('/hr/employees', [controllers.Employees, 'index']).as('hr.employees.index')
    router.get('/hr/employees/create', [controllers.Employees, 'create']).as('hr.employees.create')
    router.post('/hr/employees', [controllers.Employees, 'store']).as('hr.employees.store')
    router.get('/hr/employees/:id/edit', [controllers.Employees, 'edit']).as('hr.employees.edit')
    router.post('/hr/employees/:id', [controllers.Employees, 'update']).as('hr.employees.update')
    router
      .post('/hr/employees/:id/toggle-active', [controllers.Employees, 'toggleActive'])
      .as('hr.employees.toggleActive')

    router.get('/hr/leaves', [controllers.LeaveRequests, 'index']).as('hr.leaves.index')
    router.post('/hr/leaves', [controllers.LeaveRequests, 'store']).as('hr.leaves.store')
    router
      .post('/hr/leaves/:id/decide', [controllers.LeaveRequests, 'decide'])
      .as('hr.leaves.decide')

    router.get('/hr/payroll', [controllers.Payroll, 'index']).as('hr.payroll.index')
    router.get('/hr/payroll/export', [controllers.Payroll, 'exportCsv']).as('hr.payroll.export')
    router
      .get('/hr/payroll/:userId/:period/payslip', [controllers.Payroll, 'payslip'])
      .as('hr.payroll.payslip')
    router.post('/hr/payroll', [controllers.Payroll, 'store']).as('hr.payroll.store')

    router.get('/hr/attendances', [controllers.Attendances, 'index']).as('hr.attendances.index')
    router
      .post('/hr/attendances/check-in', [controllers.Attendances, 'checkIn'])
      .as('hr.attendances.checkIn')
    router
      .post('/hr/attendances/check-out', [controllers.Attendances, 'checkOut'])
      .as('hr.attendances.checkOut')
    router.post('/hr/attendances', [controllers.Attendances, 'store']).as('hr.attendances.store')
  })
  .use([middleware.auth(), middleware.activeUser()])
