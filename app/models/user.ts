import { UserSchema } from '#database/schema'
import hash from '@adonisjs/core/services/hash'
import { compose } from '@adonisjs/core/helpers'
import { withAuthFinder } from '@adonisjs/auth/mixins/lucid'

export const USER_ROLES = ['admin', 'manager', 'sales', 'warehouse', 'accountant', 'staff'] as const
export type UserRole = (typeof USER_ROLES)[number]

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrateur',
  manager: 'Manager / Direction',
  sales: 'Commercial',
  warehouse: 'Magasinier / Stock',
  accountant: 'Comptable',
  staff: 'Employé',
}

/**
 * User model represents an employee/user in the ERP.
 * It extends UserSchema and includes authentication capabilities
 * through the withAuthFinder mixin.
 */
export default class User extends compose(UserSchema, withAuthFinder(hash)) {
  /**
   * Get the user's initials from their full name or email.
   */
  get initials() {
    const [first, last] = this.fullName ? this.fullName.split(' ') : this.email.split('@')
    if (first && last) {
      return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase()
    }
    return `${first.slice(0, 2)}`.toUpperCase()
  }

  get roleLabel(): string {
    return USER_ROLE_LABELS[this.role as UserRole] ?? this.role
  }

  get isAdmin(): boolean {
    return this.role === 'admin'
  }

  get isManager(): boolean {
    return this.role === 'manager'
  }

  get isSales(): boolean {
    return this.role === 'sales'
  }

  get isWarehouse(): boolean {
    return this.role === 'warehouse'
  }

  get isAccountant(): boolean {
    return this.role === 'accountant'
  }

  get canManageHr(): boolean {
    return this.role === 'admin' || this.role === 'manager'
  }

  get canManageSettings(): boolean {
    return this.role === 'admin' || this.role === 'manager' || this.role === 'accountant'
  }

  get canManagePayroll(): boolean {
    return this.role === 'admin' || this.role === 'manager' || this.role === 'accountant'
  }

  get canManageStock(): boolean {
    return this.role === 'admin' || this.role === 'manager' || this.role === 'warehouse'
  }

  get canViewSales(): boolean {
    return (
      this.role === 'admin' ||
      this.role === 'manager' ||
      this.role === 'sales' ||
      this.role === 'accountant'
    )
  }

  get canManagePayments(): boolean {
    return this.role === 'admin' || this.role === 'manager' || this.role === 'accountant'
  }

  get canManagePurchases(): boolean {
    return (
      this.role === 'admin' ||
      this.role === 'manager' ||
      this.role === 'warehouse' ||
      this.role === 'accountant'
    )
  }
}
