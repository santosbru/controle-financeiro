// Configuração do cadastro central. Os caminhos são relativos a esta pasta.
// Uso, na pasta `financeiro/`: npx prisma <comando> --config prisma/central/prisma.config.ts
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "schema.prisma",
  migrations: {
    path: "migrations",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
  },
});
