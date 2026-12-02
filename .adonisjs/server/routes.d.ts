import '@adonisjs/core/types/http'

type ParamValue = string | number | bigint | boolean

export type ScannedRoutes = {
  ALL: {
    'home': { paramsTuple?: []; params?: {} }
    'verify.document': { paramsTuple: [ParamValue]; params: {'number': ParamValue} }
    'new_account.create': { paramsTuple?: []; params?: {} }
    'new_account.store': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'session.store': { paramsTuple?: []; params?: {} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'search.global': { paramsTuple?: []; params?: {} }
    'session.destroy': { paramsTuple?: []; params?: {} }
    'account.edit': { paramsTuple?: []; params?: {} }
    'account.updateProfile': { paramsTuple?: []; params?: {} }
    'account.updatePassword': { paramsTuple?: []; params?: {} }
    'sales_space.index': { paramsTuple?: []; params?: {} }
    'opportunities.index': { paramsTuple?: []; params?: {} }
    'opportunities.create': { paramsTuple?: []; params?: {} }
    'opportunities.store': { paramsTuple?: []; params?: {} }
    'opportunities.edit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'opportunities.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'opportunities.moveStage': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'opportunities.convertToQuote': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'parties.index': { paramsTuple?: []; params?: {} }
    'parties.create': { paramsTuple?: []; params?: {} }
    'parties.store': { paramsTuple?: []; params?: {} }
    'parties.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'parties.edit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'parties.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'parties.activities.store': { paramsTuple: [ParamValue]; params: {'partyId': ParamValue} }
    'activities.toggle': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.index': { paramsTuple?: []; params?: {} }
    'products.create': { paramsTuple?: []; params?: {} }
    'products.store': { paramsTuple?: []; params?: {} }
    'products.edit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'stock_movements.index': { paramsTuple?: []; params?: {} }
    'stock_movements.store': { paramsTuple?: []; params?: {} }
    'sales.index': { paramsTuple?: []; params?: {} }
    'sales.create': { paramsTuple?: []; params?: {} }
    'sales.store': { paramsTuple?: []; params?: {} }
    'sales.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.edit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.convert': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.deductStock': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.cancel': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.print': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.pdf': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.export': { paramsTuple?: []; params?: {} }
    'stock_movements.export': { paramsTuple?: []; params?: {} }
    'hr.payroll.export': { paramsTuple?: []; params?: {} }
    'finance.aging': { paramsTuple?: []; params?: {} }
    'finance.cashflow': { paramsTuple?: []; params?: {} }
    'inventory_counts.index': { paramsTuple?: []; params?: {} }
    'inventory_counts.create': { paramsTuple?: []; params?: {} }
    'inventory_counts.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchases.index': { paramsTuple?: []; params?: {} }
    'purchases.create': { paramsTuple?: []; params?: {} }
    'purchases.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchases.edit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'settings.audit_logs.index': { paramsTuple?: []; params?: {} }
    'hr.payroll.payslip': { paramsTuple: [ParamValue, ParamValue]; params: {'userId': ParamValue, 'period': ParamValue} }
    'sales.payments.store': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.send': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.reject': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'inventory_counts.store': { paramsTuple?: []; params?: {} }
    'inventory_counts.validate': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchases.store': { paramsTuple?: []; params?: {} }
    'purchases.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchases.convert': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchases.receiveStock': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchases.cancel': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchases.payments.store': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'settings.company.edit': { paramsTuple?: []; params?: {} }
    'settings.company.update': { paramsTuple?: []; params?: {} }
    'hr.employees.index': { paramsTuple?: []; params?: {} }
    'hr.employees.create': { paramsTuple?: []; params?: {} }
    'hr.employees.store': { paramsTuple?: []; params?: {} }
    'hr.employees.edit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'hr.employees.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'hr.employees.toggleActive': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'hr.leaves.index': { paramsTuple?: []; params?: {} }
    'hr.leaves.store': { paramsTuple?: []; params?: {} }
    'hr.leaves.decide': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'hr.payroll.index': { paramsTuple?: []; params?: {} }
    'hr.payroll.store': { paramsTuple?: []; params?: {} }
    'hr.attendances.index': { paramsTuple?: []; params?: {} }
    'hr.attendances.checkIn': { paramsTuple?: []; params?: {} }
    'hr.attendances.checkOut': { paramsTuple?: []; params?: {} }
    'hr.attendances.store': { paramsTuple?: []; params?: {} }
  }
  GET: {
    'home': { paramsTuple?: []; params?: {} }
    'verify.document': { paramsTuple: [ParamValue]; params: {'number': ParamValue} }
    'new_account.create': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'search.global': { paramsTuple?: []; params?: {} }
    'account.edit': { paramsTuple?: []; params?: {} }
    'sales_space.index': { paramsTuple?: []; params?: {} }
    'opportunities.index': { paramsTuple?: []; params?: {} }
    'opportunities.create': { paramsTuple?: []; params?: {} }
    'opportunities.edit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'parties.index': { paramsTuple?: []; params?: {} }
    'parties.create': { paramsTuple?: []; params?: {} }
    'parties.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'parties.edit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.index': { paramsTuple?: []; params?: {} }
    'products.create': { paramsTuple?: []; params?: {} }
    'products.edit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'stock_movements.index': { paramsTuple?: []; params?: {} }
    'sales.index': { paramsTuple?: []; params?: {} }
    'sales.create': { paramsTuple?: []; params?: {} }
    'sales.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.edit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.print': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.pdf': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.export': { paramsTuple?: []; params?: {} }
    'stock_movements.export': { paramsTuple?: []; params?: {} }
    'hr.payroll.export': { paramsTuple?: []; params?: {} }
    'finance.aging': { paramsTuple?: []; params?: {} }
    'finance.cashflow': { paramsTuple?: []; params?: {} }
    'inventory_counts.index': { paramsTuple?: []; params?: {} }
    'inventory_counts.create': { paramsTuple?: []; params?: {} }
    'inventory_counts.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchases.index': { paramsTuple?: []; params?: {} }
    'purchases.create': { paramsTuple?: []; params?: {} }
    'purchases.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchases.edit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'settings.audit_logs.index': { paramsTuple?: []; params?: {} }
    'hr.payroll.payslip': { paramsTuple: [ParamValue, ParamValue]; params: {'userId': ParamValue, 'period': ParamValue} }
    'settings.company.edit': { paramsTuple?: []; params?: {} }
    'hr.employees.index': { paramsTuple?: []; params?: {} }
    'hr.employees.create': { paramsTuple?: []; params?: {} }
    'hr.employees.edit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'hr.leaves.index': { paramsTuple?: []; params?: {} }
    'hr.payroll.index': { paramsTuple?: []; params?: {} }
    'hr.attendances.index': { paramsTuple?: []; params?: {} }
  }
  HEAD: {
    'home': { paramsTuple?: []; params?: {} }
    'verify.document': { paramsTuple: [ParamValue]; params: {'number': ParamValue} }
    'new_account.create': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'search.global': { paramsTuple?: []; params?: {} }
    'account.edit': { paramsTuple?: []; params?: {} }
    'sales_space.index': { paramsTuple?: []; params?: {} }
    'opportunities.index': { paramsTuple?: []; params?: {} }
    'opportunities.create': { paramsTuple?: []; params?: {} }
    'opportunities.edit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'parties.index': { paramsTuple?: []; params?: {} }
    'parties.create': { paramsTuple?: []; params?: {} }
    'parties.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'parties.edit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.index': { paramsTuple?: []; params?: {} }
    'products.create': { paramsTuple?: []; params?: {} }
    'products.edit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'stock_movements.index': { paramsTuple?: []; params?: {} }
    'sales.index': { paramsTuple?: []; params?: {} }
    'sales.create': { paramsTuple?: []; params?: {} }
    'sales.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.edit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.print': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.pdf': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.export': { paramsTuple?: []; params?: {} }
    'stock_movements.export': { paramsTuple?: []; params?: {} }
    'hr.payroll.export': { paramsTuple?: []; params?: {} }
    'finance.aging': { paramsTuple?: []; params?: {} }
    'finance.cashflow': { paramsTuple?: []; params?: {} }
    'inventory_counts.index': { paramsTuple?: []; params?: {} }
    'inventory_counts.create': { paramsTuple?: []; params?: {} }
    'inventory_counts.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchases.index': { paramsTuple?: []; params?: {} }
    'purchases.create': { paramsTuple?: []; params?: {} }
    'purchases.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchases.edit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'settings.audit_logs.index': { paramsTuple?: []; params?: {} }
    'hr.payroll.payslip': { paramsTuple: [ParamValue, ParamValue]; params: {'userId': ParamValue, 'period': ParamValue} }
    'settings.company.edit': { paramsTuple?: []; params?: {} }
    'hr.employees.index': { paramsTuple?: []; params?: {} }
    'hr.employees.create': { paramsTuple?: []; params?: {} }
    'hr.employees.edit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'hr.leaves.index': { paramsTuple?: []; params?: {} }
    'hr.payroll.index': { paramsTuple?: []; params?: {} }
    'hr.attendances.index': { paramsTuple?: []; params?: {} }
  }
  POST: {
    'new_account.store': { paramsTuple?: []; params?: {} }
    'session.store': { paramsTuple?: []; params?: {} }
    'session.destroy': { paramsTuple?: []; params?: {} }
    'account.updateProfile': { paramsTuple?: []; params?: {} }
    'account.updatePassword': { paramsTuple?: []; params?: {} }
    'opportunities.store': { paramsTuple?: []; params?: {} }
    'opportunities.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'opportunities.moveStage': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'opportunities.convertToQuote': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'parties.store': { paramsTuple?: []; params?: {} }
    'parties.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'parties.activities.store': { paramsTuple: [ParamValue]; params: {'partyId': ParamValue} }
    'activities.toggle': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.store': { paramsTuple?: []; params?: {} }
    'products.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'stock_movements.store': { paramsTuple?: []; params?: {} }
    'sales.store': { paramsTuple?: []; params?: {} }
    'sales.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.convert': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.deductStock': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.cancel': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.payments.store': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.send': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.reject': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'inventory_counts.store': { paramsTuple?: []; params?: {} }
    'inventory_counts.validate': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchases.store': { paramsTuple?: []; params?: {} }
    'purchases.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchases.convert': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchases.receiveStock': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchases.cancel': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchases.payments.store': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'settings.company.update': { paramsTuple?: []; params?: {} }
    'hr.employees.store': { paramsTuple?: []; params?: {} }
    'hr.employees.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'hr.employees.toggleActive': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'hr.leaves.store': { paramsTuple?: []; params?: {} }
    'hr.leaves.decide': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'hr.payroll.store': { paramsTuple?: []; params?: {} }
    'hr.attendances.checkIn': { paramsTuple?: []; params?: {} }
    'hr.attendances.checkOut': { paramsTuple?: []; params?: {} }
    'hr.attendances.store': { paramsTuple?: []; params?: {} }
  }
}
declare module '@adonisjs/core/types/http' {
  export interface RoutesList extends ScannedRoutes {}
}