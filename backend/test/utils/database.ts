import type { PrismaService } from '../../src/prisma/prisma.service.js';

/**
 * Empties every table of the test database, so that each test starts from a
 * known state. The migrations table is kept.
 *
 * Refuses to run on a database whose name does not end with "_test": a wrong
 * DATABASE_URL must never wipe the development data.
 */
export async function resetDatabase(prisma: PrismaService): Promise<void> {
  const [{ name }] = await prisma.$queryRaw<{ name: string }[]>`
    SELECT current_database() AS name`;
  if (!name.endsWith('_test')) {
    throw new Error(`Refusing to empty "${name}": not a test database.`);
  }

  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length === 0) return;

  const list = tables.map(({ tablename }) => `"${tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE ${list} RESTART IDENTITY CASCADE`);
}
