import { describe, expect, it } from "vitest";
import { arred2, dec, formatarBRL, lerValor } from "@/lib/dinheiro";
import { diaNoMes, hoje, somarMeses } from "@/lib/datas";
import { formatarDuracao, lerHora } from "@/lib/horas";
import { emSP } from "./helpers";

describe("dinheiro", () => {
  it("arredonda half-up em 2 casas", () => {
    expect(arred2("1583.335").toFixed(2)).toBe("1583.34");
    expect(arred2("1583.334").toFixed(2)).toBe("1583.33");
    expect(arred2(dec(1000).times(95).div(60)).toFixed(2)).toBe("1583.33");
    expect(arred2("0.005").toFixed(2)).toBe("0.01");
  });

  it("lê valores no formato brasileiro", () => {
    expect(lerValor("1.234,56").toFixed(2)).toBe("1234.56");
    expect(lerValor("R$ 95").toFixed(2)).toBe("95.00");
    expect(() => lerValor("1,234")).toThrow(/duas casas/);
    expect(() => lerValor("abc")).toThrow(/inválido/);
  });

  it("formata em reais", () => {
    expect(formatarBRL("1583.33").replace(/\s/g, " ")).toBe("R$ 1.583,33");
  });
});

describe("horas", () => {
  it("lê horários e aceita 24:00", () => {
    expect(lerHora("08:00")).toBe(480);
    expect(lerHora("24:00")).toBe(1440);
    expect(() => lerHora("24:01")).toThrow();
    expect(() => lerHora("12:60")).toThrow();
  });

  it("formata duração como 8h30", () => {
    expect(formatarDuracao(510)).toBe("8h30");
    expect(formatarDuracao(270)).toBe("4h30");
    expect(formatarDuracao(480)).toBe("8h");
  });
});

describe("datas no fuso de São Paulo", () => {
  it("22:00 de 31/03 em SP ainda é março (01:00 de 01/04 em UTC)", () => {
    const instante = new Date("2027-04-01T01:00:00Z");
    expect(hoje(instante)).toEqual({ ano: 2027, mes: 3, dia: 31 });
    expect(hoje(emSP("2027-03-31T22:00:00"))).toEqual({ ano: 2027, mes: 3, dia: 31 });
  });

  it("limita o dia ao último dia do mês", () => {
    expect(diaNoMes(2027, 2, 31)).toBe(28);
    expect(diaNoMes(2028, 2, 31)).toBe(29);
    expect(diaNoMes(2027, 4, 31)).toBe(30);
  });

  it("soma meses atravessando o ano", () => {
    expect(somarMeses({ ano: 2028, mes: 1 }, -1)).toEqual({ ano: 2027, mes: 12 });
    expect(somarMeses({ ano: 2027, mes: 12 }, 1)).toEqual({ ano: 2028, mes: 1 });
  });
});
