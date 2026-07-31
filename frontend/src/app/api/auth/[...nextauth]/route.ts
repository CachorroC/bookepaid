import { handlers } from "#@/lib/auth";

// Prisma's query engine doesn't run on Edge — pin Node.js explicitly.
export const runtime = "nodejs";

export const { GET, POST } = handlers;
