import { describe, expect, it } from "vitest";
import { dataDb } from "@/lib/datas";
import {
  cancelarFechamento,
  criarApontamento,
  editarApontamento,
  excluirApontamento,
  fecharMes,
  listarMes,
  mudarStatus,
  resumoFechamento,
} from "@/modulos/apontamentos/servico";
import { obterConfiguracao, salvarDiaVencimentoPadrao, salvarValorHora } from "@/modulos/configuracoes/servico";
import { formatarDuracao } from "@/lib/horas";
import { emSP, usarBanco } from "./helpers";

const db = usarBanco();
const ctx = { usuarioId: 1, agora: emSP("2027-04-10T10:00:00") };
const MAR = { ano: 2027, mes: 3 };
const FEV = { ano: 2027, mes: 2 };

function ap(dia: number, inicio: string, fim: string, mes = 3, numeroChamado = "12345") {
  return criarApontamento(
    db,
    { numeroChamado, data: dataDb(2027, mes, dia), inicio, fim, descricao: "Trabalho" },
    ctx,
  );
}

async function todosOk(m = MAR) {
  for (const a of await listarMes(db, m)) await mudarStatus(db, a.id, "OK", null, ctx);
}

describe("configurações", () => {
  it("valida valor/hora e dia de vencimento", async () => {
    await expect(salvarValorHora(db, "0", 1)).rejects.toThrow(/maior que zero/);
    await expect(salvarValorHora(db, "-5", 1)).rejects.toThrow(/maior que zero/);
    await salvarValorHora(db, "110,00", 1);
    expect((await obterConfiguracao(db)).valorHora?.toString()).toBe("110");
    await expect(salvarDiaVencimentoPadrao(db, 0, 1)).rejects.toThrow(/1 a 31/);
    await expect(salvarDiaVencimentoPadrao(db, 32, 1)).rejects.toThrow(/1 a 31/);
    await salvarDiaVencimentoPadrao(db, 15, 1);
    expect((await obterConfiguracao(db)).diaVencimentoPadrao).toBe(15);
  });
});

describe("cadastro e validação", () => {
  it("calcula minutos, exibe 4h30 e começa Pendente", async () => {
    const a = await ap(10, "08:00", "12:30");
    expect(a.minutos).toBe(270);
    expect(formatarDuracao(a.minutos)).toBe("4h30");
    expect(a.status).toBe("PENDENTE");
    expect(a.numeroChamado).toBe("12345");
  });

  it("exige chamado com apenas dígitos e preserva zeros à esquerda", async () => {
    await expect(
      criarApontamento(
        db,
        { numeroChamado: "", data: dataDb(2027, 3, 10), inicio: "08:00", fim: "09:00", descricao: "x" },
        ctx,
      ),
    ).rejects.toThrow(/Informe o número do chamado/);
    await expect(ap(10, "08:00", "09:00", 3, "INC123")).rejects.toThrow(/apenas dígitos/);
    await expect(ap(10, "08:00", "09:00", 3, "1".repeat(21))).rejects.toThrow(/apenas dígitos/);
    const a = await ap(10, "08:00", "09:00", 3, " 00123 ");
    expect(a.numeroChamado).toBe("00123");
  });

  it("recusa hora final antes da inicial, data futura e sobreposição", async () => {
    await expect(ap(10, "14:00", "13:00")).rejects.toThrow(/maior que a hora inicial/);
    await expect(
      criarApontamento(db, { numeroChamado: "12345", data: dataDb(2027, 4, 11), inicio: "08:00", fim: "09:00", descricao: "x" }, ctx),
    ).rejects.toThrow(/data futura/);
    await ap(10, "08:00", "12:00");
    await expect(ap(10, "11:00", "13:00")).rejects.toThrow(/Conflito/);
    await ap(10, "12:00", "13:00"); // encostado não é sobreposição
  });

  it("virada da meia-noite: 22:00–24:00 e 00:00–01:00", async () => {
    const a = await ap(10, "22:00", "24:00");
    const b = await ap(11, "00:00", "01:00");
    expect(a.minutos + b.minutos).toBe(180);
  });

  it("edição revalida sem conflitar consigo mesma", async () => {
    const a = await ap(10, "08:00", "12:00");
    const e = await editarApontamento(
      db,
      a.id,
      { numeroChamado: "98765", data: a.data, inicio: "08:00", fim: "12:30", descricao: "Ajuste" },
      ctx,
    );
    expect(e.minutos).toBe(270);
    expect(e.numeroChamado).toBe("98765");
  });

  it("status Com Erro guarda o motivo e pode voltar com o mês aberto", async () => {
    const a = await ap(10, "08:00", "09:00");
    const e = await mudarStatus(db, a.id, "COM_ERRO", "Projeto errado", ctx);
    expect(e.motivoErro).toBe("Projeto errado");
    const ok = await mudarStatus(db, a.id, "OK", null, ctx);
    expect(ok.status).toBe("OK");
    expect(ok.motivoErro).toBeNull();
  });
});

