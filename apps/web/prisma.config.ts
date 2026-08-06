import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    // DATABASE_URL — pooled (PgBouncer). Used at runtime.
    // DIRECT_URL is set in schema.prisma's datasource block for migrations.
    url: env("DATABASE_URL"),
  },
});
