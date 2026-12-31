import type { Db, DbOuTx } from "@/lib/db";
import { compararDia, compararMes, dataDb, diaDeDb, type AnoMes, hoje, ultimoDiaDoMes } from "@/lib/datas";
import { arred2, dec } from "@/lib/dinheiro";
import { falhar } from "@/lib/erros";
import { lerHora } from "@/lib/horas";
import { StatusApontamento } from "@/generated/prisma/enums";
import { obterConfiguracao } from "@/modulos/configuracoes/servico";
import { listarVigencias, type Vigencia, vigenciaDoMes } from "@/modulos/regime/vigencias";

export type Ctx = { usuarioId: number; agora: Date };

export const STATUS_LABEL: Record<StatusApontamento, string> = {
  PENDENTE: "Pendente",
  LANCADO: "Lançado",
  OK: "OK",
  COM_ERRO: "Com Erro",
};

function intervaloMes({ ano, mes }: AnoMes) {
  return { gte: dataDb(ano, mes, 1), lte: dataDb(ano, mes, ultimoDiaDoMes(ano, mes)) };
}

export async function mesFechado(db: DbOuTx, m: AnoMes): Promise<boolean> {
  return (await db.faturamento.count({ where: { ano: m.ano, mes: m.mes } })) > 0;
}

async function exigirMesAberto(db: DbOuTx, data: Date) {
  const d = diaDeDb(data);
  if (await mesFechado(db, d)) falhar("Este mês está fechado: os apontamentos dele são somente leitura.");
}

type DadosApontamento = {
  numeroChamado: string;
  data: Date;
  inicio: string;
  fim: string;
  descricao: string;
};

async function validar(db: DbOuTx, dados: DadosApontamento, agora: Date, ignorarId?: number) {
  const inicioMin = lerHora(dados.inicio, "Hora inicial");
  const fimMin = lerHora(dados.fim, "Hora final");
  if (inicioMin >= 1440) falhar("Hora inicial: use até 23:59.");
  if (fimMin <= inicioMin) falhar("A hora final deve ser maior que a hora inicial.");
  if (!dados.descricao?.trim()) falhar("Informe a descrição.");
  const numeroChamado = dados.numeroChamado?.trim() ?? "";
  if (!numeroChamado) falhar("Informe o número do chamado.");
  if (!/^\d{1,20}$/.test(numeroChamado)) falhar("O número do chamado deve conter apenas dígitos (até 20).");
  if (compararDia(diaDeDb(dados.data), hoje(agora)) > 0) falhar("Não é possível lançar apontamento em data futura.");
  const conflito = await db.apontamento.findFirst({
    where: {
      data: dados.data,
      inicioMin: { lt: fimMin },
      fimMin: { gt: inicioMin },
      ...(ignorarId ? { NOT: { id: ignorarId } } : {}),
    },
  });
  if (conflito) {
    const f = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
    falhar(`Conflito com o apontamento das ${f(conflito.inicioMin)} às ${f(conflito.fimMin)} do mesmo dia.`);
  }
  return { inicioMin, fimMin, minutos: fimMin - inicioMin, descricao: dados.descricao.trim(), numeroChamado };
}

export async function criarApontamento(db: DbOuTx, dados: DadosApontamento, ctx: Ctx) {
  await exigirMesAberto(db, dados.data);
  const v = await validar(db, dados, ctx.agora);
  return db.apontamento.create({
    data: { data: dados.data, ...v, createdBy: ctx.usuarioId, updatedBy: ctx.usuarioId },
  });
}

export async function editarApontamento(db: DbOuTx, id: number, dados: DadosApontamento, ctx: Ctx) {
  const atual = await db.apontamento.findUniqueOrThrow({ where: { id } });
  await exigirMesAberto(db, atual.data);
  await exigirMesAberto(db, dados.data);
  const v = await validar(db, dados, ctx.agora, id);
  return db.apontamento.update({ where: { id }, data: { data: dados.data, ...v, avisoIntegracao: null, updatedBy: ctx.usuarioId } });
}

export async function excluirApontamento(db: DbOuTx, id: number) {
  const atual = await db.apontamento.findUniqueOrThrow({ where: { id } });
  await exigirMesAberto(db, atual.data);
  await db.apontamento.delete({ where: { id } });
}

export async function mudarStatus(
  db: DbOuTx,
  id: number,
  status: StatusApontamento,
  motivoErro: string | null,
  ctx: Ctx,
) {
  if (!Object.values(StatusApontamento).includes(status)) falhar("Status inválido.");
  const atual = await db.apontamento.findUniqueOrThrow({ where: { id } });
  await exigirMesAberto(db, atual.data);
  return db.apontamento.update({
    where: { id },
    data: {
      status,
      motivoErro: status === StatusApontamento.COM_ERRO ? motivoErro?.trim() || null : null,
      avisoIntegracao: null,
      ...(status === StatusApontamento.PENDENTE ? { lancadoEm: null } : {}),
      updatedBy: ctx.usuarioId,
    },
  });
}

export async function listarMes(db: DbOuTx, m: AnoMes) {
  return db.apontamento.findMany({
    where: { data: intervaloMes(m) },
    orderBy: [{ data: "asc" }, { inicioMin: "asc" }],
  });
}

/** Meses PJ que têm apontamentos e ainda estão abertos. Um mês CLT não é fechado. */
export async function mesesAbertos(db: DbOuTx, vigencias: Vigencia[]): Promise<AnoMes[]> {
  const linhas = await db.$queryRawUnsafe<{ ano: number; mes: number }[]>(
    `SELECT DISTINCT EXTRACT(YEAR FROM a.data)::int AS ano, EXTRACT(MONTH FROM a.data)::int AS mes
       FROM "Apontamento" a
      WHERE NOT EXISTS (
          SELECT 1 FROM "Faturamento" f
           WHERE f.ano = EXTRACT(YEAR FROM a.data)::int AND f.mes = EXTRACT(MONTH FROM a.data)::int)
      ORDER BY 1, 2`,
  );
  return linhas.filter((m) => vigenciaDoMes(vigencias, m).regime === "PJ");
}

