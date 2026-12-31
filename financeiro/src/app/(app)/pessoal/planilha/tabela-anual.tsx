import Link from "next/link";
import { Card } from "@/components/ui";
import { MESES_CURTOS } from "@/lib/datas";
import { type Decimal, formatarBRL, formatarMilhar } from "@/lib/dinheiro";
import { cn } from "@/lib/utils";
import { percentual, type planilhaDoAno } from "@/modulos/financas-pessoais/servico";

export type Planilha = Awaited<ReturnType<typeof planilhaDoAno>>;
export type Linha = Planilha["despesas"][number];
type Celula = Linha["celulas"][number];

/** Traço discreto no lugar de zeros e meses sem valor. */
function Traco({ leitura }: { leitura: string }) {
  return (
    <>
      <span aria-hidden className="font-normal text-muted-foreground/60">
        –
      </span>
      <span className="sr-only">{leitura}</span>
    </>
  );
}

/** Célula da visão anual: valor formatado e indicador de status, sem edição. */
export function Valor({ c, despesa, simbolo = true }: { c: Celula; despesa: boolean; simbolo?: boolean }) {
  const cor = c.pago ? "border-l-success" : c.vencido ? "border-l-destructive" : "border-l-transparent";
  return (
    <div
      className={cn(
        "tabular whitespace-nowrap border-l-2 border-l-transparent px-1 py-1 text-right",
        despesa && c.valor && cor,
        c.vencido && "text-destructive",
      )}
      title={c.pago ? "Pago" : c.vencido ? "Vencido" : c.doPadrao ? "Valor do compromisso" : undefined}
    >
      {c.visivel && c.valor && !c.valor.isZero() ? (
        (simbolo ? formatarBRL : formatarMilhar)(c.valor)
      ) : (
        <Traco leitura={c.visivel && c.valor ? "0,00" : "sem valor"} />
      )}
      {despesa && c.valor && (
        <span className="sr-only">{c.pago ? " pago" : c.vencido ? " vencido" : " pendente"}</span>
      )}
    </div>
  );
}

function Total({ v, sinal }: { v: Decimal; sinal?: boolean }) {
  if (v.isZero()) return <Traco leitura="0,00" />;
  return <span className={cn(sinal && v.isNegative() && "text-destructive")}>{formatarMilhar(v)}</span>;
}

// A coluna do nome fica fixa na rolagem lateral; por isso o fundo dela é opaco e
// acompanha o da linha, inclusive sob o mouse.
const LINHA = "group border-b bg-card hover:bg-background";
const LINHA_GRUPO = "group border-b bg-muted";
const NOME = "sticky left-0 z-10 px-3 text-left";
const NOME_LINHA = `${NOME} bg-card group-hover:bg-background`;
const mesCn = (sel: boolean) => cn("min-w-20 px-0.5", sel && "bg-primary/10");
const ANO = "min-w-24 border-l px-3 text-right";

/** Linha só de totais: grupos, resultado e saldo acumulado. */
function LinhaTotais({
  titulo,
  valores,
  ano,
  mesSel,
  sinal,
  grupo,
  className,
}: {
  titulo: string;
  valores: Decimal[];
  ano?: Decimal;
  mesSel: number;
  sinal?: boolean;
  grupo?: boolean;
  className?: string;
}) {
  return (
    <tr className={cn(grupo ? LINHA_GRUPO : LINHA, "font-semibold", className)}>
      <th
        scope="row"
        className={cn(grupo ? `${NOME} bg-muted` : NOME_LINHA, "whitespace-nowrap py-2 font-semibold")}
      >
        {titulo}
      </th>
      {valores.map((v, i) => (
        <td key={i} className={mesCn(i + 1 === mesSel)}>
          <div className="tabular whitespace-nowrap px-1 text-right">
            <Total v={v} sinal={sinal} />
          </div>
        </td>
      ))}
      <td className={cn("tabular whitespace-nowrap", ANO)}>{ano && <Total v={ano} sinal={sinal} />}</td>
    </tr>
  );
}

