import type { Db, DbOuTx } from "@/lib/db";
import {
  type AnoMes,
  chaveMes,
  compararDia,
  compararMes,
  dataDb,
  diaDeDb,
  diaNoMes,
  hoje,
  hojeDb,
  mesDe,
  nomeMes,
  somarMeses,
} from "@/lib/datas";
import { type Decimal, dec, soma } from "@/lib/dinheiro";
import { falhar } from "@/lib/erros";
import type { GrupoPessoal } from "@/generated/prisma/enums";
import { obterConfiguracao } from "@/modulos/configuracoes/servico";
import { listarVigencias, type Vigencia, vigenciaDoMes } from "@/modulos/regime/vigencias";
import { listarContasPessoais, totalNasContas } from "./contas";

export type Ctx = { usuarioId: number; agora: Date };

export const SISTEMA_SALARIO = "SALARIO";
const MESES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

// --- Janela de edição ---------------------------------------------------------

/** Primeiro mês editável: o mês anterior ao corrente (atravessa a virada de ano). */
export function inicioJanela(agora: Date): AnoMes {
  return somarMeses(mesDe(hoje(agora)), -1);
}

export function mesEditavel(m: AnoMes, agora: Date): boolean {
  return compararMes(m, inicioJanela(agora)) >= 0;
}

function exigirEditavel(m: AnoMes, agora: Date) {
  if (!mesEditavel(m, agora)) {
    falhar(`${nomeMes(m)} está bloqueado: só o mês corrente, o anterior e os futuros podem ser alterados.`);
  }
}

/** A linha aceita valor no mês? (linhas encerradas param no mês de encerramento). Para exibir, use `linhaNoMes`. */
export function linhaVisivel(l: { encerradaAno: number | null; encerradaMes: number | null }, m: AnoMes): boolean {
  if (l.encerradaAno == null || l.encerradaMes == null) return true;
  return compararMes(m, { ano: l.encerradaAno, mes: l.encerradaMes }) < 0;
}

// --- Compromissos (recorrência sem fim e parcelamento) ---------------------------

type LinhaComPeriodo = {
  inicioAno: number | null;
  inicioMes: number | null;
  fimAno: number | null;
  fimMes: number | null;
};

/** Início do compromisso, ou null para linha manual/legada. */
export function inicioDoCompromisso(l: LinhaComPeriodo): AnoMes | null {
  if (l.inicioAno == null || l.inicioMes == null) return null;
  return { ano: l.inicioAno, mes: l.inicioMes };
}

/** Fim do compromisso, ou null para recorrência sem fim. */
export function fimDoCompromisso(l: LinhaComPeriodo): AnoMes | null {
  if (l.fimAno == null || l.fimMes == null) return null;
  return { ano: l.fimAno, mes: l.fimMes };
}

type LinhaExibida = LinhaComPeriodo & {
  sistema: string | null;
  valorPadrao: unknown;
  encerradaAno: number | null;
  encerradaMes: number | null;
};

/** Linha avulsa: sem recorrência nem parcelamento. */
export function ehAvulsa(l: Pick<LinhaExibida, "sistema" | "valorPadrao" | "inicioAno">): boolean {
  return !l.sistema && l.valorPadrao == null && l.inicioAno == null;
}

/** A linha aparece no mês? Avulsa: só com valor. Recorrente: do início em diante. Parcelada: do início ao fim. */
export function linhaNoMes(l: LinhaExibida, m: AnoMes, temValor: boolean): boolean {
  if (l.sistema) return true;
  if (!linhaVisivel(l, m)) return false;
  if (temValor) return true;
  if (ehAvulsa(l)) return false;
  const inicio = inicioDoCompromisso(l);
  const fim = fimDoCompromisso(l);
  return (!inicio || compararMes(m, inicio) >= 0) && (!fim || compararMes(m, fim) <= 0);
}

function validarPeriodo(inicio: AnoMes | null, fim: AnoMes | null) {
  if (fim && !inicio) falhar("Informe o mês de início do compromisso.");
  for (const [campo, m] of [["Início", inicio], ["Fim", fim]] as const) {
    if (m && (!Number.isInteger(m.mes) || m.mes < 1 || m.mes > 12 || !Number.isInteger(m.ano) || m.ano < 2000 || m.ano > 2100)) {
      falhar(`${campo}: informe um mês válido.`);
    }
  }
  if (inicio && fim && compararMes(fim, inicio) < 0) {
    falhar("O fim do compromisso não pode ser anterior ao início.");
  }
}

// --- Linhas ---------------------------------------------------------------------

/** Garante a linha Salário (de sistema) no grupo de receitas. */
export async function garantirLinhaSalario(db: DbOuTx) {
  return db.linhaPessoal.upsert({
    where: { sistema: SISTEMA_SALARIO },
    create: { sistema: SISTEMA_SALARIO, grupo: "RECEITA", tipoOrigem: "PJ", descricao: "Salário", ordem: -1 },
    update: {},
  });
}

async function linhaEditavel(db: DbOuTx, id: number) {
  const l = await db.linhaPessoal.findUniqueOrThrow({ where: { id } });
  if (l.sistema) falhar("A linha Salário é mantida pelo sistema: o valor vem de Finanças PJ ou, no CLT, do salário em Configurações.");
  return l;
}

