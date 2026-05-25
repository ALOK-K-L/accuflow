import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: "postgresql://diocese_admin:secure_local_password@localhost:5432/accuflow?schema=public",
  },
});
