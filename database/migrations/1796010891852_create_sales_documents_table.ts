import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'sales_documents'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table.string('doc_type', 20).notNullable()
      table.string('number', 40).notNullable().unique()
      table
        .integer('party_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('parties')
        .onDelete('RESTRICT')
      table
        .integer('user_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('users')
        .onDelete('SET NULL')
      table
        .integer('source_document_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('sales_documents')
        .onDelete('SET NULL')
      table.integer('opportunity_id').unsigned().nullable()
      table.string('status', 30).notNullable().defaultTo('draft')
      table.date('issue_date').notNullable()
      table.date('due_date').nullable()
      table.integer('subtotal_ht').notNullable().defaultTo(0)
      table.integer('total_vat').notNullable().defaultTo(0)
      table.integer('total_ttc').notNullable().defaultTo(0)
      table.integer('amount_paid').notNullable().defaultTo(0)
      table.boolean('stock_deducted').notNullable().defaultTo(false)
      table.text('notes').nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
