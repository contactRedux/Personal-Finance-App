import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  rootDir: '.',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.ts'],
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/__tests__/**',
    '!src/server.ts',
    '!src/config/database.ts',
    '!src/config/env.ts',
    '!src/config/logger.ts',
    '!src/jobs/scheduler.ts',
    '!src/routes/**',
    '!src/services/plaid.service.ts',
    '!src/services/email.service.ts',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],
  coverageThreshold: {
    global: { lines: 80, functions: 80, branches: 70, statements: 80 },
  },
  setupFiles: ['<rootDir>/src/__tests__/setup.ts'],
  clearMocks: true,
  restoreMocks: true,
  moduleNameMapper: {
    '^../config/database$': '<rootDir>/src/__tests__/__mocks__/database.ts',
    '^../../config/database$': '<rootDir>/src/__tests__/__mocks__/database.ts',
    '^../config/env$': '<rootDir>/src/__tests__/__mocks__/env.ts',
    '^../../config/env$': '<rootDir>/src/__tests__/__mocks__/env.ts',
    '^../config/logger$': '<rootDir>/src/__tests__/__mocks__/logger.ts',
    '^../../config/logger$': '<rootDir>/src/__tests__/__mocks__/logger.ts',
  },
};

export default config;
