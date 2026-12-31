import { readdirSync, readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { clienteDaEmpresa } from "@/lib/db";
import { getDbCentral } from "@/lib/db-central";
import { comConexao } from "@/modulos/empresas/conexao";
import { criarEmpresa } from "@/modulos/empresas/criacao";
import { apagarSchemas, copiarMigracoes, devolverPublico, migrarCentral, migrarComoAntes, rodar, trocarPublico } from "./banco";

const PREFIXO = "id_inicio_";
const central = getDbCentral();
let copia: ReturnType<typeof copiarMigracoes>;

beforeEach(async () => {
  copia = copiarMigracoes();
  await apagarSchemas(PREFIXO);
  await trocarPublico();
});
afterEach(async () => {
  copia.apagar();
  await central.$disconnect();
  await apagarSchemas(PREFIXO);
  await devolverPublico();
});

/** O comando que o container roda antes do servidor. Com código diferente de zero, o servidor não inicia. */
const iniciar = () => rodar("scripts/empresa.mjs", ["migrar"], { env: { PASTA_MIGRACOES: copia.pasta } }).fim;

const consultar = (sql: string) => comConexao(async (c) => (await c.query(sql)).rows);

describe("arquivos de migração", () => {
  it("cada migração nova é um comando só, para uma falha não deixar o schema pela metade", () => {
    // O Prisma executa os comandos de um arquivo um a um, sem transação. As migrações listadas são anteriores à regra.
    for (const [pasta, ultimaSemRegra] of [
      ["prisma/migrations", "20261229140000_sessao_integracao"],
      ["prisma/central/migrations", "20261231120000_central_inicial"],
    ]) {
      const novas = readdirSync(pasta).filter((nome) => /^\d/.test(nome) && nome > ultimaSemRegra);
      for (const nome of novas) {
        const sql = readFileSync(`${pasta}/${nome}/migration.sql`, "utf8").replace(/^\s*--.*$/gm, "").trim();
        expect(sql, `${nome}: use um único bloco DO $$ BEGIN ... END $$;`).toMatch(/^(DO \$\$ BEGIN\s[^]*\sEND \$\$;|[^;]*;?)$/);
      }
    }
  });
});

describe("migrações ao iniciar", () => {
  it("atualiza todas as empresas; uma falha impede o início e a próxima tentativa continua de onde parou", async () => {
    expect(await iniciar()).toMatchObject({ codigo: 0, saida: expect.stringContaining("[migrar] cadastro central: criado") });

    const criar = (codigo: string, nome: string) => criarEmpresa({ codigo, nome, regime: "PJ", admin: { nome, usuario: "admin", senha: "senha-de-teste" } });
    const desativada = await criar("inicio-desativada", "Primeira");
    const comErro = await criar("inicio-com-erro", "Quebra");
    await central.empresa.update({ where: { codigo: "inicio-desativada" }, data: { situacao: "INATIVA" } });
    await central.empresa.create({ data: { codigo: "inicio-parada", nome: "Parada", schema: "id_inicio_parada_000001" } });

    // A migração nova só falha na empresa que tem o administrador "Quebra".
    copia.acrescentar(`DO $$ BEGIN
      CREATE TABLE "Nova" (id INT);
      ALTER TABLE "Usuario" ADD CONSTRAINT "do_teste" CHECK (nome <> 'Quebra');
    END $$;`);
    const historico = (schema: string) => consultar(`SELECT * FROM "${schema}"._prisma_migrations ORDER BY started_at`);
    const falha = await iniciar();
    expect(falha.codigo).toBe(1);
    expect(falha.saida).toMatch(/cadastro central: em dia[^]*inicio-desativada: atualizado/);
    expect(falha.saida).toMatch(/A migração falhou na empresa "inicio-com-erro"/);
    expect(falha.saida).toMatch(/do_teste/);
    const jaMigrada = await historico(desativada.schema);
    expect(jaMigrada.at(-1)).toMatchObject({ migration_name: "99990101000000_do_teste", applied_steps_count: 1 });
    expect(await consultar(`SELECT to_regclass('${comErro.schema}."Nova"') AS nova`)).toEqual([{ nova: null }]);

    // Sem corrigir, a causa continua no log. Depois da correção, só a empresa que faltava muda.
    expect(await iniciar()).toMatchObject({ codigo: 1, saida: expect.stringContaining("do_teste") });
    const db = clienteDaEmpresa(comErro.schema);
    await db.usuario.updateMany({ data: { nome: "Corrigida" } });
    await db.$disconnect();
    const sucesso = await iniciar();
    expect(sucesso.saida).toMatch(/inicio-desativada: em dia[^]*inicio-com-erro: atualizado[^]*inicio-parada: incompleta/);
    expect(sucesso.codigo).toBe(0);
    expect(await historico(desativada.schema)).toEqual(jaMigrada);
    expect((await historico(comErro.schema)).at(-1)).toMatchObject({ applied_steps_count: 1, rolled_back_at: null, finished_at: expect.any(Date) });
  }, 60_000);

  it("não inicia nem altera um banco de versão anterior, e informa o comando", async () => {
    await migrarComoAntes();
    const tabelas = () => consultar("SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY 1");
    const antes = await tabelas();
    const { codigo, saida } = await iniciar();
    expect(codigo).toBe(1);
    expect(saida).toMatch(/precisa ser convertido\. Nada foi alterado\.[^]*empresa\.mjs converter <codigo>/);
    expect(await tabelas()).toEqual(antes);
  });

  it("falha no cadastro central impede o início", async () => {
    await migrarCentral();
    copia.acrescentar("SELECT * FROM tabela_que_nao_existe;", "prisma/central/migrations");
    expect(await iniciar()).toMatchObject({ codigo: 1, saida: expect.stringContaining("tabela_que_nao_existe") });
  });
});