export type DadosLinha = {
  grupo: GrupoPessoal;
  tipoOrigem: string;
  descricao: string;
  diaVencimento: number | null;
  /** Início do compromisso; null/omitido = linha manual ou legada. */
  inicio?: AnoMes | null;
  /** Fim do compromisso; null = recorrência sem fim. */
  fim?: AnoMes | null;
  /** Valor do compromisso; quando informado, gera os meses do período. */
  valorPadrao?: Decimal | null;
};

function validarLinha(d: DadosLinha) {
  if (d.grupo !== "DESPESA" && d.grupo !== "RECEITA") falhar("Grupo inválido.");
  if (!d.descricao?.trim()) falhar("Informe a descrição.");
  if (d.diaVencimento != null && (!Number.isInteger(d.diaVencimento) || d.diaVencimento < 0 || d.diaVencimento > 31)) {
    falhar("Dia de vencimento: informe um número de 1 a 31 (vazio ou zero usa o padrão).");
  }
  if (d.valorPadrao && d.valorPadrao.lt(0)) falhar("O valor não pode ser negativo.");
}

export async function criarLinha(db: DbOuTx, d: DadosLinha, ctx: Ctx) {
  validarLinha(d);
  validarPeriodo(d.inicio ?? null, d.fim ?? null);
  const max = await db.linhaPessoal.aggregate({ where: { grupo: d.grupo }, _max: { ordem: true } });
  const l = await db.linhaPessoal.create({
    data: {
      grupo: d.grupo,
      tipoOrigem: d.tipoOrigem?.trim() ?? "",
      descricao: d.descricao.trim(),
      diaVencimento: d.diaVencimento || null,
      inicioAno: d.inicio?.ano ?? null,
      inicioMes: d.inicio?.mes ?? null,
      fimAno: d.fim?.ano ?? null,
      fimMes: d.fim?.mes ?? null,
      ordem: (max._max.ordem ?? 0) + 1,
      createdBy: ctx.usuarioId,
      updatedBy: ctx.usuarioId,
    },
  });
  if (d.valorPadrao != null) {
    return definirCompromisso(db, l.id, { valor: d.valorPadrao, inicio: d.inicio ?? null, fim: d.fim ?? null }, ctx);
  }
  return l;
}

export type DadosAvulsa = Pick<DadosLinha, "grupo" | "tipoOrigem" | "descricao" | "diaVencimento"> & { valor: Decimal };

/**
 * Lança uma linha avulsa no mês. Reaproveita uma avulsa idêntica ainda sem valor no mês,
 * para a mesma despesa em meses diferentes ocupar uma única linha na Anual.
 */
export async function adicionarAvulsa(db: Db, d: DadosAvulsa, m: AnoMes, ctx: Ctx) {
  validarLinha(d);
  if (d.valor.lte(0)) falhar("Valor: deve ser maior que zero.");
  exigirEditavel(m, ctx.agora);
  const igual = (a: string, b: string) => a.trim().toLocaleLowerCase("pt-BR") === b.trim().toLocaleLowerCase("pt-BR");
  return db.$transaction(async (tx) => {
    const candidatas = await tx.linhaPessoal.findMany({
      where: {
        grupo: d.grupo,
        sistema: null,
        valorPadrao: null,
        inicioAno: null,
        encerradaAno: null,
        diaVencimento: d.diaVencimento || null,
        valores: { none: { ano: m.ano, mes: m.mes } },
      },
      orderBy: [{ ordem: "asc" }, { id: "asc" }],
    });
    const linha =
      candidatas.find((l) => igual(l.descricao, d.descricao) && igual(l.tipoOrigem, d.tipoOrigem ?? "")) ??
      (await criarLinha(tx, { grupo: d.grupo, tipoOrigem: d.tipoOrigem, descricao: d.descricao, diaVencimento: d.diaVencimento }, ctx));
    await definirValor(tx, linha.id, m, d.valor, ctx);
    return linha;
  });
}

export async function editarLinha(db: DbOuTx, id: number, d: Omit<DadosLinha, "grupo" | "valorPadrao">, ctx: Ctx) {
  const l = await linhaEditavel(db, id);
  validarLinha({ ...d, grupo: l.grupo });
  const inicio = d.inicio === undefined ? inicioDoCompromisso(l) : d.inicio;
  const fim = d.fim === undefined ? fimDoCompromisso(l) : d.fim;
  validarPeriodo(inicio, fim);
  return db.linhaPessoal.update({
    where: { id },
    data: {
      tipoOrigem: d.tipoOrigem?.trim() ?? "",
      descricao: d.descricao.trim(),
      diaVencimento: d.diaVencimento || null,
      ...(d.inicio === undefined ? {} : { inicioAno: d.inicio?.ano ?? null, inicioMes: d.inicio?.mes ?? null }),
      ...(d.fim === undefined ? {} : { fimAno: d.fim?.ano ?? null, fimMes: d.fim?.mes ?? null }),
      updatedBy: ctx.usuarioId,
    },
  });
}

/** Move a linha para antes ou depois da vizinha que aparece no mês `m` (linhas ocultas são ignoradas). */
export async function moverLinha(db: DbOuTx, id: number, direcao: "cima" | "baixo", m: AnoMes) {
  const l = await linhaEditavel(db, id);
  const linhas = await db.linhaPessoal.findMany({
    where: { grupo: l.grupo, sistema: null },
    include: { valores: { where: { ano: m.ano, mes: m.mes }, select: { mes: true } } },
    orderBy: [{ ordem: "asc" }, { id: "asc" }],
  });
  const i = linhas.findIndex((x) => x.id === id);
  const passo = direcao === "cima" ? -1 : 1;
  let j = i + passo;
  while (j >= 0 && j < linhas.length && !linhaNoMes(linhas[j], m, linhas[j].valores.length > 0)) j += passo;
  if (j < 0 || j >= linhas.length) return;
  const [movida] = linhas.splice(i, 1);
  linhas.splice(j, 0, movida);
  for (const [ordem, x] of linhas.entries()) {
    if (x.ordem !== ordem + 1) await db.linhaPessoal.update({ where: { id: x.id }, data: { ordem: ordem + 1 } });
  }
}

