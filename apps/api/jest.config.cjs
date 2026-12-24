/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testRegex: '\\.spec\\.ts$',
  transform: { '^.+\\.ts$': 'ts-jest' },
  // Workspace packages are tested from source, so `pnpm test` needs no prior build.
  moduleNameMapper: {
    '^@knowledge-hub/(utils|db)$': '<rootDir>/../$1/src',
  },
};
