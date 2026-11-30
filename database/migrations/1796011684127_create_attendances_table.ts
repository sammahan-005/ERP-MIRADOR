import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'attendances'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table
        .integer('user_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('users')
        .onDelete('CASCADE')
      table.date('work_date').notNullable()
      table.string('check_in', 10).nullable()
      table.string('check_out', 10).nullable()
      table.string('status', 20).notNullable().defaultTo('present')
      table.text('notes').nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()

      table.unique(['user_id', 'work_date'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
