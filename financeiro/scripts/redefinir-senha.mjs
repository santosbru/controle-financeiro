// Redefine a senha de um usuário direto no banco (ex.: administrador único que esqueceu a senha).
// No container:  docker compose exec app node /app/scripts/redefinir-senha.mjs <codigo-da-empresa> <usuario>
import { falhar } from "../src/lib/erros.ts";
import { gerarHash } from "../src/modulos/auth/credenciais.ts";
import { comConexao } from "../src/modulos/empresas/conexao.ts";
import { normalizarCodigo, schemaValido } from "../src/modulos/empresas/regras.ts";
import { comTerminal, executar } from "./terminal.mjs";

const [codigo, usuario, ...resto] = process.argv.slice(2);

async function redefinir() {
  await comConexao(async (c) => {
    const empresa = await c.query(`SELECT schema FROM public."Empresa" WHERE codigo = $1 AND situacao <> 'CRIANDO'`, [normalizarCodigo(codigo)]);
    const schema = empresa.rows[0]?.schema;
    if (!schema) falhar(`Empresa "${codigo}" não encontrada.`);
    if (!schemaValido(schema)) throw new Error("Nome de schema de empresa inválido");
    const encontrado = await c.query(`SELECT id FROM "${schema}"."Usuario" WHERE usuario = $1`, [usuario]);
    const id = encontrado.rows[0]?.id;
    if (!id) falhar(`Usuário "${usuario}" não encontrado na empresa "${codigo}".`);

    const senhaHash = await gerarHash(await comTerminal(({ novaSenha }) => novaSenha()));
    await c.query(
      `UPDATE "${schema}"."Usuario" SET "senhaHash" = $1, "falhasLogin" = 0, "primeiraFalhaEm" = NULL, "bloqueadoAte" = NULL, "updatedAt" = now() WHERE id = $2`,
      [senhaHash, id],
    );
    await c.query(`DELETE FROM "${schema}"."Sessao" WHERE "usuarioId" = $1`, [id]);
  });
  console.log(`Senha de "${usuario}" redefinida. As sessões desse usuário foram encerradas.`);
}

if (codigo && usuario && !resto.length) {
  await executar(redefinir);
} else {
  console.error("Uso: node scripts/redefinir-senha.mjs <codigo-da-empresa> <usuario>\nA senha nova é pedida em seguida, sem aparecer na tela.");
  process.exitCode = 2;
}