/** A linha tem valores em meses bloqueados? (nesse caso não pode ser excluída, só encerrada). */
export async function temHistoricoBloqueado(db: DbOuTx, id: number, agora: Date): Promise<boolean> {
  const ini = inicioJanela(agora);
  const n = await db.valorMensalPessoal.count({
    where: { linhaId: id, OR: [{ ano: { lt: ini.ano } }, { ano: ini.ano, mes: { lt: ini.mes } }] },
  });
  return n > 0;
}

export async function excluirLinha(db: DbOuTx, id: number, agora: Date) {
  await linhaEditavel(db, id);
  if (await temHistoricoBloqueado(db, id, agora)) {
    falhar("Esta linha tem valores em meses bloqueados: encerre-a a partir de um mês editável.");
  }
  await db.linhaPessoal.delete({ where: { id } });
}

/** Encerra a linha a partir de um mês editável: some desse mês em diante, mantendo o histórico. */
export async function encerrarLinha(db: DbOuTx, id: number, aPartirDe: AnoMes, ctx: Ctx) {
  await linhaEditavel(db, id);
  exigirEditavel(aPartirDe, ctx.agora);
  await db.valorMensalPessoal.deleteMany({
    where: {
      linhaId: id,
      OR: [{ ano: { gt: aPartirDe.ano } }, { ano: aPartirDe.ano, mes: { gte: aPartirDe.mes } }],
    },
  });
  return db.linhaPessoal.update({
    where: { id },
    data: { encerradaAno: aPartirDe.ano, encerradaMes: aPartirDe.mes, valorPadrao: null, geradoAteAno: null, updatedBy: ctx.usuarioId },
  });
}

/** Reabre a linha encerrada como avulsa: volta a aceitar valores e aparece nos meses em que tiver valor. */
export async function reabrirLinha(db: DbOuTx, id: number, ctx: Ctx) {
  await linhaEditavel(db, id);
  return db.linhaPessoal.update({
    where: { id },
    data: {
      encerradaAno: null,
      encerradaMes: null,
      inicioAno: null,
      inicioMes: null,
      fimAno: null,
      fimMes: null,
      updatedBy: ctx.usuarioId,
    },
  });
}

// --- Valores ---------------------------------------------------------------------

/** Define (ou limpa, com null) o valor de uma linha em um mês da janela de edição. */
export async function definirValor(db: DbOuTx, linhaId: number, m: AnoMes, valor: Decimal | null, ctx: Ctx) {
  const l = await linhaEditavel(db, linhaId);
  exigirEditavel(m, ctx.agora);
  if (!linhaVisivel(l, m)) falhar("A linha está encerrada neste mês.");
  const chave = { linhaId_ano_mes: { linhaId, ano: m.ano, mes: m.mes } };
  if (valor === null) {
    await db.valorMensalPessoal.deleteMany({ where: { linhaId, ano: m.ano, mes: m.mes } });
    return;
  }
  if (valor.lt(0)) falhar("O valor não pode ser negativo.");
  await db.valorMensalPessoal.upsert({
    where: chave,
    create: { linhaId, ano: m.ano, mes: m.mes, valor: valor.toFixed(2), createdBy: ctx.usuarioId, updatedBy: ctx.usuarioId },
    update: { valor: valor.toFixed(2), doPadrao: false, updatedBy: ctx.usuarioId },
  });
}

/** Alcance mínimo da recorrência ao salvar: dezembro do ano seguinte. Os anos depois são completados na consulta. */
function limitePadrao(agora: Date): AnoMes {
  return { ano: hoje(agora).ano + 1, mes: 12 };
}

type LinhaPadrao = LinhaComPeriodo & {
  id: number;
  valorPadrao: unknown;
  geradoAteAno: number | null;
  encerradaAno: number | null;
  encerradaMes: number | null;
};

/**
 * Preenche com o padrão os meses vazios (ou que vieram do padrão) dentro do período do compromisso.
 * Nunca grava em mês bloqueado pela janela de edição; meses digitados não são sobrescritos.
 * Mudar o valor só alcança os meses futuros: o corrente e o anterior mantêm o que já tinham.
 */