describe("fechamento mensal", () => {
  it("1.000 minutos × R$ 95,00 = R$ 1.583,33, com cópia do valor/hora e vínculo", async () => {
    await salvarValorHora(db, "95", 1);
    await ap(1, "00:00", "10:00"); // 600
    await ap(2, "08:00", "14:40"); // 400
    await todosOk();
    const f = await fecharMes(db, MAR, ctx);
    expect(f.minutos).toBe(1000);
    expect(f.valor.toFixed(2)).toBe("1583.33");
    expect(f.valorHora.toFixed(2)).toBe("95.00");
    expect(await db.apontamento.count({ where: { faturamentoId: f.id } })).toBe(2);
    await salvarValorHora(db, "200", 1);
    const guardado = await db.faturamento.findUniqueOrThrow({ where: { id: f.id } });
    expect(guardado.valor.toFixed(2)).toBe("1583.33");
  });

  it("agrupa as horas OK por chamado e deixa os Com Erro de fora", async () => {
    const a1 = await ap(1, "08:00", "10:00", 3, "12345"); // 120
    const a2 = await ap(2, "08:00", "12:00", 3, "12345"); // 240
    const b = await ap(3, "08:00", "10:00", 3, "67890"); // 120
    const erro = await ap(4, "08:00", "09:00", 3, "999"); // 60
    for (const a of [a1, a2, b]) await mudarStatus(db, a.id, "OK", null, ctx);
    await mudarStatus(db, erro.id, "COM_ERRO", "Recusado", ctx);

    const r = await resumoFechamento(db, MAR);
    expect(r.porChamado).toEqual([
      { numeroChamado: "12345", apontamentos: 2, minutos: 360 },
      { numeroChamado: "67890", apontamentos: 1, minutos: 120 },
    ]);
  });

  it("resume minutos e apontamentos de todos os status", async () => {
    await salvarValorHora(db, "100", 1);
    const ok1 = await ap(1, "08:00", "11:00"); // 180
    const ok2 = await ap(2, "08:00", "11:00"); // 180
    const lancado = await ap(4, "08:00", "09:00"); // 60
    const erro = await ap(5, "08:00", "08:30"); // 30
    await ap(3, "08:00", "10:00"); // pendente: 120
    for (const a of [ok1, ok2]) await mudarStatus(db, a.id, "OK", null, ctx);
    await mudarStatus(db, lancado.id, "LANCADO", null, ctx);
    await mudarStatus(db, erro.id, "COM_ERRO", "Recusado", ctx);

    const r = await resumoFechamento(db, MAR);
    expect(r.porStatus).toEqual({
      PENDENTE: { minutos: 120, apontamentos: 1 },
      LANCADO: { minutos: 60, apontamentos: 1 },
      OK: { minutos: 360, apontamentos: 2 },
      COM_ERRO: { minutos: 30, apontamentos: 1 },
    });
    expect(r.minutos).toBe(360);
    expect(r.valor?.toFixed(2)).toBe("600.00");
  });

  it("zera os totais por status em mês sem apontamentos", async () => {
    const r = await resumoFechamento(db, { ano: 2027, mes: 5 });
    expect(r.porStatus).toEqual({
      PENDENTE: { minutos: 0, apontamentos: 0 },
      LANCADO: { minutos: 0, apontamentos: 0 },
      OK: { minutos: 0, apontamentos: 0 },
      COM_ERRO: { minutos: 0, apontamentos: 0 },
    });
  });

  it("agrupa apontamentos antigos sem chamado como Sem chamado", async () => {
    const a = await ap(5, "08:00", "10:00", 3, "12345"); // 120
    const legado = await db.apontamento.create({
      data: { data: dataDb(2027, 3, 6), inicioMin: 480, fimMin: 540, minutos: 60, descricao: "Antigo", status: "OK" },
    });
    expect(legado.numeroChamado).toBeNull();
    await mudarStatus(db, a.id, "OK", null, ctx);

    const r = await resumoFechamento(db, MAR);
    expect(r.porChamado).toEqual([
      { numeroChamado: "12345", apontamentos: 1, minutos: 120 },
      { numeroChamado: null, apontamentos: 1, minutos: 60 },
    ]);
  });

  it("Pendente ou Lançado bloqueiam; Com Erro fica fora do faturamento", async () => {
    await salvarValorHora(db, "100", 1);
    const a = await ap(1, "08:00", "10:00");
    const b = await ap(2, "08:00", "09:00");
    await mudarStatus(db, a.id, "LANCADO", null, ctx);
    await expect(fecharMes(db, MAR, ctx)).rejects.toThrow(/Pendente ou Lançado/);
    await mudarStatus(db, a.id, "OK", null, ctx);
    await mudarStatus(db, b.id, "COM_ERRO", "Recusado", ctx);
    const f = await fecharMes(db, MAR, ctx);
    expect(f.minutos).toBe(120);
    expect(f.valor.toFixed(2)).toBe("200.00");
  });

  it("um único faturamento por mês, garantido no banco", async () => {
    await salvarValorHora(db, "100", 1);
    await ap(1, "08:00", "10:00");
    await todosOk();
    await fecharMes(db, MAR, ctx);
    await expect(fecharMes(db, MAR, ctx)).rejects.toThrow(/já está fechado/);
    await expect(
      db.faturamento.create({ data: { ano: 2027, mes: 3, minutos: 0, valorHora: "1", valor: "0" } }),
    ).rejects.toThrow();
  });

  it("os meses fecham em ordem; mês sem apontamentos não bloqueia", async () => {
    await salvarValorHora(db, "100", 1);
    await ap(5, "08:00", "09:00", 2);
    await ap(5, "08:00", "09:00", 3);
    await todosOk(FEV);
    await todosOk(MAR);
    await expect(fecharMes(db, MAR, ctx)).rejects.toThrow(/02\/2027/);
    await fecharMes(db, FEV, ctx); // janeiro não tem apontamentos
    await fecharMes(db, MAR, ctx);
  });

  it("mês fechado é somente leitura", async () => {
    await salvarValorHora(db, "100", 1);
    const a = await ap(1, "08:00", "10:00");
    await todosOk();
    await fecharMes(db, MAR, ctx);
    await expect(ap(20, "08:00", "09:00")).rejects.toThrow(/fechado/);
    await expect(
      editarApontamento(db, a.id, { numeroChamado: "12345", data: a.data, inicio: "08:00", fim: "11:00", descricao: "x" }, ctx),
    ).rejects.toThrow(/fechado/);
    await expect(excluirApontamento(db, a.id)).rejects.toThrow(/fechado/);
    await expect(mudarStatus(db, a.id, "COM_ERRO", null, ctx)).rejects.toThrow(/fechado/);
  });
});

