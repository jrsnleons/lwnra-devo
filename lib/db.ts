import { PrismaClient } from '@prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';

// The database is a single SQLite file on the same server as the app.
// DATABASE_URL looks like "file:/home/<user>/devo-data/devo.db" in production
// and "file:./data/devo.db" locally. Keep the file OUTSIDE the deploy folder so
// a new build doesn't replace it.
const prismaClientSingleton = () => {
  const url = process.env.DATABASE_URL || 'file:./data/devo.db';
  // `timeout`: wait up to 5s for a write lock instead of failing at once.
  const adapter = new PrismaBetterSqlite3({ url, timeout: 5000 });
  return new PrismaClient({ adapter });
};

declare global {
  var prismaGlobal: undefined | ReturnType<typeof prismaClientSingleton>;
}

export const prisma = globalThis.prismaGlobal ?? prismaClientSingleton();

if (process.env.NODE_ENV !== 'production') globalThis.prismaGlobal = prisma;