async function aplicarPadrao(db: DbOuTx, l: LinhaPadrao, de: AnoMes, ate: AnoMes, ctx: Ctx) {
  if (l.valorPadrao == null) return;
  const inicio = inicioDoCompromisso(l);
  const fim = fimDoCompromisso(l);
  if (inicio && compararMes(de, inicio) < 0) de = inicio;
  if (fim && compararMes(ate, fim) > 0) ate = fim;
  if (compararMes(de, ate) > 0) return;
  const valor = dec(l.valorPadrao as string).toFixed(2);
  const existentes = await db.valorMensalPessoal.findMany({
    where: { linhaId: l.id, OR: [{ ano: { gt: de.ano } }, { ano: de.ano, mes: { gte: de.mes } }] },
  });
  const porMes = new Map(existentes.map((v) => [`${v.ano}-${v.mes}`, v]));
  const mesAtual = mesDe(hoje(ctx.agora));
  const novos = [];
  for (let m = de; compararMes(m, ate) <= 0; m = somarMeses(m, 1)) {
    if (!linhaVisivel(l, m)) break;
    if (!mesEditavel(m, ctx.agora)) continue;
    const v = porMes.get(`${m.ano}-${m.mes}`);
    if (!v) {
      novos.push({ linhaId: l.id, ano: m.ano, mes: m.mes, valor, doPadrao: true, createdBy: ctx.usuarioId, updatedBy: ctx.usuarioId });
    } else if (compararMes(m, mesAtual) > 0 && v.doPadrao && !v.pago && !dec(v.valor).eq(valor)) {
      await db.valorMensalPessoal.update({
        where: { linhaId_ano_mes: { linhaId: l.id, ano: m.ano, mes: m.mes } },
        data: { valor, updatedBy: ctx.usuarioId },
      });
    }
  }
  // Duas telas abertas ao mesmo tempo podem gerar os mesmos meses.
  if (novos.length) await db.valorMensalPessoal.createMany({ data: novos, skipDuplicates: true });
}

/** Primeiro mês em que o compromisso deve ser materializado. */
function inicioAplicacao(l: LinhaPadrao, agora: Date): AnoMes {
  const inicio = inicioDoCompromisso(l) ?? somarMeses(mesDe(hoje(agora)), 1);
  const janela = inicioJanela(agora);
  return compararMes(inicio, janela) < 0 ? janela : inicio;
}

/** Último mês em que o compromisso deve ser materializado: o fim do parcelamento ou o alcance da recorrência. */
function fimAplicacao(l: LinhaPadrao, agora: Date): AnoMes {
  const limite = limitePadrao(agora);
  return fimDoCompromisso(l) ?? { ano: Math.max(limite.ano, l.geradoAteAno ?? limite.ano), mes: 12 };
}

/** Gera os meses do compromisso recém-salvo e registra até que ano foram gerados. */
async function gerarCompromisso<L extends LinhaPadrao>(db: DbOuTx, l: L, ctx: Ctx) {
  const ate = fimAplicacao(l, ctx.agora);
  await aplicarPadrao(db, l, inicioAplicacao(l, ctx.agora), ate, ctx);
  return db.linhaPessoal.update({ where: { id: l.id }, data: { geradoAteAno: ate.ano } });
}

/**
 * Completa os compromissos ainda não gerados até o ano consultado (parcelamentos, até o fim).
 * Só avança a partir de `geradoAteAno`: um mês já gerado e apagado pelo usuário não volta.
 */
async function completarCompromissos(db: DbOuTx, ano: number, ctx: Ctx) {
  const linhas = await db.linhaPessoal.findMany({ where: { valorPadrao: { not: null }, sistema: null } });
  for (const l of linhas) {
    const gerado = l.geradoAteAno ?? limitePadrao(ctx.agora).ano;
    const ate = fimDoCompromisso(l) ?? { ano, mes: 12 };
    if (ate.ano <= gerado) continue;
    await aplicarPadrao(db, l, { ano: gerado + 1, mes: 1 }, ate, ctx);
    await db.linhaPessoal.update({ where: { id: l.id }, data: { geradoAteAno: ate.ano } });
  }
}

/** Retira dos meses futuros não pagos os valores gerados fora do novo período do compromisso. */
async function limparForaDoPeriodo(db: DbOuTx, l: LinhaPadrao, de: AnoMes) {
  const inicio = inicioDoCompromisso(l);
  const fim = fimDoCompromisso(l);
  const fora: object[] = [];
  if (inicio) {
    fora.push({ ano: { lt: inicio.ano } }, { ano: inicio.ano, mes: { lt: inicio.mes } });
  }
  if (fim) {
    fora.push({ ano: { gt: fim.ano } }, { ano: fim.ano, mes: { gt: fim.mes } });
  }
  if (fora.length === 0) return;
  await db.valorMensalPessoal.deleteMany({
    where: {
      linhaId: l.id,
      doPadrao: true,
      pago: false,
      AND: [
        { OR: [{ ano: { gt: de.ano } }, { ano: de.ano, mes: { gte: de.mes } }] },
        { OR: fora },
      ],
    },
  });
}

export type DadosCompromisso = {
  valor: Decimal | null;
  inicio: AnoMes | null;
  fim: AnoMes | null;
};

/**
 * Configura o compromisso da linha: valor, início e fim. Recorrência sem fim tem `fim` nulo;
 * parcelamento tem início e fim. Preenche só meses editáveis, vazios ou vindos do padrão,
 * e limpa valores gerados que ficaram fora do novo período.
 */
