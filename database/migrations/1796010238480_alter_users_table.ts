import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'users'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('role', 30).notNullable().defaultTo('staff')
      table.string('department', 100).nullable()
      table.string('job_title', 100).nullable()
      table.string('phone', 40).nullable()
      table.integer('base_salary').notNullable().defaultTo(0)
      table.date('hired_at').nullable()
      table.boolean('is_active').notNullable().defaultTo(true)
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('role')
      table.dropColumn('department')
      table.dropColumn('job_title')
      table.dropColumn('phone')
      table.dropColumn('base_salary')
      table.dropColumn('hired_at')
      table.dropColumn('is_active')
    })
  }
}
