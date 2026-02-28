/**
 * Knex.js Configuration
 * Database migration and query builder configuration
 */

require('dotenv').config();

module.exports = {
  development: {
    client: 'postgresql',
    connection: {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      database: process.env.DB_NAME || 'order_hub',
      user: process.env.DB_USER || 'order_hub_user',
      password: process.env.DB_PASSWORD || 'change_me_in_production',
      ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
    },
    pool: {
      min: 2,
      max: 10,
      acquireTimeoutMillis: 30000,
      createTimeoutMillis: 30000,
      destroyTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
      reapIntervalMillis: 1000,
      createRetryIntervalMillis: 200,
    },
    migrations: {
      directory: "./dist/infrastructure/database/migrations",
      tableName: 'knex_migrations',
      extension: 'js',
      loadExtensions: ['.js'],
    },
    seeds: {
      directory: "./dist/infrastructure/database/seeds",
      extension: 'js',
    },
    debug: process.env.NODE_ENV === 'development',
  },

  staging: {
    client: 'postgresql',
    connection: {
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT || '5432', 10),
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
      // Security: Set statement timeout to prevent hanging queries (30 seconds)
      statement_timeout: parseInt(process.env.DB_STATEMENT_TIMEOUT_MS || '30000', 10),
    },
    pool: {
      min: 2,
      max: parseInt(process.env.DB_POOL_MAX || '15', 10),
      acquireTimeoutMillis: 60000,
      createTimeoutMillis: 30000,
      destroyTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
      reapIntervalMillis: 1000,
      createRetryIntervalMillis: 200,
    },
    migrations: {
      directory: "./dist/infrastructure/database/migrations",
      tableName: 'knex_migrations',
      extension: 'js',
      loadExtensions: ['.js'],
    },
  },

  test: {
    client: 'postgresql',
    connection: {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      database: process.env.DB_NAME || 'test_order_hub',
      user: process.env.DB_USER || 'test_user',
      password: process.env.DB_PASSWORD || 'test_password',
      ssl: false,
    },
    pool: {
      min: 1,
      max: 5,
    },
    migrations: {
      // In Tests verwenden wir src statt dist, da dist nicht gebaut wird
      directory: "./src/infrastructure/database/migrations",
      tableName: 'knex_migrations',
      extension: 'ts',
      loadExtensions: ['.ts'],
    },
  },

  production: {
    client: 'postgresql',
    connection: {
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT || '5432', 10),
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
      // Security: Set statement timeout to prevent hanging queries (30 seconds)
      statement_timeout: parseInt(process.env.DB_STATEMENT_TIMEOUT_MS || '30000', 10),
    },
    pool: {
      min: 3,
      max: parseInt(process.env.DB_POOL_MAX || '30', 10),
      acquireTimeoutMillis: 60000,
      createTimeoutMillis: 30000,
      destroyTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
      reapIntervalMillis: 1000,
      createRetryIntervalMillis: 200,
    },
    migrations: {
      directory: "./dist/infrastructure/database/migrations",
      tableName: 'knex_migrations',
      extension: 'js',
      loadExtensions: ['.js'],
    },
  },
};
