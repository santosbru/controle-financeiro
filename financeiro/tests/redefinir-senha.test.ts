import { beforeEach, describe, expect, it } from "vitest";
import { entrarNaEmpresa } from "@/modulos/auth/empresa";
import { criarUsuario } from "@/modulos/auth/servico";
import { OUTRO_SCHEMA, rodar, SCHEMA_TESTE } from "./banco";
import { retrato, usarBanco, usarCentral, usarOutraEmpresa } from "./helpers";

const central = usarCentral();
const a = usarBanco();
const b = usarOutraEmpresa();
const NOVA = "senha-redefinida";

const redefinir = (argumentos: string[], senhas = [NOVA, NOVA]) =>
  rodar("scripts/redefinir-senha.mjs", argumentos, { entrada: senhas.map((s) => `${s}\n`).join("") }).fim;
const entrar = (codigo: string, usuario: string, senha: string) => entrarNaEmpresa(central, { codigo, usuario, senha }, new Date());

beforeEach(async () => {
  for (const [codigo, db, schema] of [["empresa-a", a, SCHEMA_TESTE], ["empresa-b", b, OUTRO_SCHEMA]] as const) {
    await central.empresa.create({ data: { codigo, nome: codigo, schema, situacao: "ATIVA" } });
    for (const usuario of ["maria", "joao"]) await criarUsuario(db, { nome: usuario, usuario, senha: `senha-${usuario}`, modulos: [] });
  }
});

describe("redefinir senha pelo servidor", () => {
  it("muda só o usuário da empresa indicada, encerra as sessões dele e não mostra a senha", async () => {
    await entrar("empresa-a", "maria", "senha-maria");
    await entrar("empresa-a", "joao", "senha-joao");
    await entrar("empresa-b", "maria", "senha-maria");
    await a.usuario.updateMany({ where: { usuario: "maria" }, data: { bloqueadoAte: new Date("2999-01-01") } });
    const joao = await a.usuario.findUniqueOrThrow({ where: { usuario: "joao" } });
    const deB = await retrato(b);

    const { codigo, saida } = await redefinir(["Empresa-A", "maria"]);
    expect(saida).toMatch(/Senha de "maria" redefinida/);
    expect(saida).not.toContain(NOVA);
    expect(codigo).toBe(0);

    expect(await retrato(b)).toEqual(deB);
    expect(await a.usuario.findUniqueOrThrow({ where: { usuario: "joao" } })).toEqual(joao);
    expect(await a.sessao.findMany()).toMatchObject([{ usuarioId: joao.id }]);
    await expect(entrar("empresa-a", "maria", "senha-maria")).rejects.toThrow(/inválidos/);
    expect(await entrar("empresa-a", "maria", NOVA)).toMatch(/^\d+\./);
  });

  it("exige a empresa e recusa dados errados sem alterar nada", async () => {
    await central.empresa.create({ data: { codigo: "incompleta", nome: "x", schema: "id_incompleta_000009" } });
    const antes = [await retrato(a), await retrato(b)];
    for (const [argumentos, senhas, esperado] of [
      [["maria"], [], { codigo: 2, saida: /Uso:/ }],
      [["empresa-a", "maria", NOVA], [], { codigo: 2, saida: /Uso:/ }],
      [["empresa-c", "maria"], [], { codigo: 1, saida: /Empresa "empresa-c" não encontrada/ }],
      [["incompleta", "maria"], [], { codigo: 1, saida: /Empresa "incompleta" não encontrada/ }],
      [["empresa-a", "ana"], [], { codigo: 1, saida: /Usuário "ana" não encontrado/ }],
      [["empresa-a", "maria"], ["curta", "curta"], { codigo: 1, saida: /mínimo 8/ }],
      [["empresa-a", "maria"], [NOVA, "diferente"], { codigo: 1, saida: /não são iguais/ }],
      [["empresa-a", "maria"], [NOVA], { codigo: 1, saida: /terminou antes/ }],
    ] as [string[], string[], { codigo: number; saida: RegExp }][]) {
      const { codigo, saida } = await redefinir(argumentos, senhas);
      expect(saida).toMatch(esperado.saida);
      expect(codigo).toBe(esperado.codigo);
    }
    expect([await retrato(a), await retrato(b)]).toEqual(antes);
  });
});
