import { ArrowDown, ArrowUp } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FormAcao } from "@/components/form-acao";
import { SeletorAno } from "@/components/seletor-mes";
import { Button, Card, CardTitle, Input, Label, PageTitle, Select } from "@/components/ui";
import { getDb } from "@/lib/db";
import { compararMes, hoje, MESES_CURTOS, nomeMes, somarMeses, type AnoMes } from "@/lib/datas";
import { type Decimal, formatarBRL, formatarNumero } from "@/lib/dinheiro";
import { exigir } from "@/lib/sessao";
import { cn } from "@/lib/utils";
import { percentual, planilhaDoAno } from "@/modulos/financas-pessoais/servico";
import {
  acaoCriarLinha,
  acaoEditarLinha,
  acaoEncerrarLinha,
  acaoExcluirLinha,
  acaoMoverLinha,
  acaoPago,
  acaoReabrirLinha,
  acaoValor,
} from "../acoes";
import { Celula, type DadosCelula } from "../celula";

export const metadata: Metadata = { title: "Anual" };

type Planilha = Awaited<ReturnType<typeof planilhaDoAno>>;
type Linha = Planilha["despesas"][number];

const fmt = (v: Decimal | null) => (v ? formatarBRL(v) : "");

function dadosCelula(l: Linha, ano: number, i: number): DadosCelula {
  const c = l.celulas[i];
  return {
    linhaId: l.id,
    ano,
    mes: i + 1,
    texto: c.valor ? formatarNumero(c.valor) : "",
    exibicao: c.visivel ? fmt(c.valor) : "",
    editavel: c.editavel,
    despesa: l.grupo === "DESPESA",
    pago: c.pago,
    vencido: c.vencido,
    doPadrao: c.doPadrao,
    dica: l.sistema ? "Valor vindo de Finanças PJ (transferências para o pessoal). Corrija na PJ." : undefined,
  };
}

/** Meses editáveis visíveis para encerrar a linha (do início da janela até dezembro do ano exibido + 1). */
function opcoesEncerrar(inicio: AnoMes, ano: number) {
  const fim = { ano: Math.max(ano, inicio.ano) + 1, mes: 12 };
  const r: AnoMes[] = [];
  for (let m = inicio; compararMes(m, fim) <= 0 && r.length < 24; m = somarMeses(m, 1)) r.push(m);
  return r;
}

