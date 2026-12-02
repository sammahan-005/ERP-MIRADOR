import type { HttpContext } from '@adonisjs/core/http'
import Product, { PRODUCT_TYPES, PRODUCT_TYPE_LABELS } from '#models/product'
import CompanySetting from '#models/company_setting'
import DocumentNumberingService from '#services/document_numbering_service'
import StockService from '#services/stock_service'
import { manageStock, viewCatalog } from '#abilities/main'
import { createProductValidator, updateProductValidator } from '#validators/product'

export default class ProductsController {
  async index({ view, request, bouncer }: HttpContext) {
    await bouncer.authorize(viewCatalog)

    const search = (request.input('q', '') as string).trim()
    const typeFilter = (request.input('type', '') as string).trim()
    const lowStockOnly = request.input('low_stock', '') === '1'
    const page = Math.max(1, Number(request.input('page', 1)) || 1)

    const query = Product.query().orderBy('is_active', 'desc').orderBy('name', 'asc')

    if (search) {
      query.where((q) => {
        q.whereILike('name', `%${search}%`).orWhereILike('sku', `%${search}%`)
      })
    }

    if (typeFilter && PRODUCT_TYPES.includes(typeFilter as (typeof PRODUCT_TYPES)[number])) {
      query.where('type', typeFilter)
    }

    if (lowStockOnly) {
      query.where('type', 'product').whereRaw('stock_quantity <= stock_alert_threshold')
    }

    const [products, settings] = await Promise.all([
      query.paginate(page, 25),
      CompanySetting.getSingleton(),
    ])
    products.baseUrl(request.url())
    products.queryString(request.qs())

    return view.render('pages/products/index', {
      products,
      settings,
      search,
      typeFilter,
      lowStockOnly,
      types: PRODUCT_TYPES,
      typeLabels: PRODUCT_TYPE_LABELS,
    })
  }

  async create({ view, bouncer }: HttpContext) {
    await bouncer.authorize(manageStock)
    const settings = await CompanySetting.getSingleton()

    return view.render('pages/products/form', {
      product: null,
      settings,
      types: PRODUCT_TYPES,
      typeLabels: PRODUCT_TYPE_LABELS,
    })
  }

  async store({ request, response, session, auth, bouncer }: HttpContext) {
    await bouncer.authorize(manageStock)
    const payload = await request.validateUsing(createProductValidator)

    const isService = payload.type === 'service'
    const initialStock = isService ? 0 : payload.stockQuantity

    let sku = payload.sku ? payload.sku.toUpperCase() : ''
    if (!sku) {
      const prefix = isService ? 'SRV' : 'PRD'
      do {
        sku = await DocumentNumberingService.nextNumber(prefix)
      } while (await Product.findBy('sku', sku))
    }

    const product = await Product.create({
      sku,
      type: payload.type,
      name: payload.name,
      description: payload.description ?? null,
      unit: payload.unit,
      unitPrice: payload.unitPrice,
      costPrice: payload.costPrice,
      vatRate: payload.vatRate,
      stockQuantity: 0,
      stockAlertThreshold: isService ? 0 : payload.stockAlertThreshold,
      isActive: payload.isActive ?? true,
    })

    if (!isService && initialStock > 0) {
      await StockService.recordMovement({
        productId: product.id,
        userId: auth.user?.id ?? null,
        type: 'in',
        quantity: initialStock,
        reason: 'Stock initial à la création',
        reference: product.sku,
      })
    }

    session.flash('success', `Article "${product.name}" ajouté au catalogue.`)
    return response.redirect().toRoute('products.index')
  }

  async edit({ params, view, bouncer }: HttpContext) {
    await bouncer.authorize(manageStock)
    const [product, settings] = await Promise.all([
      Product.findOrFail(params.id),
      CompanySetting.getSingleton(),
    ])

    return view.render('pages/products/form', {
      product,
      settings,
      types: PRODUCT_TYPES,
      typeLabels: PRODUCT_TYPE_LABELS,
    })
  }

  async update({ params, request, response, session, bouncer }: HttpContext) {
    await bouncer.authorize(manageStock)
    const product = await Product.findOrFail(params.id)
    const payload = await request.validateUsing(updateProductValidator, {
      meta: { productId: product.id },
    })

    const isService = payload.type === 'service'

    product.merge({
      sku: payload.sku.toUpperCase(),
      type: payload.type,
      name: payload.name,
      description: payload.description ?? null,
      unit: payload.unit,
      unitPrice: payload.unitPrice,
      costPrice: payload.costPrice,
      vatRate: payload.vatRate,
      stockAlertThreshold: isService ? 0 : payload.stockAlertThreshold,
      isActive: Boolean(payload.isActive ?? false),
    })
    await product.save()

    session.flash('success', `Article "${product.name}" mis à jour.`)
    return response.redirect().toRoute('products.index')
  }
}
