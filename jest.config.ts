import type { Config } from 'jest'

export default {
  // The root of your source code, typically /src
  // `<rootDir>` is a token Jest substitutes
  roots: ['<rootDir>/src'],

  automock: false,

  // Jest transformations -- using babel-jest for both TS and JS files
  transform: {
    // A bare `'babel-jest'` resolves from `jest-config`, whose copy is bound to Babel 7.
    '^.+\\.(ts|tsx|js|jsx)$': '<rootDir>/node_modules/babel-jest',
    'designSystem[\\\\/]Icon[\\\\/]icons[\\\\/].+\\.svg$': [
      '<rootDir>/__mocks__/svgMock.cjs',
      { filenameProp: 'data-filename' },
    ],
    '\\.svg$': '<rootDir>/__mocks__/svgMock.cjs',
  },

  transformIgnorePatterns: [
    // Ignore node_modules except:
    // - the htmlparser2 chain: sanitize-html >= 2.17.6 is CJS but depends on the ESM-only
    //   htmlparser2 v12 (hence its node >= 22.12 engine requirement, where require(ESM)
    //   works). Jest's CJS registry has no require(ESM), so these must go through babel.
    // The optional `.pnpm/` branch covers pnpm's virtual store layout
    // (node_modules/.pnpm/<pkg>@<version>/node_modules/<pkg>).
    '/node_modules[\\\\/](?!(\\.pnpm[\\\\/])?(htmlparser2|domelementtype|domhandler|domutils|dom-serializer|entities|@tanstack(\\+|[\\\\/])(react-table|table-core|react-store|store))[@\\\\/])',
    '^.+\\.module\\.(css|sass|scss)$',
  ],

  reporters: [
    'default',
    ['jest-junit', { outputDirectory: './TestResults', outputName: 'unit-junit.xml' }],
  ],

  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/types.{ts,tsx}',
    '!src/**/fixtures.ts',
    '!src/core/constants/*.{ts,tsx}',
    '!src/generated/*.{ts,tsx}',
    '!src/styles/**',
    '!src/pages/__devOnly/*.{ts,tsx}',
    '!src/**/__tests__/**',
    '!src/**/*Const.ts',
  ],
  coverageReporters: ['text-summary', 'lcov'],

  testEnvironment: 'jsdom',

  // Each worker is a full jsdom + babel process, so an uncapped run starves a
  // dev machine also hosting the Docker stack. CI passes --shard on top of this.
  maxWorkers: '50%',
  workerIdleMemoryLimit: '512MB',

  // Load early setup for console suppression (runs before test framework and imports)
  setupFiles: ['./jest-setup-early.ts'],
  // Load setup files before test execution
  setupFilesAfterEnv: ['./jest-setup.ts'],

  // Test spec file resolution pattern
  // Matches parent folder `__tests__` and filename
  // should contain `test` or `spec`.
  testMatch: ['<rootDir>/src/**/__tests__/**/*.{spec,test}.{ts,tsx}'],

  modulePaths: [],

  moduleNameMapper: {
    // drawerStack.ts uses import.meta.hot (Vite HMR) which Jest cannot parse —
    // always resolve to the mock that strips HMR. Must come before the ~/… rule.
    '^~/components/drawers/drawerStack$':
      '<rootDir>/src/components/drawers/__mocks__/drawerStack.ts',
    '^~/(.*)$': '<rootDir>/src/$1',
    'ace-builds': '<rootDir>/node_modules/ace-builds',
    '^apollo-upload-client/createUploadLink\\.mjs$':
      '<rootDir>/__mocks__/apolloUploadClientMock.cjs',
    '\\.(css|less|sass|scss)$': '<rootDir>/__mocks__/styleMock.cjs',
  },

  // Module file extensions for importing
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],

  globals: {
    APP_ENV: 'production',
    API_URL: 'http://localhost:3000',
    DOMAIN: 'localhost',
    APP_VERSION: '1.0.0',
    IS_REACT_ACT_ENVIRONMENT: true,
    LAGO_OAUTH_PROXY_URL: 'https://proxy.lago.dev',
    LAGO_DISABLE_SIGNUP: 'false',
    LAGO_SELF_SERVE_ENABLED: 'false',
    LAGO_US_FRONT_URL: '',
    LAGO_EU_FRONT_URL: '',
    LAGO_RECAPTCHA_SITE_KEY: '',
    LAGO_BILLING_ACCOUNTS_URL: '',
    NANGO_PUBLIC_KEY: '',
    SENTRY_DSN: 'https://sentry.io/',
    LAGO_DISABLE_PDF_GENERATION: 'false',
    LAGO_SUPERSET_URL: 'https://localhost:8089',
  },
} satisfies Config