function MenuLinha({ l, p }: { l: Linha; p: Planilha }) {
  if (l.sistema) {
    return <span className="text-xs text-muted-foreground" title="Linha mantida pelo sistema">PJ</span>;
  }
  const encerrada = l.encerradaAno != null;
  return (
    <details className="relative">
      <summary className="cursor-pointer list-none px-1 text-muted-foreground hover:text-foreground" aria-label={`Opções de ${l.descricao}`}>
        ⋯
      </summary>
      <div className="absolute left-0 z-20 mt-1 grid w-72 gap-3 rounded-lg border bg-card p-3 shadow-lg">
        <div className="flex gap-1">
          <FormAcao action={acaoMoverLinha} inline>
            <input type="hidden" name="id" value={l.id} />
            <input type="hidden" name="direcao" value="cima" />
            <Button size="sm" variant="outline" type="submit" aria-label="Mover para cima">
              <ArrowUp className="h-3 w-3" />
            </Button>
          </FormAcao>
          <FormAcao action={acaoMoverLinha} inline>
            <input type="hidden" name="id" value={l.id} />
            <input type="hidden" name="direcao" value="baixo" />
            <Button size="sm" variant="outline" type="submit" aria-label="Mover para baixo">
              <ArrowDown className="h-3 w-3" />
            </Button>
          </FormAcao>
        </div>
        <FormAcao action={acaoEditarLinha}>
          <input type="hidden" name="id" value={l.id} />
          <Input name="tipoOrigem" defaultValue={l.tipoOrigem} placeholder="Tipo/Origem" />
          <Input name="descricao" defaultValue={l.descricao} placeholder="Descrição" required />
          {l.grupo === "DESPESA" && (
            <Input name="diaVencimento" type="number" min={0} max={31} defaultValue={l.diaVencimento ?? ""} placeholder={`Dia de vencimento (padrão ${p.diaVencimentoPadrao})`} />
          )}
          {!encerrada && (
            <Input name="valorPadrao" defaultValue={l.valorPadrao ? formatarNumero(l.valorPadrao) : ""} placeholder="Valor padrão (meses futuros vazios)" inputMode="decimal" />
          )}
          <Button size="sm" type="submit">
            Salvar
          </Button>
        </FormAcao>
        {encerrada ? (
          <FormAcao action={acaoReabrirLinha}>
            <input type="hidden" name="id" value={l.id} />
            <p className="text-xs">Encerrada a partir de {nomeMes({ ano: l.encerradaAno!, mes: l.encerradaMes! })}.</p>
            <Button size="sm" variant="outline" type="submit">
              Reabrir linha
            </Button>
          </FormAcao>
        ) : (
          <FormAcao action={acaoEncerrarLinha} confirmar="Encerrar a linha? Os valores a partir do mês escolhido serão apagados.">
            <input type="hidden" name="id" value={l.id} />
            <Label className="text-xs">
              Encerrar a partir de
              <Select name="aPartirDe" className="h-8">
                {opcoesEncerrar(p.inicioJanela, p.ano).map((m) => (
                  <option key={`${m.ano}-${m.mes}`} value={`${m.ano}-${m.mes}`}>
                    {nomeMes(m)}
                  </option>
                ))}
              </Select>
            </Label>
            <Button size="sm" variant="outline" type="submit">
              Encerrar
            </Button>
          </FormAcao>
        )}
        <FormAcao action={acaoExcluirLinha} confirmar={`Excluir a linha "${l.descricao}" e todos os valores?`}>
          <input type="hidden" name="id" value={l.id} />
          <Button size="sm" variant="ghost" type="submit" className="text-destructive">
            Excluir linha
          </Button>
        </FormAcao>
      </div>
    </details>
  );
}

