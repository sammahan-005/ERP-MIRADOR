import type { HttpContext } from '@adonisjs/core/http'
import Party from '#models/party'
import Product from '#models/product'
import SalesDocument from '#models/sales_document'
import User from '#models/user'
import router from '@adonisjs/core/services/router'

export interface SearchResultItem {
  category: string
  title: string
  subtitle: string
  url: string
}

export default class SearchController {
  async global({ request, response, auth }: HttpContext) {
    const q = (request.input('q', '') as string).trim()
    if (q.length < 2) {
      return response.json({ results: [] })
    }

    const user = auth.user!
    const results: SearchResultItem[] = []

    const tasks: Promise<void>[] = []

    if (user.role !== 'staff' && user.role !== 'warehouse') {
      tasks.push(
        (async () => {
          const pQuery = Party.query()
            .where((b) => b.whereILike('name', `%${q}%`).orWhereILike('code', `%${q}%`))
            .limit(5)
          if (user.isSales) pQuery.where('assigned_user_id', user.id)
          const parties = await pQuery
          for (const p of parties) {
            results.push({
              category: 'Tiers',
              title: `${p.code} · ${p.name}`,
              subtitle: p.typeLabel,
              url: router.makeUrl('parties.show', { id: p.id }),
            })
          }
        })()
      )
    }

    if (user.role !== 'staff') {
      tasks.push(
        (async () => {
          const products = await Product.query()
            .where((b) => b.whereILike('name', `%${q}%`).orWhereILike('sku', `%${q}%`))
            .limit(5)
          for (const prod of products) {
            results.push({
              category: 'Catalogue',
              title: `${prod.sku} · ${prod.name}`,
              subtitle:
                prod.type === 'product'
                  ? `Stock : ${prod.stockQuantity} ${prod.unit}`
                  : 'Service',
              url: router.makeUrl('products.index', {}, { qs: { q: prod.sku } }),
            })
          }
        })(),
        (async () => {
          const sQuery = SalesDocument.query()
            .preload('party')
            .where((b) =>
              b.whereILike('number', `%${q}%`).orWhereHas('party', (pq) => pq.whereILike('name', `%${q}%`))
            )
            .limit(5)
          if (user.isSales) sQuery.where('user_id', user.id)
          else if (user.isWarehouse) sQuery.whereIn('doc_type', ['order', 'delivery_note'])
          const docs = await sQuery
          for (const d of docs) {
            results.push({
              category: 'Ventes',
              title: d.number,
              subtitle: `${d.docTypeLabel} · ${d.party?.name ?? ''} (${d.statusLabel})`,
              url: router.makeUrl('sales.show', { id: d.id }),
            })
          }
        })()
      )
    }

    if (user.canManageHr) {
      tasks.push(
        (async () => {
          const employees = await User.query()
            .where((b) => b.whereILike('full_name', `%${q}%`).orWhereILike('email', `%${q}%`))
            .limit(5)
          for (const emp of employees) {
            results.push({
              category: 'RH',
              title: emp.fullName || emp.email,
              subtitle: emp.roleLabel,
              url: router.makeUrl('hr.employees.edit', { id: emp.id }),
            })
          }
        })()
      )
    }

    await Promise.all(tasks)
    return response.json({ results: results.slice(0, 15) })
  }
}

