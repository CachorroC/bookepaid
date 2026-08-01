import { PrismaClient } from "#@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

// Prisma 7 generates a driver-less client — a connection adapter must be
// passed in explicitly (see prisma-database-setup skill / prisma-upgrade-v7
// reference read during S1). We use the Postgres driver adapter (`pg`) against
// the Supabase Transaction Pooler connection string (DATABASE_URL, port 6543,
// pgbouncer=true) — appropriate for a long-lived Node.js server per this
// repo's `next start` deployment target (see AGENTS.md / IMPLEMENTATION_STAGES.md).
//
// Standard globalThis-cached singleton so Next.js dev-mode HMR doesn't spawn
// a new PrismaClient (and a new connection pool) on every module reload.

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient() {
  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
  });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
