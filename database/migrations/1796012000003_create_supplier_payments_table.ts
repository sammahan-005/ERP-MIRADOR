import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'supplier_payments'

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
        .integer('user_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('users')
        .onDelete('SET NULL')
      table.integer('amount').notNullable()
      table.string('method', 30).notNullable().defaultTo('transfer')
      table.string('reference', 100).nullable()
      table.date('paid_at').notNullable()
      table.text('notes').nullable()

      table.timestamp('created_at').notNullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}

