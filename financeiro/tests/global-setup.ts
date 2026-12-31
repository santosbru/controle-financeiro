import { config as carregarEnv } from "dotenv";
import { migrarCentral, migrarEmpresa, SCHEMA_TESTE } from "./banco";

/**
 * Aplica as migrações pendentes no banco de testes: cadastro central em `public` e uma empresa
 * no schema dela (sem apagar dados; os testes limpam as tabelas).
 */
export default async function setup() {
  carregarEnv({ path: ".env.test", override: true });
  await Promise.all([migrarCentral(), migrarEmpresa(SCHEMA_TESTE)]);
}
