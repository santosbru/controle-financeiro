import { execSync } from "node:child_process";
import { config as carregarEnv } from "dotenv";

/** Aplica as migrações pendentes no banco de testes (sem apagar dados; os testes limpam as tabelas). */
export default function setup() {
  const env = carregarEnv({ path: ".env.test", override: true }).parsed ?? {};
  execSync("npx prisma migrate deploy", {
    stdio: "pipe",
    env: { ...process.env, ...env },
  });
}
