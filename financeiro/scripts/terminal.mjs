// Perguntas no terminal para os comandos do servidor. A senha não aparece na tela nem no histórico.
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { ErroNegocio, falhar } from "../src/lib/erros.ts";

/** Abre o terminal para perguntas e o fecha no fim. As respostas também podem vir de um arquivo, uma por linha. */
export async function comTerminal(fn) {
  let oculto = false;
  const saida = new Writable({
    write(parte, _codificacao, pronto) {
      if (!oculto) process.stdout.write(parte);
      pronto();
    },
  });
  const rl = createInterface({ input: process.stdin, output: saida, terminal: process.stdin.isTTY === true, historySize: 0 });
  rl.on("SIGINT", () => {
    console.log("\nCancelado.");
    process.exit(130);
  });
  const linhas = rl[Symbol.asyncIterator]();

  async function perguntar(rotulo, esconder = false) {
    rl.setPrompt(rotulo);
    rl.prompt();
    oculto = esconder;
    const { value, done } = await linhas.next();
    oculto = false;
    if (esconder) console.log();
    return done ? falhar("A entrada terminou antes da resposta.") : value;
  }

  /** Pede a senha duas vezes e só aceita respostas iguais. */
  async function novaSenha() {
    const senha = await perguntar("Senha: ", true);
    if (senha !== (await perguntar("Repita a senha: ", true))) falhar("As senhas não são iguais.");
    return senha;
  }

  try {
    return await fn({ perguntar, novaSenha });
  } finally {
    rl.close();
  }
}

/** Roda o comando. Um erro de regra mostra só a mensagem; os outros mostram a causa. */
export async function executar(comando) {
  try {
    await comando();
  } catch (e) {
    console.error(e instanceof ErroNegocio ? `ERRO: ${e.message}` : e);
    process.exitCode = 1;
  }
}
