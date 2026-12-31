"use server";

import { redirect } from "next/navigation";
import { type Estado, int, responder, senhaBruta, txt } from "@/lib/acao";
import { type DbCentral, getDbCentral } from "@/lib/db-central";
import { falhar } from "@/lib/erros";
import { exigirGestor, sairDaGestao } from "@/lib/sessao-gestor";
import { criarEmpresa, descartarEmpresa } from "@/modulos/empresas/criacao";
import { mudarSituacao, renomearEmpresa } from "@/modulos/gestao/servico";

/** Cria uma ação de formulário que exige a sessão de gestor. */
function acaoDoGestor(fn: (fd: FormData, central: DbCentral) => Promise<string>) {
  return async (_prev: Estado, fd: FormData): Promise<Estado> =>
    responder(async () => {
      await exigirGestor();
      return fn(fd, getDbCentral());
    });
}

export async function sair() {
  await sairDaGestao();
  redirect("/gestao/login");
}

export const acaoCriarEmpresa = acaoDoGestor(async (fd) => {
  const senha = senhaBruta(fd, "senha");
  if (senha !== senhaBruta(fd, "confirmacao")) falhar("A senha e a confirmação não são iguais.");
  const { codigo } = await criarEmpresa({
    codigo: txt(fd, "codigo"),
    nome: txt(fd, "nome"),
    regime: txt(fd, "regime"),
    admin: { nome: txt(fd, "adminNome"), usuario: txt(fd, "adminUsuario"), senha },
  });
  return `Empresa criada. Código para entrar: ${codigo}. Peça ao administrador para trocar a senha no primeiro acesso.`;
});

export const acaoRenomearEmpresa = acaoDoGestor(async (fd, central) => {
  await renomearEmpresa(central, int(fd, "id"), txt(fd, "nome"));
  return "Nome alterado.";
});

export const acaoDesativarEmpresa = acaoDoGestor(async (fd, central) => {
  await mudarSituacao(central, int(fd, "id"), "INATIVA");
  return "Empresa desativada.";
});

export const acaoReativarEmpresa = acaoDoGestor(async (fd, central) => {
  await mudarSituacao(central, int(fd, "id"), "ATIVA");
  return "Empresa reativada.";
});

export const acaoDescartarEmpresa = acaoDoGestor(async (fd) => {
  await descartarEmpresa(txt(fd, "codigo"));
  return "Empresa descartada.";
});