function Linhas({ linhas, total, mesSel }: { linhas: Linha[]; total?: Decimal; mesSel: number }) {
  return linhas.map((l) => {
    const pct = total && percentual(l.celulas[mesSel - 1].valor, total);
    return (
      <tr key={l.id} className={LINHA}>
        <th scope="row" className={cn(NOME_LINHA, "max-w-48 py-1.5 font-normal")}>
          <div className="truncate font-medium" title={l.descricao}>
            {l.descricao}
          </div>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            {l.tipoOrigem && <span className="truncate">{l.tipoOrigem}</span>}
            {pct && (
              <span className="tabular shrink-0" title={`${pct} das despesas de ${MESES_CURTOS[mesSel - 1]}`}>
                {l.tipoOrigem && "· "}
                {pct}
              </span>
            )}
            {l.sistema && <span className="shrink-0 rounded bg-muted px-1 text-[10px] uppercase">Sistema</span>}
            {l.encerradaAno != null && <span className="shrink-0 rounded bg-muted px-1 text-[10px]">encerrada</span>}
          </div>
        </th>
        {l.celulas.map((c, i) => (
          <td key={i} className={mesCn(i + 1 === mesSel)}>
            <Valor c={c} despesa={total !== undefined} simbolo={false} />
          </td>
        ))}
        <td className={cn("tabular whitespace-nowrap font-medium", ANO)}>
          <Total v={l.totalAno} />
        </td>
      </tr>
    );
  });
}

/** Grade dos 12 meses (telas médias e largas), somente leitura. */
export function TabelaAnual({ p, mesSel }: { p: Planilha; mesSel: number }) {
  return (
    <Card className="hidden overflow-x-auto p-0 md:block">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b text-xs text-muted-foreground">
            <th scope="col" className={cn(NOME, "whitespace-nowrap bg-card py-2 font-normal")}>
              Valores em R$ · % de {MESES_CURTOS[mesSel - 1]}
            </th>
            {MESES_CURTOS.map((m, i) => {
              const sel = i + 1 === mesSel;
              return (
                <th key={m} scope="col" className={cn(mesCn(sel), "py-1.5 text-right")}>
                  <Link
                    href={`/pessoal/planilha?ano=${p.ano}&m=${i + 1}`}
                    aria-current={sel ? "true" : undefined}
                    className={cn(
                      "inline-block rounded px-1.5 py-1 uppercase",
                      sel ? "bg-button text-button-foreground" : "hover:bg-muted hover:text-foreground",
                    )}
                    title="Usar como mês de referência"
                    scroll={false}
                  >
                    {m}
                  </Link>
                </th>
              );
            })}
            <th scope="col" className={cn("whitespace-nowrap font-semibold", ANO)}>
              Total do ano
            </th>
          </tr>
        </thead>
        <tbody>
          <LinhaTotais grupo titulo="Despesas" valores={p.totalDespesas} ano={p.totalAno.despesas} mesSel={mesSel} />
          <Linhas linhas={p.despesas} total={p.totalDespesas[mesSel - 1]} mesSel={mesSel} />
          <LinhaTotais grupo titulo="Receitas" valores={p.totalReceitas} ano={p.totalAno.receitas} mesSel={mesSel} />
          <Linhas linhas={p.receitas} mesSel={mesSel} />
          <LinhaTotais
            titulo="Resultado"
            valores={p.resultado}
            ano={p.totalAno.resultado}
            mesSel={mesSel}
            sinal
            className="border-t-2 border-t-primary"
          />
          <LinhaTotais titulo="Saldo acumulado" valores={p.saldoAcumulado} mesSel={mesSel} sinal className="border-b-0" />
        </tbody>
      </table>
    </Card>
  );
}
