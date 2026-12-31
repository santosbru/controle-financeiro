import type { Metadata } from "next";
import Link from "next/link";
import { SeletorAno } from "@/components/seletor-mes";
import { Card, CardTitle, PageTitle } from "@/components/ui";
import { getDb } from "@/lib/db";
import { hoje, nomeMes } from "@/lib/datas";
import { type Decimal, formatarBRL } from "@/lib/dinheiro";
import { exigir } from "@/lib/sessao";
import { percentual, planilhaDoAno } from "@/modulos/financas-pessoais/servico";
import { type Linha, type Planilha, TabelaAnual, Valor } from "./tabela-anual";

export const metadata: Metadata = { title: "Anual" };

/** Visão de um mês por vez (celular), somente leitura. */
function Mes({ p, mesSel }: { p: Planilha; mesSel: number }) {
  const i = mesSel - 1;
  const bloco = (titulo: string, linhas: Linha[], total: Decimal, despesa: boolean) => (
    <Card className="p-2">
      <CardTitle className="mb-1 px-1 text-sm uppercase">{titulo}</CardTitle>
      {linhas
        .filter((l) => l.celulas[i].visivel || l.celulas[i].valor)
        .map((l) => (
          <div key={l.id} className="flex items-center gap-2 border-b py-1">
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{l.descricao}</div>
              <div className="truncate text-xs text-muted-foreground">
                {l.tipoOrigem || "—"}
                {despesa && l.celulas[i].valor && ` · ${percentual(l.celulas[i].valor, p.totalDespesas[i])}`}
              </div>
            </div>
            <div className="w-32">
              <Valor c={l.celulas[i]} despesa={despesa} />
            </div>
          </div>
        ))}
      <div className="flex justify-between px-1 pt-1 text-sm font-semibold">
        <span>Total</span>
        <span className="tabular">{formatarBRL(total)}</span>
      </div>
    </Card>
  );
  return (
    <div className="grid gap-3 md:hidden">
      <div className="flex items-center justify-between">
        <Link
          href={`/pessoal/planilha?ano=${mesSel === 1 ? p.ano - 1 : p.ano}&m=${mesSel === 1 ? 12 : mesSel - 1}`}
          className="rounded-md border px-3 py-1.5 text-sm"
          aria-label="Mês anterior"
        >
          ‹
        </Link>
        <span className="inline-block font-medium first-letter:uppercase">{nomeMes({ ano: p.ano, mes: mesSel })}</span>
        <Link
          href={`/pessoal/planilha?ano=${mesSel === 12 ? p.ano + 1 : p.ano}&m=${mesSel === 12 ? 1 : mesSel + 1}`}
          className="rounded-md border px-3 py-1.5 text-sm"
          aria-label="Próximo mês"
        >
          ›
        </Link>
      </div>
      {bloco("Despesas", p.despesas, p.totalDespesas[i], true)}
      {bloco("Receitas", p.receitas, p.totalReceitas[i], false)}
      <Card className="grid gap-1 p-3 text-sm">
        <div className="flex justify-between">
          <span>Resultado</span>
          <span className="tabular font-semibold">{formatarBRL(p.resultado[i])}</span>
        </div>
        <div className="flex justify-between">
          <span>Saldo acumulado</span>
          <span className="tabular font-semibold">{formatarBRL(p.saldoAcumulado[i])}</span>
        </div>
      </Card>
    </div>
  );
}

export default async function Pessoal({ searchParams }: PageProps<"/pessoal/planilha">) {
  const u = await exigir("financas-pessoais");
  const sp = await searchParams;
  const agora = new Date();
  const h = hoje(agora);
  const anoNum = Number(sp.ano);
  const ano = Number.isInteger(anoNum) && anoNum >= 2000 && anoNum <= 2100 ? anoNum : h.ano;
  const mNum = Number(sp.m);
  const mesSel = Number.isInteger(mNum) && mNum >= 1 && mNum <= 12 ? mNum : h.mes;
  const p = await planilhaDoAno(getDb(), ano, { usuarioId: u.id, agora });

  return (
    // data-largo: o Shell amplia a largura máxima, para os 12 meses caberem em telas largas.
    <div data-largo className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PageTitle>Anual</PageTitle>
        <SeletorAno ano={ano} base="/pessoal/planilha" mes={mesSel} />
      </div>
      <p className="text-sm text-muted-foreground">
        Visão do ano inteiro, somente leitura. Para editar valores, pagamentos, recorrências e parcelamentos, use o{" "}
        <Link href={`/pessoal/despesas?ano=${ano}&mes=${mesSel}`} className="text-primary hover:underline">
          Mês
        </Link>
        .
      </p>
      <p className="text-right text-sm text-muted-foreground">
        Saldo anterior a janeiro: <strong className="tabular">{formatarBRL(p.saldoInicial)}</strong>.
      </p>

      <Mes p={p} mesSel={mesSel} />

      <TabelaAnual p={p} mesSel={mesSel} />
    </div>
  );
}
