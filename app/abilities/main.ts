import { Bouncer } from '@adonisjs/bouncer'
import type User from '#models/user'

/**
 * Paramètres entreprise (identite, TVA, devise) : admin, manager, accountant
 */
export const manageSettings = Bouncer.ability((user: User) => {
  return user.canManageSettings
})

/**
 * Gestion de l'annuaire & comptes employés : admin, manager
 */
export const manageEmployees = Bouncer.ability((user: User) => {
  return user.canManageHr
})

/**
 * Décisions RH (validation congés, pointage d'équipe) : admin, manager
 */
export const manageHrDecisions = Bouncer.ability((user: User) => {
  return user.canManageHr
})

/**
 * Gestion de la paie et avances : admin, manager, accountant
 */
export const managePayroll = Bouncer.ability((user: User) => {
  return user.canManagePayroll
})

/**
 * Lecture du catalogue produits : admin, manager, sales, warehouse, accountant
 */
export const viewCatalog = Bouncer.ability((user: User) => {
  return user.role !== 'staff'
})

/**
 * Gestion du catalogue et mouvements de stock : admin, manager, warehouse
 */
export const manageStock = Bouncer.ability((user: User) => {
  return user.canManageStock
})

/**
 * Accès à l'espace commercial & pipeline d'opportunités : admin, manager, sales
 */
export const accessSalesSpace = Bouncer.ability((user: User) => {
  return user.role === 'admin' || user.role === 'manager' || user.role === 'sales'
})

/**
 * Lecture/création des ventes (cloisonné pour sales dans les policies) : admin, manager, sales, accountant
 */
export const viewSales = Bouncer.ability((user: User) => {
  return user.canViewSales
})

/**
 * Lecture des commandes à préparer en entrepôt : admin, manager, warehouse
 */
export const viewWarehouseOrders = Bouncer.ability((user: User) => {
  return user.role === 'admin' || user.role === 'manager' || user.role === 'warehouse'
})

/**
 * Encaissements / paiements clients : admin, manager, accountant
 */
export const managePayments = Bouncer.ability((user: User) => {
  return user.canManagePayments
})

/**
 * Achats fournisseurs & réceptions : admin, manager, warehouse, accountant
 */
export const managePurchases = Bouncer.ability((user: User) => {
  return user.canManagePurchases
})

/**
 * Consultation du journal d'audit : admin uniquement
 */
export const viewAuditLogs = Bouncer.ability((user: User) => {
  return user.isAdmin
})
