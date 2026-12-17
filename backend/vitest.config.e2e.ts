import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // The test files share one database: running them one after the other
    // keeps a test from emptying the tables while another one uses them.
    fileParallelism: false,
    env: {
      // `make e2e` and the CI set TEST_DATABASE_URL to the test database.
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ??
        'postgresql://localhost:5432/esgourde_test',
      JWT_ACCESS_SECRET: 'x'.repeat(32),
      JWT_REFRESH_SECRET: 'y'.repeat(32),
      BACKEND_PORT: '3000',
      SMTP_HOST: 'localhost',
      SMTP_PORT: '1025',
      MAIL_FROM: 'Esgourde <no-reply@esgourde.local>',
      PUBLIC_URL: 'http://localhost:3000',
      
    },
  },
});