export async function definirCompromisso(db: DbOuTx, linhaId: number, d: DadosCompromisso, ctx: Ctx) {
  await linhaEditavel(db, linhaId);
  if (d.valor && d.valor.lt(0)) falhar("O valor não pode ser negativo.");
  if (d.valor && !d.inicio) falhar("Informe o mês de início do compromisso.");
  if (!d.valor && d.inicio) falhar("Informe o valor do compromisso.");
  validarPeriodo(d.inicio, d.fim);
  const atualizada = await db.linhaPessoal.update({
    where: { id: linhaId },
    data: {
      valorPadrao: d.valor ? d.valor.toFixed(2) : null,
      ...(d.valor ? {} : { geradoAteAno: null }),
      inicioAno: d.inicio?.ano ?? null,
      inicioMes: d.inicio?.mes ?? null,
      fimAno: d.fim?.ano ?? null,
      fimMes: d.fim?.mes ?? null,
      updatedBy: ctx.usuarioId,
    },
  });
  const proximo = somarMeses(mesDe(hoje(ctx.agora)), 1);
  if (!d.valor) {
    // Sem compromisso: retira dos meses futuros os valores que vieram do padrão.
    await db.valorMensalPessoal.deleteMany({
      where: {
        linhaId,
        doPadrao: true,
        pago: false,
        OR: [{ ano: { gt: proximo.ano } }, { ano: proximo.ano, mes: { gte: proximo.mes } }],
      },
    });
    return atualizada;
  }
  await limparForaDoPeriodo(db, atualizada, proximo);
  return gerarCompromisso(db, atualizada, ctx);
}

/**
 * Define o valor padrão sem alterar o período. Mantido para o menu da linha;
 * linhas legadas, sem início, continuam preenchendo a partir do mês seguinte.
 */
export async function definirValorPadrao(db: DbOuTx, linhaId: number, valor: Decimal | null, ctx: Ctx) {
  const l = await linhaEditavel(db, linhaId);
  if (valor && valor.lt(0)) falhar("O valor não pode ser negativo.");
  const atualizada = await db.linhaPessoal.update({
    where: { id: linhaId },
    data: { valorPadrao: valor ? valor.toFixed(2) : null, ...(valor ? {} : { geradoAteAno: null }), updatedBy: ctx.usuarioId },
  });
  const proximo = somarMeses(mesDe(hoje(ctx.agora)), 1);
  if (!valor) {
    // Sem padrão: retira dos meses futuros os valores que vieram do padrão.
    await db.valorMensalPessoal.deleteMany({
      where: {
        linhaId: l.id,
        doPadrao: true,
        pago: false,
        OR: [{ ano: { gt: proximo.ano } }, { ano: proximo.ano, mes: { gte: proximo.mes } }],
      },
    });
    return atualizada;
  }
  return gerarCompromisso(db, atualizada, ctx);
}

/** Marca ou desmarca o pagamento de uma despesa no mês (registra a data do pagamento). */
export async function marcarPago(db: DbOuTx, linhaId: number, m: AnoMes, pago: boolean, ctx: Ctx) {
  const l = await linhaEditavel(db, linhaId);
  if (l.grupo !== "DESPESA") falhar("Só despesas têm status de pagamento.");
  exigirEditavel(m, ctx.agora);
  const v = await db.valorMensalPessoal.findUnique({ where: { linhaId_ano_mes: { linhaId, ano: m.ano, mes: m.mes } } });
  if (!v) falhar("Informe o valor do mês antes de marcar o pagamento.");
  await db.valorMensalPessoal.update({
    where: { linhaId_ano_mes: { linhaId, ano: m.ano, mes: m.mes } },
    data: { pago, pagoEm: pago ? hojeDb(ctx.agora) : null, updatedBy: ctx.usuarioId },
  });
}

/** Vencimento da despesa no mês: dia próprio ou o padrão das configurações, limitado ao fim do mês. */
export function vencimento(diaLinha: number | null, diaPadrao: number, m: AnoMes): Date {
  const dia = diaLinha && diaLinha > 0 ? diaLinha : diaPadrao;
  return dataDb(m.ano, m.mes, diaNoMes(m.ano, m.mes, dia));
}

// --- Planilha ----------------------------------------------------------------------

export type Celula = {
  valor: Decimal | null;
  pago: boolean;
  pagoEm: Date | null;
  vencido: boolean;
  vencimento: Date | null;
  editavel: boolean;
  visivel: boolean;
  doPadrao: boolean;
};

/**
 * Valor da linha Salário em cada mês até `ate`: a soma das transferências da PJ e, em mês CLT, do salário
 * vigente. O mapa usa a chave do mês e não tem os meses sem nenhum dos dois.
 */
async function salariosPorMes(db: DbOuTx, vigencias: Vigencia[], ate: AnoMes): Promise<Map<number, Decimal>> {
  const pj = await db.receitaPessoalPJ.groupBy({
    by: ["ano", "mes"],
    where: { OR: [{ ano: { lt: ate.ano } }, { ano: ate.ano, mes: { lte: ate.mes } }] },
    _sum: { valor: true },
  });
  const salarios = new Map(pj.map((p) => [chaveMes(p), dec(p._sum.valor)]));
  for (let m: AnoMes | undefined = vigencias.find((v) => v.salario); m && compararMes(m, ate) <= 0; m = somarMeses(m, 1)) {
    const { salario } = vigenciaDoMes(vigencias, m);
    if (salario) salarios.set(chaveMes(m), dec(salarios.get(chaveMes(m))).plus(salario));
  }
  return salarios;
}

/** Soma de resultados (receitas − despesas) de todos os meses antes do ano: o saldo inicial do ano. */
async function saldoAnterior(db: DbOuTx, ano: number, salarios: Map<number, Decimal>): Promise<Decimal> {
  const valores = await db.valorMensalPessoal.findMany({
    where: { ano: { lt: ano }, linha: { sistema: null } },
    select: { valor: true, linha: { select: { grupo: true } } },
  });
  const janeiro = chaveMes({ ano, mes: 1 });
  let saldo = soma([...salarios].filter(([mes]) => mes < janeiro).map(([, valor]) => valor));
  for (const v of valores) saldo = v.linha.grupo === "RECEITA" ? saldo.plus(dec(v.valor)) : saldo.minus(dec(v.valor));
  return saldo;
}