describe("cancelamento do fechamento", () => {
  it("cancela antes da nota e reabre o mês; recusa depois da nota", async () => {
    await salvarValorHora(db, "100", 1);
    const a = await ap(1, "08:00", "10:00");
    await todosOk();
    const f = await fecharMes(db, MAR, ctx);
    await cancelarFechamento(db, MAR);
    expect(await db.faturamento.count()).toBe(0);
    await editarApontamento(db, a.id, { numeroChamado: "12345", data: a.data, inicio: "08:00", fim: "11:00", descricao: "x" }, ctx);
    const f2 = await fecharMes(db, MAR, ctx);
    expect(f2.id).not.toBe(f.id);
    await db.notaFiscal.create({ data: { faturamentoId: f2.id, numero: "123", dataEmissao: dataDb(2027, 4, 3) } });
    await expect(cancelarFechamento(db, MAR)).rejects.toThrow(/nota fiscal/);
  });

  it("só cancela o último mês fechado", async () => {
    await salvarValorHora(db, "100", 1);
    await ap(5, "08:00", "09:00", 2);
    await ap(5, "08:00", "09:00", 3);
    await todosOk(FEV);
    await todosOk(MAR);
    await fecharMes(db, FEV, ctx);
    await fecharMes(db, MAR, ctx);
    await expect(cancelarFechamento(db, FEV)).rejects.toThrow(/último mês fechado/);
    await cancelarFechamento(db, MAR);
    await cancelarFechamento(db, FEV);
  });
});
