import { describe, expect, it } from "vitest";
import { verificarOrigem } from "@/modulos/auth/origem";
import { podeAcessar } from "@/modulos/auth/regras";
import {
  atualizarUsuario,
  autenticar,
  criarPrimeiroAdmin,
  criarSessao,
  criarUsuario,
  existeUsuario,
  redefinirSenha,
  trocarSenha,
  validarSessao,
} from "@/modulos/auth/servico";
import { usarBanco } from "./helpers";

const db = usarBanco();
const T0 = new Date("2027-03-10T12:00:00Z");
const min = (n: number) => new Date(T0.getTime() + n * 60_000);

async function admin() {
  return criarPrimeiroAdmin(db, { nome: "Admin", usuario: "admin", senha: "senha-forte-1" });
}

describe("configuração inicial", () => {
  it("cria o primeiro administrador e depois fica indisponível", async () => {
    expect(await existeUsuario(db)).toBe(false);
    const a = await admin();
    expect(a.admin).toBe(true);
    expect(await existeUsuario(db)).toBe(true);
    await expect(
      criarPrimeiroAdmin(db, { nome: "Outro", usuario: "outro", senha: "senha-forte-2" }),
    ).rejects.toThrow(/já foi feita/);
  });
});

describe("senhas e login", () => {
  it("guarda só o hash Argon2id e recusa senha curta", async () => {
    const a = await admin();
    expect(a.senhaHash).toMatch(/^\$argon2id\$/);
    expect(a.senhaHash).not.toContain("senha-forte-1");
    await expect(
      criarUsuario(db, { nome: "B", usuario: "bia", senha: "curta", modulos: [] }),
    ).rejects.toThrow(/mínimo 8 caracteres/);
  });

  it("aceita login válido e recusa usuário desativado", async () => {
    const a = await admin();
    expect((await autenticar(db, "admin", "senha-forte-1", T0)).id).toBe(a.id);
    const b = await criarUsuario(db, { nome: "Bia", usuario: "bia", senha: "senha-da-bia", modulos: [] });
    await atualizarUsuario(db, b.id, { nome: "Bia", modulos: [], ativo: false }, a.id);
    await expect(autenticar(db, "bia", "senha-da-bia", T0)).rejects.toThrow(/desativado/);
  });

  it("bloqueia por 15 minutos após 5 erros em 15 minutos, mesmo com a senha certa", async () => {
    await admin();
    for (let i = 0; i < 4; i++) {
      await expect(autenticar(db, "admin", "errada", min(i))).rejects.toThrow(/inválidos/);
    }
    await expect(autenticar(db, "admin", "errada", min(4))).rejects.toThrow(/Muitas tentativas/);
    await expect(autenticar(db, "admin", "senha-forte-1", min(10))).rejects.toThrow(/Muitas tentativas/);
    expect((await autenticar(db, "admin", "senha-forte-1", min(20))).usuario).toBe("admin");
  });

  it("erros espaçados além de 15 minutos não bloqueiam", async () => {
    await admin();
    for (let i = 0; i < 5; i++) {
      await expect(autenticar(db, "admin", "errada", min(i * 16))).rejects.toThrow(/inválidos/);
    }
  });
});

