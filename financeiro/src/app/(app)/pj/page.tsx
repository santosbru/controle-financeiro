import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardTitle, PageTitle } from "@/components/ui";
import { getDb } from "@/lib/db";
import { formatarData, hoje, mesDe, nomeMes } from "@/lib/datas";
import { formatarBRL, soma } from "@/lib/dinheiro";
import { exigir } from "@/lib/sessao";
import { listarDespesasDoMes } from "@/modulos/financas-pj/despesas";
import { painelPJ } from "@/modulos/financas-pj/extrato";
import { listarFaturamentos } from "@/modulos/financas-pj/faturamento";

export const metadata: Metadata = { title: "Finanças PJ" };

export default async function PainelPJ() {
  await exigir("financas-pj");
  const db = getDb();
  const agora = new Date();
  const [p, fats, despesas] = await Promise.all([
    painelPJ(db, agora),
    listarFaturamentos(db, agora),
    listarDespesasDoMes(db, mesDe(hoje(agora)), agora),
  ]);
  const aReceber = fats.filter((f) => f.situacao !== "RECEBIDO");
  const alertas = despesas.filter((d) => d.destaque);
  const pendentes = soma(despesas.filter((d) => d.status === "PENDENTE").map((d) => d.valor));
  const pagas = soma(despesas.filter((d) => d.status === "PAGO").map((d) => d.valor));
  return (
    <div className="grid grid-cols-1 gap-4">
      <PageTitle>Finanças PJ</PageTitle>
      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <Card>
          <div className="text-sm text-muted-foreground">Saldo principal</div>
          <div className="tabular text-2xl font-semibold">{formatarBRL(p.saldoPrincipal)}</div>
        </Card>
        <Card>
          <div className="text-sm text-muted-foreground">Total em caixinhas</div>
          <div className="tabular text-2xl font-semibold">{formatarBRL(p.totalCaixinhas)}</div>
        </Card>
        <Card>
          <div className="text-sm text-muted-foreground">Receitas recebidas em {nomeMes(p.mes)}</div>
          <div className="tabular text-2xl font-semibold">{formatarBRL(p.receitasDoMes)}</div>
        </Card>
        <Card>
          <div className="text-sm text-muted-foreground">Despesas pendentes do mês</div>
          <div className="tabular text-2xl font-semibold">{formatarBRL(pendentes)}</div>
        </Card>
        <Card>
          <div className="text-sm text-muted-foreground">Despesas pagas do mês</div>
          <div className="tabular text-2xl font-semibold">{formatarBRL(pagas)}</div>
        </Card>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardTitle>Caixinhas</CardTitle>
          {p.caixinhas.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma caixinha ativa.</p>}
          <ul className="grid gap-1 text-sm">
            {p.caixinhas.map((c) => (
              <li key={c.id} className="flex justify-between">
                <span>{c.nome}</span>
                <span className="tabular">{formatarBRL(c.saldo)}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardTitle>Faturamentos a receber</CardTitle>
          {aReceber.length === 0 && <p className="text-sm text-muted-foreground">Nada a receber.</p>}
          <ul className="grid gap-1 text-sm">
            {aReceber.map((f) => (
              <li key={f.id} className="flex justify-between gap-2">
                <Link href="/pj/faturamentos" className="hover:underline">
                  {nomeMes(f)} · previsão {formatarData(f.previsao)}
                  {f.situacao === "ATRASADO" && <span className="ml-1 text-destructive">(atrasado)</span>}
                </Link>
                <span className="tabular">{formatarBRL(f.valor)}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="md:col-span-2">
          <CardTitle>Despesas vencidas ou próximas do vencimento</CardTitle>
          {alertas.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma.</p>}
          <ul className="grid gap-1 text-sm">
            {alertas.map((d) => (
              <li key={d.id} className="flex justify-between gap-2">
                <Link href="/pj/despesas" className="hover:underline">
                  {d.descricao} · vence {formatarData(d.vencimento)}
                  {d.destaque === "VENCIDA" && <span className="ml-1 text-destructive">(vencida)</span>}
                </Link>
                <span className="tabular">{formatarBRL(d.valor)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
