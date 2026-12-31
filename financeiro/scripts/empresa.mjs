// Empresas e migrações, para quem administra o servidor.
// No container:          docker compose exec app node /app/scripts/empresa.mjs <comando>
// Em desenvolvimento:    npm run empresa -- <comando>
//
// Os arquivos de `src` usados pelos comandos rodam direto no Node, sem build: neles, os imports
// precisam ser relativos e com extensão, sem `@/`.
import { converterBanco } from "../src/modulos/empresas/conversao.ts";
import { criarEmpresa, criarGestor, descartarEmpresa } from "../src/modulos/empresas/criacao.ts";
import { migrarTudo } from "../src/modulos/empresas/inicializacao.ts";
import { validarRegime } from "../src/modulos/empresas/regras.ts";
import { comTerminal, executar } from "./terminal.mjs";

const USO = `Uso:
  empresa.mjs criar <codigo> "<nome>"       cria uma empresa e pergunta o regime, o administrador e a senha dele
  empresa.mjs descartar <codigo>            apaga uma empresa que ficou incompleta
  empresa.mjs gestor <usuario>              cria um gestor, que cadastra empresas em /gestao, e pergunta a senha
  empresa.mjs converter <codigo> "<nome>"   transforma os dados de uma versão anterior na primeira empresa
  empresa.mjs migrar                        aplica as migrações em todas as empresas; roda ao iniciar a aplicação`;

const comandos = {
  async criar(codigo, nome) {
    const respostas = await comTerminal(async ({ perguntar, novaSenha }) => ({
      regime: validarRegime(await perguntar("Regime de trabalho (PJ ou CLT): ")),
      admin: {
        nome: await perguntar("Nome do administrador: "),
        usuario: await perguntar("Usuário do administrador: "),
        senha: await novaSenha(),
      },
    }));
    console.log("Criando a empresa. Isso leva alguns segundos...");
    const empresa = await criarEmpresa({ codigo, nome, ...respostas });
    console.log(`Empresa criada no schema ${empresa.schema}. Código para entrar: ${empresa.codigo}`);
  },

  async descartar(codigo) {
    await descartarEmpresa(codigo);
    console.log("Empresa incompleta descartada. O código pode ser usado de novo.");
  },

  async gestor(usuario) {
    await criarGestor({ usuario, senha: await comTerminal(({ novaSenha }) => novaSenha()) });
    console.log(`Gestor "${usuario}" criado. Endereço para entrar: /gestao`);
  },

  async converter(codigo, nome) {
    const empresa = await converterBanco({ codigo, nome });
    if (!empresa) return console.log("A conversão já foi feita. Nada foi alterado.");
    console.log(`Dados convertidos para o schema ${empresa.schema}. Código para entrar: ${empresa.codigo}`);
    console.log("Os usuários e as senhas continuam os mesmos. Inicie a aplicação e confira os saldos.");
  },

  migrar: () => migrarTudo((texto) => console.log(`[migrar] ${texto}`)),
};

const [comando, ...argumentos] = process.argv.slice(2);
if (Object.hasOwn(comandos, comando ?? "") && argumentos.length === comandos[comando].length) {
  await executar(() => comandos[comando](...argumentos));
} else {
  console.error(USO);
  process.exitCode = 2;
}
