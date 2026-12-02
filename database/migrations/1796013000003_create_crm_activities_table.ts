import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'crm_activities'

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
        .integer('opportunity_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('opportunities')
        .onDelete('SET NULL')
      table
        .integer('user_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('users')
        .onDelete('SET NULL')
      table.string('type', 20).notNullable().defaultTo('note')
      table.string('subject', 200).notNullable()
      table.text('body').nullable()
      table.timestamp('due_at').nullable()
      table.timestamp('completed_at').nullable()
      table.timestamp('created_at').notNullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}