describe("sessões", () => {
  it("expira após 8 horas sem uso", async () => {
    const a = await admin();
    const token = await criarSessao(db, a.id, T0);
    expect(await validarSessao(db, token, min(60))).not.toBeNull();
    expect(await validarSessao(db, token, min(60 + 8 * 60 + 1))).toBeNull();
  });

  it("expira após 7 dias mesmo com uso contínuo", async () => {
    const a = await admin();
    const token = await criarSessao(db, a.id, T0);
    for (let h = 7; h < 7 * 24; h += 7) {
      expect(await validarSessao(db, token, min(h * 60))).not.toBeNull();
    }
    expect(await validarSessao(db, token, min(7 * 24 * 60 + 1))).toBeNull();
  });

  it("trocar a senha encerra as outras sessões do usuário", async () => {
    const a = await admin();
    const atual = await criarSessao(db, a.id, T0);
    const outra = await criarSessao(db, a.id, T0);
    await trocarSenha(db, a.id, { atual: "senha-forte-1", nova: "nova-senha-1", confirmacao: "nova-senha-1" }, atual);
    expect(await validarSessao(db, atual, min(1))).not.toBeNull();
    expect(await validarSessao(db, outra, min(1))).toBeNull();
  });

  it("recusa troca com senha atual errada ou confirmação diferente", async () => {
    const a = await admin();
    await expect(
      trocarSenha(db, a.id, { atual: "errada", nova: "nova-senha-1", confirmacao: "nova-senha-1" }),
    ).rejects.toThrow(/atual está incorreta/);
    await expect(
      trocarSenha(db, a.id, { atual: "senha-forte-1", nova: "nova-senha-1", confirmacao: "outra-senha" }),
    ).rejects.toThrow(/não são iguais/);
  });

  it("desativar conta ou redefinir senha encerra todas as sessões", async () => {
    const a = await admin();
    const b = await criarUsuario(db, { nome: "Bia", usuario: "bia", senha: "senha-da-bia", modulos: [] });
    const sb = await criarSessao(db, b.id, T0);
    await redefinirSenha(db, b.id, "outra-senha-bia");
    expect(await validarSessao(db, sb, min(1))).toBeNull();
    const sb2 = await criarSessao(db, b.id, T0);
    await atualizarUsuario(db, b.id, { nome: "Bia", modulos: [], ativo: false }, a.id);
    expect(await validarSessao(db, sb2, min(1))).toBeNull();
  });
});

describe("gestão de usuários e permissões", () => {
  it("limita a quatro usuários", async () => {
    await admin();
    for (const u of ["bia", "caio", "duda"]) {
      await criarUsuario(db, { nome: u, usuario: u, senha: "senha-padrao", modulos: [] });
    }
    await expect(
      criarUsuario(db, { nome: "Edu", usuario: "edu", senha: "senha-padrao", modulos: [] }),
    ).rejects.toThrow(/limite é de 4/);
  });

  it("usuário vê só os módulos permitidos; administrador vê todos", async () => {
    const a = await admin();
    const b = await criarUsuario(db, {
      nome: "Bia",
      usuario: "bia",
      senha: "senha-da-bia",
      modulos: ["apontamentos", "financas-pessoais", "inexistente"],
    });
    const sb = await validarSessao(db, await criarSessao(db, b.id, T0), T0);
    const sa = await validarSessao(db, await criarSessao(db, a.id, T0), T0);
    expect(sb?.modulos.sort()).toEqual(["apontamentos", "financas-pessoais"]);
    expect(podeAcessar(sb!, "financas-pj")).toBe(false);
    expect(podeAcessar(sb!, "apontamentos")).toBe(true);
    expect(podeAcessar(sa!, "financas-pj")).toBe(true);
  });
});

describe("origem das requisições", () => {
  const h = (o: Record<string, string>) => ({ get: (n: string) => o[n] ?? null });

  it("recusa origem diferente e aceita a mesma origem", () => {
    expect(() => verificarOrigem(h({ origin: "http://192.168.0.10:3000", host: "192.168.0.10:3000" }))).not.toThrow();
    expect(() => verificarOrigem(h({ origin: "http://site-malicioso.com", host: "192.168.0.10:3000" }))).toThrow(
      /origem diferente/,
    );
  });
});

describe("permissões por módulo (páginas e ações)", () => {
  it("sem sessão vai para o login; sem o módulo é recusado; admin acessa tudo", async () => {
    const { checarAcesso } = await import("@/modulos/auth/acesso");
    const maria = { id: 2, nome: "Maria", usuario: "maria", admin: false, modulos: ["apontamentos"] };
    const admin = { id: 1, nome: "Admin", usuario: "admin", admin: true, modulos: [] };
    expect(checarAcesso(null, "apontamentos")).toBe("login");
    expect(checarAcesso(maria, "apontamentos")).toBe("ok");
    expect(checarAcesso(maria, "financas-pj")).toBe("negado");
    expect(checarAcesso(maria, "financas-pessoais")).toBe("negado");
    expect(checarAcesso(maria, "admin")).toBe("negado");
    expect(checarAcesso(maria, "login")).toBe("ok");
    for (const r of ["apontamentos", "financas-pj", "financas-pessoais", "admin"] as const) {
      expect(checarAcesso(admin, r)).toBe("ok");
    }
  });
});
