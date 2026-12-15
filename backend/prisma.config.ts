import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// On the host, the variables live in the .env file at the root of the repo.
// In Docker and in the CI, they are already in the environment.
if (!process.env.DATABASE_URL && existsSync('../.env')) {
  process.loadEnvFile('../.env');
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // `prisma generate` needs no database: an empty URL is enough for it.
    url: process.env.DATABASE_URL ?? '',
  },
});
