import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'document_sequences'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table.string('prefix', 20).notNullable()
      table.integer('year').notNullable().defaultTo(0)
      table.integer('last_number').notNullable().defaultTo(0)

      table.unique(['prefix', 'year'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
