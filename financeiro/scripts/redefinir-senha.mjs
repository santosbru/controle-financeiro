// Redefine a senha de um usuário direto no banco (ex.: administrador único que esqueceu a senha).
// Uso no container:  docker compose exec app node /app/scripts/redefinir-senha.mjs <usuario> <nova-senha>
import { hash } from "@node-rs/argon2";
import pg from "pg";

const [usuario, senha] = process.argv.slice(2);
if (!usuario || !senha) {
  console.error("Uso: node scripts/redefinir-senha.mjs <usuario> <nova-senha>");
  process.exit(2);
}
if (senha.length < 8) {
  console.error("A senha deve ter no mínimo 8 caracteres.");
  process.exit(2);
}

const cliente = new pg.Client({ connectionString: process.env.DATABASE_URL });
await cliente.connect();
try {
  const senhaHash = await hash(senha);
  const r = await cliente.query(
    `UPDATE "Usuario" SET "senhaHash" = $1, "falhasLogin" = 0, "primeiraFalhaEm" = NULL, "bloqueadoAte" = NULL
      WHERE usuario = $2 RETURNING id`,
    [senhaHash, usuario],
  );
  if (r.rowCount === 0) {
    console.error(`Usuário "${usuario}" não encontrado.`);
    process.exitCode = 1;
  } else {
    await cliente.query(`DELETE FROM "Sessao" WHERE "usuarioId" = $1`, [r.rows[0].id]);
    console.log(`Senha de "${usuario}" redefinida. As sessões desse usuário foram encerradas.`);
  }
} finally {
  await cliente.end();
}
