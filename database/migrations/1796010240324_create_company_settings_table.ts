import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'company_settings'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table.string('name', 150).notNullable().defaultTo('Mon Entreprise')
      table.text('address').nullable()
      table.string('phone', 40).nullable()
      table.string('email', 254).nullable()
      table.string('tax_id', 80).nullable()
      table.string('currency', 10).notNullable().defaultTo('XAF')
      table.integer('default_vat_rate').notNullable().defaultTo(18)
      table.text('invoice_footer').nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
