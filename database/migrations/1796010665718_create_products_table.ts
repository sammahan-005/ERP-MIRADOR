import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'products'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table.string('sku', 50).notNullable().unique()
      table.string('type', 20).notNullable().defaultTo('product')
      table.string('name', 150).notNullable()
      table.text('description').nullable()
      table.string('unit', 30).notNullable().defaultTo('unité')
      table.integer('unit_price').notNullable().defaultTo(0)
      table.integer('cost_price').notNullable().defaultTo(0)
      table.integer('vat_rate').notNullable().defaultTo(18)
      table.integer('stock_quantity').notNullable().defaultTo(0)
      table.integer('stock_alert_threshold').notNullable().defaultTo(5)
      table.boolean('is_active').notNullable().defaultTo(true)

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
