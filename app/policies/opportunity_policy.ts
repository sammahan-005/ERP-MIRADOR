import type User from '#models/user'
import type Opportunity from '#models/opportunity'
import { BasePolicy } from '@adonisjs/bouncer'
import type { AuthorizerResponse } from '@adonisjs/bouncer/types'

export default class OpportunityPolicy extends BasePolicy {
  viewAny(user: User): AuthorizerResponse {
    return user.role === 'admin' || user.role === 'manager' || user.role === 'sales'
  }

  view(user: User, opp: Opportunity): AuthorizerResponse {
    if (user.role === 'admin' || user.role === 'manager') {
      return true
    }
    if (user.role === 'sales') {
      return opp.userId === user.id
    }
    return false
  }

  create(user: User): AuthorizerResponse {
    return user.role === 'admin' || user.role === 'manager' || user.role === 'sales'
  }

  update(user: User, opp: Opportunity): AuthorizerResponse {
    if (user.role === 'admin' || user.role === 'manager') {
      return true
    }
    if (user.role === 'sales') {
      return opp.userId === user.id
    }
    return false
  }

  convertToQuote(user: User, opp: Opportunity): AuthorizerResponse {
    if (opp.stage === 'lost') {
      return false
    }
    if (user.role === 'admin' || user.role === 'manager') {
      return true
    }
    if (user.role === 'sales') {
      return opp.userId === user.id
    }
    return false
  }
}