/** Horas do mês e dados para a conferência do fechamento. Um mês CLT não tem valores. */
export async function resumoFechamento(db: DbOuTx, m: AnoMes) {
  const vigencias = await listarVigencias(db);
  const { regime } = vigenciaDoMes(vigencias, m);
  const [aps, config, fechado, abertos] = await Promise.all([
    listarMes(db, m),
    obterConfiguracao(db),
    mesFechado(db, m),
    mesesAbertos(db, vigencias),
  ]);
  const pendentes = aps.filter((a) => a.status === "PENDENTE" || a.status === "LANCADO");
  const ok = aps.filter((a) => a.status === "OK");
  const comErro = aps.filter((a) => a.status === "COM_ERRO");
  const minutos = ok.reduce((s, a) => s + a.minutos, 0);
  const porChamado = agruparPorChamado(ok);
  const porStatus: Record<StatusApontamento, { minutos: number; apontamentos: number }> = {
    PENDENTE: { minutos: 0, apontamentos: 0 },
    LANCADO: { minutos: 0, apontamentos: 0 },
    OK: { minutos: 0, apontamentos: 0 },
    COM_ERRO: { minutos: 0, apontamentos: 0 },
  };
  for (const a of aps) {
    porStatus[a.status].minutos += a.minutos;
    porStatus[a.status].apontamentos += 1;
  }
  const valorHora = regime === "PJ" && config.valorHora ? dec(config.valorHora) : null;
  const valor = valorHora ? arred2(dec(minutos).times(valorHora).div(60)) : null;
  return {
    regime,
    total: aps.length,
    pendentes,
    ok,
    comErro,
    minutos,
    porStatus,
    porChamado,
    valorHora,
    valor,
    fechado,
    anterioresAbertos: abertos.filter((x) => compararMes(x, m) < 0),
  };
}

type ResumoChamado = { numeroChamado: string | null; apontamentos: number; minutos: number };

function agruparPorChamado(apontamentos: { numeroChamado: string | null; minutos: number }[]): ResumoChamado[] {
  const chamados = new Map<string | null, ResumoChamado>();
  for (const a of apontamentos) {
    const chave = a.numeroChamado ?? null;
    const item = chamados.get(chave) ?? { numeroChamado: chave, apontamentos: 0, minutos: 0 };
    item.apontamentos += 1;
    item.minutos += a.minutos;
    chamados.set(chave, item);
  }
  return [...chamados.values()].sort((a, b) => {
    if (a.numeroChamado === null) return 1;
    if (b.numeroChamado === null) return -1;
    return a.numeroChamado.localeCompare(b.numeroChamado, "pt-BR", { numeric: true });
  });
}

/**
 * Fecha um mês PJ: exige nenhum Pendente/Lançado, meses PJ anteriores fechados e valor/hora definido.
 * Valor = minutos OK × valor/hora ÷ 60, arredondado uma vez (half-up, 2 casas).
 */
export async function fecharMes(db: Db, m: AnoMes, ctx: Ctx) {
  return db.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SELECT pg_advisory_xact_lock(515151)");
    const r = await resumoFechamento(tx, m);
    if (r.regime === "CLT") falhar("Este mês é CLT: ele não é fechado nem gera faturamento.");
    if (r.fechado) falhar("Este mês já está fechado.");
    if (r.total === 0) falhar("Não há apontamentos neste mês.");
    if (r.pendentes.length) {
      falhar(`Há ${r.pendentes.length} apontamento(s) Pendente ou Lançado. Resolva para OK ou Com Erro antes de fechar.`);
    }
    if (r.anterioresAbertos.length) {
      const a = r.anterioresAbertos[0];
      falhar(`Feche antes o mês ${String(a.mes).padStart(2, "0")}/${a.ano}: os meses devem ser fechados em ordem.`);
    }
    if (!r.valorHora || !r.valor) falhar("Defina o valor/hora em Configurações antes de fechar.");
    const fat = await tx.faturamento.create({
      data: {
        ano: m.ano,
        mes: m.mes,
        minutos: r.minutos,
        valorHora: r.valorHora.toFixed(2),
        valor: r.valor.toFixed(2),
        createdBy: ctx.usuarioId,
        updatedBy: ctx.usuarioId,
      },
    });
    if (r.ok.length) {
      await tx.apontamento.updateMany({ where: { id: { in: r.ok.map((a) => a.id) } }, data: { faturamentoId: fat.id } });
    }
    return fat;
  });
}

/** Cancela o fechamento: só o último mês fechado e sem nota fiscal registrada. */
export async function cancelarFechamento(db: Db, m: AnoMes) {
  return db.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SELECT pg_advisory_xact_lock(515151)");
    const fat = await tx.faturamento.findUnique({ where: { ano_mes: m }, include: { notaFiscal: true } });
    if (!fat) falhar("Este mês não está fechado.");
    if (fat.notaFiscal) falhar("A nota fiscal deste faturamento já foi registrada: o fechamento não pode ser cancelado.");
    const posterior = await tx.faturamento.findFirst({
      where: { OR: [{ ano: { gt: m.ano } }, { ano: m.ano, mes: { gt: m.mes } }] },
    });
    if (posterior) {
      falhar(`Só é possível cancelar o último mês fechado. Cancele antes ${String(posterior.mes).padStart(2, "0")}/${posterior.ano}.`);
    }
    await tx.faturamento.delete({ where: { id: fat.id } });
  });
}
