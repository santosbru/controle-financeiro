import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, CardTitle, PageTitle } from "@/components/ui";
import { getDb } from "@/lib/db";
import { formatarData, nomeMes } from "@/lib/datas";
import { formatarBRL } from "@/lib/dinheiro";
import { exigir } from "@/lib/sessao";
import { painelPessoal } from "@/modulos/financas-pessoais/servico";

export const metadata: Metadata = { title: "Painel" };

const STATUS = {
  PAGO: ["Pago", "success"],
  PENDENTE: ["Pendente", "warning"],
  VENCIDO: ["Vencido", "destructive"],
} as const;

export default async function PainelPessoal() {
  const u = await exigir("financas-pessoais");
  const agora = new Date();
  const p = await painelPessoal(getDb(), { usuarioId: u.id, agora });
  const mes = nomeMes(p.mes);
  const contas = p.contas.filter((c) => c.ativa);
  const contasVisiveis = contas.slice(0, 5);
  const linkMes = `/pessoal/despesas?ano=${p.mes.ano}&mes=${p.mes.mes}`;

  return (
    <div className="grid grid-cols-1 gap-4">
      <PageTitle>Painel</PageTitle>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <div className="text-sm text-muted-foreground">Despesas de {mes}</div>
          <div className="tabular text-2xl font-semibold">{formatarBRL(p.totalDespesas)}</div>
        </Card>
        <Card>
          <div className="text-sm text-muted-foreground">Receitas de {mes}</div>
          <div className="tabular text-2xl font-semibold">{formatarBRL(p.totalReceitas)}</div>
        </Card>
        <Card>
          <div className="text-sm text-muted-foreground">Resultado de {mes}</div>
          <div className="tabular text-2xl font-semibold">{formatarBRL(p.resultado)}</div>
        </Card>
        <Card>
          <div className="text-sm text-muted-foreground">Saldo acumulado (projeção)</div>
          <div className="tabular text-2xl font-semibold">{formatarBRL(p.saldoAcumulado)}</div>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="md:col-span-2">
          <CardTitle>Despesas vencidas ou vencendo em até 5 dias</CardTitle>
          {p.alertas.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma despesa vencida ou próxima do vencimento.</p>}
          <ul className="grid gap-1 text-sm">
            {p.alertas.map((d) => (
              <li key={d.linhaId} className="flex flex-wrap items-center justify-between gap-2">
                <Link href={linkMes} className="hover:underline">
                  {d.descricao} · vence {d.vencimento ? formatarData(d.vencimento) : "—"}
                </Link>
                <span className="flex items-center gap-2">
                  <Badge variant={STATUS[d.status][1]}>{STATUS[d.status][0]}</Badge>
                  <span className="tabular">{formatarBRL(d.valor)}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardTitle>Guardado nas Contas</CardTitle>
          <div className="tabular text-2xl font-semibold">{formatarBRL(p.totalNasContas)}</div>
          {contas.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma Conta ativa cadastrada.</p>}
          <ul className="grid gap-1 text-sm">
            {contasVisiveis.map((c) => (
              <li key={c.id} className="flex justify-between gap-2">
                <Link href="/pessoal/contas" className="hover:underline">
                  {c.nome}
                </Link>
                <span className="tabular">{formatarBRL(c.saldo)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <Link href="/pessoal/contas" className="text-primary hover:underline">
              Gerenciar Contas
            </Link>
            {contas.length > contasVisiveis.length && (
              <Link href="/pessoal/contas" className="text-primary hover:underline">
                Ver todas ({contas.length})
              </Link>
            )}
          </div>
        </Card>

        <Card>
          <CardTitle>Despesas de {mes}</CardTitle>
          <div className="grid gap-2 text-sm">
            <div className="flex justify-between">
              <span>Pagas</span>
              <span className="tabular font-semibold">{formatarBRL(p.pagas)}</span>
            </div>
            <div className="flex justify-between">
              <span>Pendentes ({p.quantidadePendentes})</span>
              <span className="tabular font-semibold">{formatarBRL(p.pendentes)}</span>
            </div>
          </div>
          <Link href={linkMes} className="mt-3 inline-block text-sm text-primary hover:underline">
            Ver Mês
          </Link>
        </Card>
      </div>
    </div>
  );
}
