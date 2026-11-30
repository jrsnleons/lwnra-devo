import { PrismaClient } from '@prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

// The database is Hostinger's MySQL (MariaDB) on the same server as the app.
// DATABASE_URL looks like "mysql://user:pass@127.0.0.1:3306/dbname". Use
// 127.0.0.1, not "localhost": Node may resolve localhost to IPv6 (::1), which
// the Hostinger database user isn't allowed to connect from.
//
// A small pool: shared hosting caps connections per user, and one Node
// process never needs more than a handful at once.
const POOL_SIZE = 5;

export function poolUrl(url: string): string {
  const u = new URL(url.replace(/^mysql:/, 'mariadb:'));
  if (!u.searchParams.has('connectionLimit')) u.searchParams.set('connectionLimit', String(POOL_SIZE));
  return u.toString();
}

const prismaClientSingleton = () => {
  // Without DATABASE_URL (tests, a misconfigured server) importing this must not
  // throw; queries fail instead, with a connection error naming this placeholder.
  const url = process.env.DATABASE_URL || 'mysql://DATABASE_URL-not-set@127.0.0.1:3306/unset';
  return new PrismaClient({ adapter: new PrismaMariaDb(poolUrl(url)) });
};

declare global {
  var prismaGlobal: undefined | ReturnType<typeof prismaClientSingleton>;
}

export const prisma = globalThis.prismaGlobal ?? prismaClientSingleton();

if (process.env.NODE_ENV !== 'production') globalThis.prismaGlobal = prisma;
