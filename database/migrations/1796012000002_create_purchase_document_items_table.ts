import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'purchase_document_items'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table
        .integer('purchase_document_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('purchase_documents')
        .onDelete('CASCADE')
      table
        .integer('product_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('products')
        .onDelete('SET NULL')
      table.string('description', 255).notNullable()
      table.integer('quantity').notNullable().defaultTo(1)
      table.integer('unit_cost').notNullable().defaultTo(0)
      table.integer('vat_rate').notNullable().defaultTo(18)
      table.integer('line_total_ht').notNullable().defaultTo(0)
      table.integer('line_total_vat').notNullable().defaultTo(0)
      table.integer('line_total_ttc').notNullable().defaultTo(0)
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}

