import env from '#start/env'
import app from '@adonisjs/core/services/app'
import { defineConfig } from '@adonisjs/lucid'

const databaseUrl = env.get('DATABASE_URL')

const dbConfig = defineConfig({
  /**
   * Default connection used for all queries ('sqlite' en local, 'pg' en prod avec Neon).
   */
  connection: env.get('DB_CONNECTION') ?? (databaseUrl ? 'pg' : 'sqlite'),

  /**
   * Pretty-print SQL debug output in development logs.
   */
  prettyPrintDebugQueries: true,

  connections: {
    /**
     * SQLite connection (développement local).
     */
    sqlite: {
      client: 'better-sqlite3',
      connection: {
        filename: app.tmpPath(env.get('DB_DATABASE') ?? 'db.sqlite3'),
      },
      useNullAsDefault: true,
      migrations: {
        naturalSort: true,
        paths: ['database/migrations'],
      },
      schemaGeneration: {
        enabled: true,
        rulesPaths: ['./database/schema_rules.js'],
      },
      debug: app.inDev,
    },

    /**
     * PostgreSQL / Neon Serverless connection.
     * Supporte directement DATABASE_URL fourni par Neon (avec SSL activé).
     */
    pg: {
      client: 'pg',
      connection: databaseUrl
        ? {
            connectionString: databaseUrl,
            ssl: env.get('DB_SSL') === false ? false : { rejectUnauthorized: false },
          }
        : {
            host: env.get('DB_HOST', '127.0.0.1'),
            port: env.get('DB_PORT', 5432),
            user: env.get('DB_USER', 'postgres'),
            password: env.get('DB_PASSWORD', ''),
            database: env.get('DB_DATABASE', 'mirador'),
            ssl: env.get('DB_SSL') ? { rejectUnauthorized: false } : false,
          },
      pool: {
        min: 0,
        max: 10,
        idleTimeoutMillis: 30000,
      },
      migrations: {
        naturalSort: true,
        paths: ['database/migrations'],
      },
      schemaGeneration: {
        enabled: true,
        rulesPaths: ['./database/schema_rules.js'],
      },
      debug: app.inDev,
    },
  },
})

export default dbConfig
