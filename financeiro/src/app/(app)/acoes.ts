"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { acao, txt } from "@/lib/acao";
import { getDb } from "@/lib/db";
import { lerValor } from "@/lib/dinheiro";
import { falhar } from "@/lib/erros";
import { apagarCookieSessao, tokenAtual } from "@/lib/sessao";
import {
  atualizarUsuario,
  criarUsuario,
  encerrarSessao,
  redefinirSenha,
  trocarSenha,
  validarSenha,
} from "@/modulos/auth/servico";
import { salvarDiaVencimentoPadrao, salvarValorHora } from "@/modulos/configuracoes/servico";
import { conectar, confirmarCodigo, NOME_SISTEMA } from "@/modulos/integracao/conexao";
import { removerSenha, salvarIntegracao } from "@/modulos/integracao/credenciais";
import { desconectar, lerSistema } from "@/modulos/integracao/sessao";

export async function sair() {
  await encerrarSessao(getDb(), await tokenAtual());
  await apagarCookieSessao();
  redirect("/login");
}

export const acaoTrocarSenha = acao("login", async ({ db, u }, fd) => {
  await trocarSenha(db, u.id, { atual: txt(fd, "atual"), nova: txt(fd, "nova"), confirmacao: txt(fd, "confirmacao") }, await tokenAtual());
  return "Senha alterada. As outras sessões foram encerradas.";
});

export const acaoCriarUsuario = acao("admin", async ({ db }, fd) => {
  if (txt(fd, "senha") !== txt(fd, "confirmacao")) falhar("A senha e a confirmação não são iguais.");
  await criarUsuario(db, { nome: txt(fd, "nome"), usuario: txt(fd, "usuario"), senha: txt(fd, "senha"), modulos: fd.getAll("modulos").map(String) });
  return "Usuário criado.";
});

export const acaoAtualizarUsuario = acao("admin", async ({ db, u }, fd) => {
  await atualizarUsuario(
    db,
    Number(txt(fd, "id")),
    { nome: txt(fd, "nome"), modulos: fd.getAll("modulos").map(String), ativo: fd.get("ativo") === "on" },
    u.id,
  );
  return "Usuário atualizado.";
});

export const acaoRedefinirSenha = acao("admin", async ({ db }, fd) => {
  validarSenha(txt(fd, "senha"));
  await redefinirSenha(db, Number(txt(fd, "id")), txt(fd, "senha"));
  return "Senha redefinida. As sessões do usuário foram encerradas.";
});

export const acaoSalvarConfiguracoes = acao("admin", async ({ db, u }, fd) => {
  lerValor(txt(fd, "valorHora"), "Valor da hora");
  await salvarValorHora(db, txt(fd, "valorHora"), u.id);
  await salvarDiaVencimentoPadrao(db, txt(fd, "diaVencimentoPadrao"), u.id);
  return "Configurações salvas.";
});

/** Senha como foi digitada (sem aparar espaços). */
const senhaBruta = (fd: FormData, nome: string) => {
  const v = fd.get(nome);
  return typeof v === "string" ? v : "";
};

export const acaoSalvarIntegracao = acao("admin", async ({ db, u }, fd) => {
  await salvarIntegracao(
    db,
    {
      email: txt(fd, "email"),
      senhaLiveops: senhaBruta(fd, "senhaLiveops"),
      senhaOrbit: senhaBruta(fd, "senhaOrbit"),
      liveopsUsuarioId: txt(fd, "liveopsUsuarioId"),
      liveopsRecursoId: txt(fd, "liveopsRecursoId"),
    },
    u.id,
  );
  return "Integração salva.";
});

export const acaoRemoverSenhaIntegracao = acao("admin", async ({ db, u }, fd) => {
  await removerSenha(db, txt(fd, "sistema"), u.id);
  return "Senha removida.";
});

export const acaoConexao = acao("admin", async ({ db, u, ctx }, fd) => {
  const sistema = lerSistema(txt(fd, "sistema"));
  const nome = NOME_SISTEMA[sistema];
  try {
    switch (txt(fd, "operacao")) {
      case "conectar":
        return (await conectar(db, sistema, ctx)) === "conectado"
          ? `Conectado ao ${nome}.`
          : "Senha aceita. Informe o código enviado para o e-mail da conta.";
      case "confirmar":
        await confirmarCodigo(db, sistema, txt(fd, "codigo"), ctx);
        return `Conectado ao ${nome}.`;
      case "desconectar":
        await desconectar(db, sistema, u.id);
        return `Conexão com o ${nome} encerrada.`;
      default:
        return falhar("Operação inválida.");
    }
  } catch (e) {
    // Uma recusa também muda o estado da conexão (ex.: prazo do código esgotado).
    revalidatePath("/", "layout");
    throw e;
  }
});
