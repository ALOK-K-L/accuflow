import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: '../prisma/schema.prisma',
  migrations: {
    // We now point directly to the local seed file
    seed: 'npx tsx ./seed.ts',
  },
  datasource: {
    url: process.env.DATABASE_URL || "postgresql://diocese_admin:secure_local_password@localhost:5432/accuflow?schema=public"
  }
});