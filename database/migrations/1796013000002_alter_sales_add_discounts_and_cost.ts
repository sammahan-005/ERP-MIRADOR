import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('sales_documents', (table) => {
      table.integer('global_discount_rate').notNullable().defaultTo(0)
    })

    this.schema.alterTable('sales_document_items', (table) => {
      table.integer('discount_rate').notNullable().defaultTo(0)
      table.integer('cost_price_snapshot').notNullable().defaultTo(0)
    })
  }

  async down() {
    this.schema.alterTable('sales_documents', (table) => {
      table.dropColumn('global_discount_rate')
    })

    this.schema.alterTable('sales_document_items', (table) => {
      table.dropColumn('discount_rate')
      table.dropColumn('cost_price_snapshot')
    })
  }
}