/** Tela Anual: linhas por grupo com as 12 células, totais, resultado e saldo acumulado. */
export async function planilhaDoAno(db: DbOuTx, ano: number, ctx: Ctx) {
  await garantirLinhaSalario(db);
  await completarCompromissos(db, ano, ctx);
  const vigencias = await listarVigencias(db);
  const [linhas, valores, salarios, config] = await Promise.all([
    db.linhaPessoal.findMany({ orderBy: [{ ordem: "asc" }, { id: "asc" }] }),
    db.valorMensalPessoal.findMany({ where: { ano } }),
    salariosPorMes(db, vigencias, { ano, mes: 12 }),
    obterConfiguracao(db),
  ]);
  const hojeDia = hoje(ctx.agora);
  const valorDe = new Map(valores.map((v) => [`${v.linhaId}-${v.mes}`, v]));
  const regimes = MESES.map((mes) => vigenciaDoMes(vigencias, { ano, mes }).regime);

  const montar = (l: (typeof linhas)[number]) => {
    const celulas: Celula[] = MESES.map((mes) => {
      const m = { ano, mes };
      if (l.sistema === SISTEMA_SALARIO) {
        const v = salarios.get(chaveMes(m)) ?? null;
        return { valor: v, pago: false, pagoEm: null, vencido: false, vencimento: null, editavel: false, visivel: true, doPadrao: false };
      }
      const v = valorDe.get(`${l.id}-${mes}`);
      const visivel = linhaNoMes(l, m, v !== undefined);
      const venc = l.grupo === "DESPESA" ? vencimento(l.diaVencimento, config.diaVencimentoPadrao, m) : null;
      const vencido = !!(v && venc && !v.pago && compararDia(hojeDia, { ano, mes, dia: venc.getUTCDate() }) > 0);
      return {
        valor: v ? dec(v.valor) : null,
        pago: v?.pago ?? false,
        pagoEm: v?.pagoEm ?? null,
        vencido,
        vencimento: venc,
        editavel: visivel && mesEditavel(m, ctx.agora),
        visivel,
        doPadrao: v?.doPadrao ?? false,
      };
    });
    // Salário: a origem mostrada é o regime dos meses do ano (ex.: "PJ e CLT").
    const tipoOrigem = l.sistema ? [...new Set(regimes)].join(" e ") : l.tipoOrigem;
    return { ...l, tipoOrigem, celulas, totalAno: soma(celulas.map((c) => c.valor ?? 0)) };
  };

  // Só entram no ano as linhas que aparecem em algum mês dele.
  const doAno = linhas.map(montar).filter((l) => l.celulas.some((c) => c.visivel));
  const despesas = doAno.filter((l) => l.grupo === "DESPESA");
  const receitas = doAno.filter((l) => l.grupo === "RECEITA");

  const totalDespesas = MESES.map((_, i) => soma(despesas.map((l) => l.celulas[i].valor ?? 0)));
  const totalReceitas = MESES.map((_, i) => soma(receitas.map((l) => l.celulas[i].valor ?? 0)));
  const resultado = MESES.map((_, i) => totalReceitas[i].minus(totalDespesas[i]));
  const inicial = await saldoAnterior(db, ano, salarios);
  let acc = inicial;
  const saldoAcumulado = resultado.map((r) => (acc = acc.plus(r)));

  return {
    ano,
    regimes,
    despesas,
    receitas,
    totalDespesas,
    totalReceitas,
    resultado,
    totalAno: { despesas: soma(totalDespesas), receitas: soma(totalReceitas), resultado: soma(resultado) },
    saldoInicial: inicial,
    saldoAcumulado,
    inicioJanela: inicioJanela(ctx.agora),
    diaVencimentoPadrao: config.diaVencimentoPadrao,
  };
}

/** Percentual de uma despesa no total de despesas do mês (ex.: 240 / 6.000 = 4%). */
export function percentual(valor: Decimal | null, total: Decimal): string {
  if (!valor || total.eq(0)) return "";
  const p = valor.div(total).times(100);
  return `${p.toDecimalPlaces(p.lt(10) ? 1 : 0).toString().replace(".", ",")}%`;
}

// --- Visões mensais e Painel ---------------------------------------------------------

type Planilha = Awaited<ReturnType<typeof planilhaDoAno>>;

export type StatusDespesaMes = "PAGO" | "PENDENTE" | "VENCIDO";

export type DespesaDoMes = {
  linhaId: number;
  descricao: string;
  tipoOrigem: string;
  valor: Decimal;
  pago: boolean;
  pagoEm: Date | null;
  vencido: boolean;
  vencimento: Date | null;
  editavel: boolean;
  doPadrao: boolean;
  status: StatusDespesaMes;
};

export function statusDespesaMes(d: { pago: boolean; vencido: boolean }): StatusDespesaMes {
  return d.pago ? "PAGO" : d.vencido ? "VENCIDO" : "PENDENTE";
}

function despesasDoMesDe(p: Planilha, m: AnoMes): DespesaDoMes[] {
  const i = m.mes - 1;
  return p.despesas
    .filter((l) => l.celulas[i].valor !== null)
    .map((l) => {
      const c = l.celulas[i];
      return {
        linhaId: l.id,
        descricao: l.descricao,
        tipoOrigem: l.tipoOrigem,
        valor: c.valor!,
        pago: c.pago,
        pagoEm: c.pagoEm,
        vencido: c.vencido,
        vencimento: c.vencimento,
        editavel: c.editavel,
        doPadrao: c.doPadrao,
        status: statusDespesaMes(c),
      };
    });
}

