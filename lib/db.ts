import { PrismaClient } from '@prisma/client';
import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaPg } from '@prisma/adapter-pg';

// Neon's serverless driver talks to Neon over HTTP/WebSocket and cannot reach a
// plain local Postgres, so a localhost DATABASE_URL (local development) uses the
// standard pg driver instead.
function isLocalDatabase(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const host = new URL(url).hostname;
    return host === 'localhost' || host === '127.0.0.1';
  } catch {
    return false;
  }
}

const prismaClientSingleton = () => {
  const connectionString = process.env.DATABASE_URL;
  const adapter = isLocalDatabase(connectionString)
    ? new PrismaPg({ connectionString })
    : new PrismaNeon({ connectionString });

  return new PrismaClient({ adapter });
};

declare global {
  var prismaGlobal: undefined | ReturnType<typeof prismaClientSingleton>;
}

export const prisma = globalThis.prismaGlobal ?? prismaClientSingleton();

if (process.env.NODE_ENV !== 'production') globalThis.prismaGlobal = prisma;
