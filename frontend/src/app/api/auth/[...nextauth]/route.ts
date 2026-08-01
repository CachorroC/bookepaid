import { handlers } from "#@/lib/auth";

// NOTE: this project has `cacheComponents: true` in next.config.ts. Under
// Cache Components, Node.js is the *only* runtime and the `runtime` route
// segment config is unsupported entirely (setting it, even to "nodejs",
// throws a build error telling you to remove it) — this deviates from the
// plan's groundwork note to "pin runtime = 'nodejs' on every route touching
// Prisma", which held before cacheComponents was confirmed enabled here.
// Node.js is already guaranteed, so no export is needed or allowed.

export const { GET, POST } = handlers;