/** Despesas com valor no mês, com vencimento e status, para o Painel. */
export async function despesasDoMes(db: DbOuTx, m: AnoMes, ctx: Ctx) {
  return despesasDoMesDe(await planilhaDoAno(db, m.ano, ctx), m);
}

export type LinhaDoMes = {
  linhaId: number;
  id: number;
  grupo: GrupoPessoal;
  descricao: string;
  tipoOrigem: string;
  diaVencimento: number | null;
  sistema: string | null;
  encerradaAno: number | null;
  encerradaMes: number | null;
  valorPadrao: Decimal | null;
  valor: Decimal | null;
  pago: boolean;
  pagoEm: Date | null;
  vencido: boolean;
  vencimento: Date | null;
  editavel: boolean;
  visivel: boolean;
  doPadrao: boolean;
  avulsa: boolean;
  status: StatusDespesaMes | null;
  percentual: string;
};

export type MesDoAno = {
  mes: AnoMes;
  despesas: LinhaDoMes[];
  receitas: LinhaDoMes[];
  totalDespesas: Decimal;
  totalReceitas: Decimal;
  resultado: Decimal;
  saldoAcumulado: Decimal;
  inicioJanela: AnoMes;
  diaVencimentoPadrao: number;
  editavel: boolean;
};

/** Tela Mês: despesas e receitas do mês selecionado, com totais, percentual e editabilidade. */
export async function mesDoAno(db: DbOuTx, m: AnoMes, ctx: Ctx): Promise<MesDoAno> {
  const p = await planilhaDoAno(db, m.ano, ctx);
  const i = m.mes - 1;
  const totalDespesas = p.totalDespesas[i];

  const montar = (l: Planilha["despesas"][number], grupo: GrupoPessoal): LinhaDoMes => {
    const c = l.celulas[i];
    return {
      linhaId: l.id,
      id: l.id,
      grupo,
      descricao: l.descricao,
      tipoOrigem: l.sistema ? p.regimes[i] : l.tipoOrigem,
      diaVencimento: l.diaVencimento,
      sistema: l.sistema,
      encerradaAno: l.encerradaAno,
      encerradaMes: l.encerradaMes,
      valorPadrao: l.valorPadrao != null ? dec(l.valorPadrao) : null,
      valor: c.valor,
      pago: c.pago,
      pagoEm: c.pagoEm,
      vencido: c.vencido,
      vencimento: c.vencimento,
      editavel: c.editavel,
      visivel: c.visivel,
      doPadrao: c.doPadrao,
      avulsa: ehAvulsa(l),
      status: grupo === "DESPESA" && c.valor ? statusDespesaMes(c) : null,
      percentual: grupo === "DESPESA" ? percentual(c.valor, totalDespesas) : "",
    };
  };
  const incluir = (l: Planilha["despesas"][number]) => l.celulas[i].visivel;

  return {
    mes: m,
    despesas: p.despesas.filter(incluir).map((l) => montar(l, "DESPESA")),
    receitas: p.receitas.filter(incluir).map((l) => montar(l, "RECEITA")),
    totalDespesas,
    totalReceitas: p.totalReceitas[i],
    resultado: p.resultado[i],
    saldoAcumulado: p.saldoAcumulado[i],
    inicioJanela: p.inicioJanela,
    diaVencimentoPadrao: p.diaVencimentoPadrao,
    editavel: mesEditavel(m, ctx.agora),
  };
}

// --- Compromissos ---------------------------------------------------------------

export type SituacaoCompromisso = "ATIVO" | "ENCERRADO" | "ENCERRADA" | "SISTEMA";

export type Compromisso = {
  linhaId: number;
  grupo: GrupoPessoal;
  tipoOrigem: string;
  descricao: string;
  diaVencimento: number | null;
  sistema: string | null;
  valorPadrao: Decimal | null;
  inicio: AnoMes | null;
  fim: AnoMes | null;
  encerrada: boolean;
  situacao: SituacaoCompromisso;
  valorMesAtual: Decimal | null;
  /** Soma dos valores reais entre o início e o fim (só parcelamento). */
  totalContratado: Decimal;
  /** Parcelas do mês corrente ao fim ainda não pagas. */
  restante: Decimal;
};

export type CompromissosPessoais = {
  mesAtual: AnoMes;
  despesas: Compromisso[];
  receitas: Compromisso[];
  /** Linhas encerradas e linhas sem compromisso e sem nenhum valor. */
  foraDeUso: Compromisso[];
  /** Os totais somam só despesas: receita não é compromisso a pagar nem dívida. */
  totalRecorrenteMes: Decimal;
  totalDividaRestante: Decimal;
};

