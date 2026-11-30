import type User from '#models/user'
import type Party from '#models/party'
import { BasePolicy } from '@adonisjs/bouncer'
import type { AuthorizerResponse } from '@adonisjs/bouncer/types'

export default class PartyPolicy extends BasePolicy {
  viewAny(user: User): AuthorizerResponse {
    return (
      user.role === 'admin' ||
      user.role === 'manager' ||
      user.role === 'sales' ||
      user.role === 'accountant'
    )
  }

  view(user: User, party: Party): AuthorizerResponse {
    if (user.role === 'admin' || user.role === 'manager' || user.role === 'accountant') {
      return true
    }
    if (user.role === 'sales') {
      return party.assignedUserId === user.id
    }
    return false
  }

  create(user: User): AuthorizerResponse {
    return user.role === 'admin' || user.role === 'manager' || user.role === 'sales'
  }

  update(user: User, party: Party): AuthorizerResponse {
    if (user.role === 'admin' || user.role === 'manager') {
      return true
    }
    if (user.role === 'sales') {
      return party.assignedUserId === user.id
    }
    return false
  }
}
