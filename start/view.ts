import edge from 'edge.js'
import { addCollection, edgeIconify } from 'edge-iconify'
import lucideIcons from '@iconify-json/lucide/icons.json' with { type: 'json' }
import { DateTime } from 'luxon'
import { USER_ROLE_LABELS, type UserRole } from '#models/user'

edge.use(edgeIconify)
addCollection(lucideIcons)

/**
 * Formate un montant entier en devise (par défaut FCFA / XAF)
 */
edge.global('formatMoney', (amount: number | null | undefined, currency = 'XAF') => {
  const value = Math.round(Number(amount ?? 0))
  const formatted = new Intl.NumberFormat('fr-FR').format(value)
  const label = currency === 'XAF' || currency === 'XOF' ? 'FCFA' : currency
  return `${formatted} ${label}`
})

/**
 * Formate une date Luxon ou ISO en dd/MM/yyyy
 */
edge.global('formatDate', (value: DateTime | string | null | undefined) => {
  if (!value) return '—'
  if (typeof value === 'string') {
    const dt = DateTime.fromISO(value)
    return dt.isValid ? dt.toFormat('dd/MM/yyyy') : value
  }
  return value.toFormat('dd/MM/yyyy')
})

/**
 * Libellé lisible du rôle utilisateur
 */
edge.global('roleLabel', (role: string) => {
  return USER_ROLE_LABELS[role as UserRole] ?? role
})
