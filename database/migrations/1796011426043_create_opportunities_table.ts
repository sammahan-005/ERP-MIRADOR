import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'opportunities'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table
        .integer('party_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('parties')
        .onDelete('CASCADE')
      table
        .integer('user_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('users')
        .onDelete('CASCADE')
      table.string('title', 180).notNullable()
      table.string('stage', 30).notNullable().defaultTo('prospect')
      table.integer('estimated_amount').notNullable().defaultTo(0)
      table.integer('probability').notNullable().defaultTo(20)
      table.date('expected_close_date').nullable()
      table.text('notes').nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