/** Sub-aba Recorrentes: recorrências sem fim, parcelamentos, Salário, linhas fora de uso e totais de dívida. */
export async function compromissosPessoais(db: DbOuTx, ctx: Ctx): Promise<CompromissosPessoais> {
  await garantirLinhaSalario(db);
  const mesAtual = mesDe(hoje(ctx.agora));
  await completarCompromissos(db, mesAtual.ano, ctx);
  const linhas = await db.linhaPessoal.findMany({ orderBy: [{ ordem: "asc" }, { id: "asc" }] });
  const valores = linhas.length
    ? await db.valorMensalPessoal.findMany({ where: { linhaId: { in: linhas.map((l) => l.id) } } })
    : [];
  const porLinha = new Map<number, typeof valores>();
  for (const v of valores) {
    const lista = porLinha.get(v.linhaId);
    if (lista) lista.push(v);
    else porLinha.set(v.linhaId, [v]);
  }
  const vigencias = await listarVigencias(db);
  const salarios = await salariosPorMes(db, vigencias, mesAtual);

  const montar = (l: (typeof linhas)[number]): Compromisso => {
    const inicio = inicioDoCompromisso(l);
    const fim = fimDoCompromisso(l);
    const vals = porLinha.get(l.id) ?? [];
    const dentro = vals.filter(
      (v) => (!inicio || compararMes(v, inicio) >= 0) && (!fim || compararMes(v, fim) <= 0),
    );
    const encerrada = l.encerradaAno != null;
    const valorMesAtual =
      l.sistema === SISTEMA_SALARIO
        ? (salarios.get(chaveMes(mesAtual)) ?? null)
        : (vals.find((v) => v.ano === mesAtual.ano && v.mes === mesAtual.mes)?.valor ?? null);
    const situacao: SituacaoCompromisso = l.sistema
      ? "SISTEMA"
      : encerrada
        ? "ENCERRADA"
        : fim && compararMes(mesAtual, fim) > 0
          ? "ENCERRADO"
          : "ATIVO";
    return {
      linhaId: l.id,
      grupo: l.grupo,
      tipoOrigem: l.sistema ? vigenciaDoMes(vigencias, mesAtual).regime : l.tipoOrigem,
      descricao: l.descricao,
      diaVencimento: l.diaVencimento,
      sistema: l.sistema,
      valorPadrao: l.valorPadrao != null ? dec(l.valorPadrao) : null,
      inicio,
      fim,
      encerrada,
      situacao,
      valorMesAtual,
      totalContratado: fim ? soma(dentro.map((v) => v.valor)) : dec(0),
      restante: fim ? soma(dentro.filter((v) => compararMes(v, mesAtual) >= 0 && !v.pago).map((v) => v.valor)) : dec(0),
    };
  };

  const lista = linhas.map(montar);
  // Avulsas com valor não entram em nenhuma das listas: elas ficam na sub-aba Do mês.
  const compromissos = new Set(linhas.filter((l) => l.encerradaAno == null && !ehAvulsa(l)).map((l) => l.id));
  const foraDeUso = new Set(
    linhas.filter((l) => l.encerradaAno != null || (ehAvulsa(l) && !porLinha.has(l.id))).map((l) => l.id),
  );

  const despesas = lista.filter((c) => c.grupo === "DESPESA");

  return {
    mesAtual,
    despesas: despesas.filter((c) => compromissos.has(c.linhaId)),
    receitas: lista.filter((c) => c.grupo === "RECEITA" && compromissos.has(c.linhaId)),
    foraDeUso: lista.filter((c) => foraDeUso.has(c.linhaId)),
    totalRecorrenteMes: soma(
      despesas
        .filter(
          (c) =>
            !c.sistema &&
            !c.encerrada &&
            c.fim == null &&
            c.inicio != null &&
            compararMes(c.inicio, mesAtual) <= 0,
        )
        .map((c) => c.valorPadrao ?? 0),
    ),
    totalDividaRestante: soma(despesas.filter((c) => c.fim != null).map((c) => c.restante)),
  };
}

export type PainelPessoal = {
  mes: AnoMes;
  totalDespesas: Decimal;
  totalReceitas: Decimal;
  resultado: Decimal;
  saldoAcumulado: Decimal;
  totalNasContas: Decimal;
  pagas: Decimal;
  pendentes: Decimal;
  quantidadePendentes: number;
  alertas: DespesaDoMes[];
  contas: Awaited<ReturnType<typeof listarContasPessoais>>;
};

/** Números do Painel: mês corrente da planilha, alertas de vencimento e Contas pessoais. */
export async function painelPessoal(db: DbOuTx, ctx: Ctx): Promise<PainelPessoal> {
  const mes = mesDe(hoje(ctx.agora));
  const [p, contas, totalContas] = await Promise.all([
    planilhaDoAno(db, mes.ano, ctx),
    listarContasPessoais(db),
    totalNasContas(db),
  ]);
  const i = mes.mes - 1;
  const despesas = despesasDoMesDe(p, mes);
  const pagas = soma(despesas.filter((d) => d.pago).map((d) => d.valor));
  const pendentes = soma(despesas.filter((d) => !d.pago).map((d) => d.valor));
  const hojeDia = hoje(ctx.agora);
  const limite = diaDeDb(new Date(Date.UTC(hojeDia.ano, hojeDia.mes - 1, hojeDia.dia + 5)));
  const alertas = despesas.filter((d) => {
    if (d.pago || !d.vencimento) return false;
    const venc = diaDeDb(d.vencimento);
    return compararDia(venc, hojeDia) < 0 || (compararDia(venc, hojeDia) >= 0 && compararDia(venc, limite) <= 0);
  });
  return {
    mes,
    totalDespesas: p.totalDespesas[i],
    totalReceitas: p.totalReceitas[i],
    resultado: p.resultado[i],
    saldoAcumulado: p.saldoAcumulado[i],
    totalNasContas: totalContas,
    pagas,
    pendentes,
    quantidadePendentes: despesas.filter((d) => !d.pago).length,
    alertas,
    contas,
  };
}
