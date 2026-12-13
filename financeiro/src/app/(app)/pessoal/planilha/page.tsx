import type { Metadata } from "next";
import Link from "next/link";
import { SeletorAno } from "@/components/seletor-mes";
import { Button, Card, CardTitle, Label, PageTitle, Select } from "@/components/ui";
import { getDb } from "@/lib/db";
import { hoje, MESES_CURTOS, nomeMes } from "@/lib/datas";
import { type Decimal, formatarBRL } from "@/lib/dinheiro";
import { exigir } from "@/lib/sessao";
import { cn } from "@/lib/utils";
import { percentual, planilhaDoAno } from "@/modulos/financas-pessoais/servico";

export const metadata: Metadata = { title: "Anual" };

type Planilha = Awaited<ReturnType<typeof planilhaDoAno>>;
type Linha = Planilha["despesas"][number];
type Celula = Linha["celulas"][number];

/** Célula da visão anual: valor formatado e indicador de status, sem edição. */
function Valor({ c, despesa }: { c: Celula; despesa: boolean }) {
  const cor = c.pago ? "border-l-success" : c.vencido ? "border-l-destructive" : "border-l-transparent";
  return (
    <div
      className={cn(
        "tabular border-l-2 px-1 py-1 text-right",
        despesa && c.valor && cor,
        c.vencido && "text-destructive",
      )}
      title={c.pago ? "Pago" : c.vencido ? "Vencido" : c.doPadrao ? "Valor do compromisso" : undefined}
    >
      {c.visivel && c.valor ? formatarBRL(c.valor) : "—"}
      {despesa && c.valor && (
        <span className="sr-only">{c.pago ? " pago" : c.vencido ? " vencido" : " pendente"}</span>
      )}
    </div>
  );
}

function Grupo({
  titulo,
  linhas,
  total,
  mesSel,
}: {
  titulo: string;
  linhas: Linha[];
  total: Decimal[];
  mesSel: number;
}) {
  const despesa = titulo === "Despesas";
  return (
    <>
      <tr className="bg-muted/60">
        <td colSpan={15} className="px-2 py-1.5 text-xs font-semibold uppercase">
          <span className="sticky left-2">{titulo}</span>
        </td>
      </tr>
      {linhas.map((l) => (
        <tr key={l.id} className="border-b">
          <td className="sticky left-0 z-10 w-6 bg-background" />
          <td className="sticky left-6 z-10 max-w-48 bg-background px-2 py-1">
            <div className="truncate font-medium" title={l.descricao}>
              {l.descricao}
            </div>
            <div className="flex items-center gap-1 truncate text-xs text-muted-foreground">
              <span className="truncate">{l.tipoOrigem}</span>
              {l.sistema && <span className="shrink-0 rounded bg-muted px-1 text-[10px] uppercase">PJ</span>}
              {l.encerradaAno != null && <span className="shrink-0 rounded bg-muted px-1 text-[10px]">encerrada</span>}
            </div>
          </td>
          <td className="tabular w-16 min-w-16 whitespace-nowrap px-1 text-right text-xs text-muted-foreground">
            {despesa ? percentual(l.celulas[mesSel - 1].valor, total[mesSel - 1]) : ""}
          </td>
          {l.celulas.map((c, i) => (
            <td key={i} className={cn("min-w-24 px-0.5", i + 1 === mesSel && "bg-primary/5")}>
              <Valor c={c} despesa={despesa} />
            </td>
          ))}
        </tr>
      ))}
      <tr className="border-b font-semibold">
        <td className="sticky left-0 z-10 bg-background" />
        <td className="sticky left-6 z-10 bg-background px-2 py-1">Total de {titulo.toLowerCase()}</td>
        <td />
        {total.map((t, i) => (
          <td key={i} className="tabular px-1 text-right">
            {formatarBRL(t)}
          </td>
        ))}
      </tr>
    </>
  );
}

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
    <div className="grid grid-cols-1 gap-4">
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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <form method="get" className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="ano" value={ano} />
          <Label className="w-44 text-xs font-medium">
            Mês de referência
            <Select name="m" defaultValue={String(mesSel)} className="h-8">
              {MESES_CURTOS.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m[0].toUpperCase() + m.slice(1)}
                </option>
              ))}
            </Select>
          </Label>
          <Button type="submit" variant="outline" size="sm">
            Aplicar
          </Button>
        </form>
        <p className="text-sm text-muted-foreground">
          Saldo anterior a janeiro: <strong className="tabular">{formatarBRL(p.saldoInicial)}</strong>.
        </p>
      </div>

      <Mes p={p} mesSel={mesSel} />

      <Card className="hidden overflow-x-auto p-0 md:block">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b text-xs text-muted-foreground">
              <th className="sticky left-0 z-10 w-6 bg-card" />
              <th className="sticky left-6 z-10 bg-card px-2 py-2 text-left">Linha</th>
              <th className="w-16 min-w-16 whitespace-nowrap px-1 text-right" title="Percentual do mês de referência">
                % {MESES_CURTOS[mesSel - 1]}
              </th>
              {MESES_CURTOS.map((m, i) => (
                <th key={m} className={cn("px-1 py-2 text-right uppercase", i + 1 === mesSel && "bg-primary/5")}>
                  <Link
                    href={`/pessoal/planilha?ano=${ano}&m=${i + 1}`}
                    className="hover:underline"
                    title="Selecionar mês de referência"
                  >
                    {m}
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <Grupo titulo="Despesas" linhas={p.despesas} total={p.totalDespesas} mesSel={mesSel} />
            <Grupo titulo="Receitas" linhas={p.receitas} total={p.totalReceitas} mesSel={mesSel} />
            <tr className="border-b font-semibold">
              <td className="sticky left-0 z-10 bg-background" />
              <td className="sticky left-6 z-10 bg-background px-2 py-1">Resultado</td>
              <td />
              {p.resultado.map((r, i) => (
                <td key={i} className={cn("tabular px-1 text-right", r.isNegative() && "text-destructive")}>
                  {formatarBRL(r)}
                </td>
              ))}
            </tr>
            <tr className="font-semibold">
              <td className="sticky left-0 z-10 bg-background" />
              <td className="sticky left-6 z-10 bg-background px-2 py-1">Saldo acumulado</td>
              <td />
              {p.saldoAcumulado.map((r, i) => (
                <td key={i} className={cn("tabular px-1 py-1 text-right", r.isNegative() && "text-destructive")}>
                  {formatarBRL(r)}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </Card>
    </div>
  );
}
