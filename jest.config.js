module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/__tests__/**/*.ts', '**/?(*.)+(spec|test).ts'],
  transform: {
    '^.+\\.ts$': 'ts-jest',
  },
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.d.ts',
    '!src/index.ts',
    '!src/**/migrations/**',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'json', 'lcov', 'html'],
  // Enterprise coverage thresholds: ≥80% Lines, ≥70% Branches
  coverageThreshold: {
    global: {
      branches: 70,
      functions: 75,
      lines: 80,
      statements: 80,
    },
    // Tier-1 Critical Domains: ≥90% Branch coverage, ≥85% Lines
    // Payment Processing - Critical for business logic
    './src/domains/payment/services': {
      branches: 90,
      functions: 85,
      lines: 85,
      statements: 85,
    },
    // Payment Repositories - Critical for data integrity
    './src/domains/payment/repositories': {
      branches: 90,
      functions: 85,
      lines: 85,
      statements: 85,
    },
    // Order Processing - Critical for business logic
    './src/domains/order/services': {
      branches: 90,
      functions: 85,
      lines: 85,
      statements: 85,
    },
    // Webhook Processing - Critical for external integrations
    './src/api/v1/webhooks': {
      branches: 95,
      functions: 90,
      lines: 90,
      statements: 90,
    },
    // Auth Middleware - Critical for security
    './src/api/middleware/unified-auth.middleware.ts': {
      branches: 95,
      functions: 90,
      lines: 90,
      statements: 90,
    },
    './src/api/middleware/auth.middleware.ts': {
      branches: 95,
      functions: 90,
      lines: 90,
      statements: 90,
    },
    // Idempotency Middleware - Critical for data consistency
    './src/api/middleware/idempotency.middleware.ts': {
      branches: 95,
      functions: 90,
      lines: 90,
      statements: 90,
    },
    // Database Transaction Utilities - Critical for data integrity
    './src/infrastructure/database/transaction.ts': {
      branches: 90,
      functions: 85,
      lines: 85,
      statements: 85,
    },
    // Error Handling - Critical for reliability
    './src/infrastructure/errors': {
      branches: 85,
      functions: 80,
      lines: 80,
      statements: 80,
    },
    // Cache Infrastructure - Critical for performance
    './src/infrastructure/cache': {
      branches: 85,
      functions: 80,
      lines: 80,
      statements: 80,
    },
  },
  moduleNameMapper: {
    '^@domains/(.*)$': '<rootDir>/src/domains/$1',
    '^@adapters/(.*)$': '<rootDir>/src/adapters/$1',
    '^@api/(.*)$': '<rootDir>/src/api/$1',
    '^@infrastructure/(.*)$': '<rootDir>/src/infrastructure/$1',
  },
  // Force Jest to exit after tests complete
  forceExit: true,
  detectOpenHandles: false,
  // Global setup/teardown for database connections
  globalSetup: '<rootDir>/tests/global-setup.ts',
  globalTeardown: '<rootDir>/tests/teardown.ts',
  // Test timeout
  testTimeout: 30000,
};