function Grupo({ titulo, linhas, total, p, mesSel }: { titulo: string; linhas: Linha[]; total: Decimal[]; p: Planilha; mesSel: number }) {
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
          <td className="sticky left-0 z-10 bg-background px-1">
            <MenuLinha l={l} p={p} />
          </td>
          <td className="sticky left-6 z-10 max-w-48 bg-background px-2 py-1">
            <div className="truncate font-medium" title={l.descricao}>
              {l.descricao}
            </div>
            <div className="truncate text-xs text-muted-foreground">{l.tipoOrigem}</div>
          </td>
          <td className="tabular px-1 text-right text-xs text-muted-foreground">
            {despesa ? percentual(l.celulas[mesSel - 1].valor, total[mesSel - 1]) : ""}
          </td>
          {l.celulas.map((_, i) => (
            <td key={i} className={cn("min-w-24 px-0.5", i + 1 === mesSel && "bg-primary/5")}>
              <Celula key={`${l.id}-${i}-${l.celulas[i].valor?.toString()}-${l.celulas[i].pago}`} d={dadosCelula(l, p.ano, i)} salvar={acaoValor} marcar={acaoPago} />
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

/** Visão de um mês por vez (celular). */
function Mes({ p, mesSel }: { p: Planilha; mesSel: number }) {
  const i = mesSel - 1;
  const bloco = (titulo: string, linhas: Linha[], total: Decimal) => (
    <Card className="p-2">
      <CardTitle className="mb-1 px-1 text-sm uppercase">{titulo}</CardTitle>
      {linhas
        .filter((l) => l.celulas[i].visivel || l.celulas[i].valor)
        .map((l) => (
          <div key={l.id} className="flex items-center gap-2 border-b py-1">
            <MenuLinha l={l} p={p} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{l.descricao}</div>
              <div className="truncate text-xs text-muted-foreground">
                {l.tipoOrigem}
                {l.grupo === "DESPESA" && l.celulas[i].valor && ` · ${percentual(l.celulas[i].valor, p.totalDespesas[i])}`}
              </div>
            </div>
            <div className="w-32">
              <Celula key={`${l.id}-${i}-${l.celulas[i].valor?.toString()}-${l.celulas[i].pago}`} d={dadosCelula(l, p.ano, i)} salvar={acaoValor} marcar={acaoPago} />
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
        <Link href={`/pessoal/planilha?ano=${mesSel === 1 ? p.ano - 1 : p.ano}&m=${mesSel === 1 ? 12 : mesSel - 1}`} className="rounded-md border px-3 py-1.5 text-sm">
          ‹
        </Link>
        <span className="font-medium inline-block first-letter:uppercase">{nomeMes({ ano: p.ano, mes: mesSel })}</span>
        <Link href={`/pessoal/planilha?ano=${mesSel === 12 ? p.ano + 1 : p.ano}&m=${mesSel === 12 ? 1 : mesSel + 1}`} className="rounded-md border px-3 py-1.5 text-sm">
          ›
        </Link>
      </div>
      {bloco("Despesas", p.despesas, p.totalDespesas[i])}
      {bloco("Receitas", p.receitas, p.totalReceitas[i])}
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
  const mesSel = Number.isInteger(mNum) && mNum >= 1 && mNum <= 12 ? mNum : ano === h.ano ? h.mes : 1;
  const p = await planilhaDoAno(getDb(), ano, { usuarioId: u.id, agora });

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PageTitle>Anual</PageTitle>
        <SeletorAno ano={ano} base="/pessoal/planilha" />
      </div>
      <p className="text-sm text-muted-foreground">
        Visão do ano inteiro. Para o trabalho diário de despesas e pagamentos, use{" "}
        <Link href={`/pessoal/despesas?ano=${ano}&mes=${mesSel}`} className="text-primary hover:underline">
          Mês
        </Link>
        .
      </p>
      <p className="text-sm text-muted-foreground">
        Editáveis: {nomeMes(p.inicioJanela)} em diante. Valores em itálico vieram do valor padrão. Saldo anterior a janeiro:{" "}
        <strong className="tabular">{formatarBRL(p.saldoInicial)}</strong>. Percentuais referentes a{" "}
        <span className="inline-block first-letter:uppercase">{MESES_CURTOS[mesSel - 1]}</span>.
      </p>

      <Mes p={p} mesSel={mesSel} />

      <Card className="hidden overflow-x-auto p-0 md:block">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b text-xs text-muted-foreground">
              <th className="sticky left-0 z-10 w-6 bg-card" />
              <th className="sticky left-6 z-10 bg-card px-2 py-2 text-left">Linha</th>
              <th className="px-1 text-right">%</th>
              {MESES_CURTOS.map((m, i) => (
                <th key={m} className={cn("px-1 py-2 text-right uppercase", i + 1 === mesSel && "bg-primary/5")}>
                  <Link href={`/pessoal/planilha?ano=${ano}&m=${i + 1}`} className="hover:underline" title="Selecionar mês para os percentuais">
                    {m}
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <Grupo titulo="Despesas" linhas={p.despesas} total={p.totalDespesas} p={p} mesSel={mesSel} />
            <Grupo titulo="Receitas" linhas={p.receitas} total={p.totalReceitas} p={p} mesSel={mesSel} />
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

      <Card>
        <CardTitle>Nova linha</CardTitle>
        <FormAcao action={acaoCriarLinha} limpar>
          <div className="grid gap-3 sm:grid-cols-4 sm:items-end">
            <Label>
              Grupo
              <Select name="grupo" defaultValue="DESPESA">
                <option value="DESPESA">Despesa</option>
                <option value="RECEITA">Receita</option>
              </Select>
            </Label>
            <Label>
              Tipo/Origem
              <Input name="tipoOrigem" placeholder="Ex.: Casa" />
            </Label>
            <Label>
              Descrição
              <Input name="descricao" placeholder="Ex.: Aluguel" required />
            </Label>
            <Label>
              Dia de vencimento (opcional)
              <Input name="diaVencimento" type="number" min={0} max={31} placeholder={`Padrão: ${p.diaVencimentoPadrao}`} />
            </Label>
          </div>
          <Button type="submit" className="justify-self-start">
            Adicionar linha
          </Button>
        </FormAcao>
      </Card>
    </div>
  );
}
