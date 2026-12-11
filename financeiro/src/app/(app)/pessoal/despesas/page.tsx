import type { Metadata } from "next";
import { FormAcao } from "@/components/form-acao";
import { SeletorMes } from "@/components/seletor-mes";
import { Badge, Button, Card, PageTitle, Table, Td, Th } from "@/components/ui";
import { getDb } from "@/lib/db";
import { compararMes, formatarData, hoje, lerAnoMes, mesDe, nomeMes } from "@/lib/datas";
import { formatarBRL, formatarNumero } from "@/lib/dinheiro";
import { exigir } from "@/lib/sessao";
import { despesasDoMes } from "@/modulos/financas-pessoais/servico";
import { acaoPago, acaoValor } from "../acoes";

export const metadata: Metadata = { title: "Despesas do mês" };

const STATUS = { PAGO: ["Pago", "success"], PENDENTE: ["Pendente", "warning"], VENCIDO: ["Vencido", "destructive"] } as const;

export default async function DespesasPessoais({ searchParams }: PageProps<"/pessoal/despesas">) {
  const u = await exigir("financas-pessoais");
  const sp = await searchParams;
  const agora = new Date();
  const m = lerAnoMes(sp.ano, sp.mes, mesDe(hoje(agora)));
  const agoraCtx = { usuarioId: u.id, agora };
  const lista = await despesasDoMes(getDb(), m, agoraCtx);
  const editavel = lista.some((d) => d.editavel);
  const mesFuturo = compararMes(m, mesDe(hoje(agora))) > 0;

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PageTitle>Despesas do mês</PageTitle>
        <SeletorMes m={m} base="/pessoal/despesas" />
      </div>
      <p className="text-sm text-muted-foreground">
        Somente despesas. Para criar linhas, definir valor padrão ou lançar receitas, use a{" "}
        <a href="/pessoal/planilha" className="text-primary hover:underline">
          Planilha anual
        </a>
        .
        {!editavel && " Este mês está fora da janela de edição e aparece somente para leitura."}
      </p>

      <Card className="p-0">
        <Table>
          <thead>
            <tr>
              <Th>Vencimento</Th>
              <Th>Descrição</Th>
              <Th>Tipo/Origem</Th>
              <Th>Valor</Th>
              <Th>Status</Th>
              <Th className="text-right">Ações</Th>
            </tr>
          </thead>
          <tbody>
            {lista.length === 0 && (
              <tr>
                <Td colSpan={6} className="py-6 text-center text-muted-foreground">
                  Nenhuma despesa com valor em {nomeMes(m)}.
                </Td>
              </tr>
            )}
            {lista.map((d) => {
              const podeEditar = d.editavel;
              return (
                <tr key={d.linhaId} className={d.status === "VENCIDO" ? "bg-destructive/5" : ""}>
                  <Td className="whitespace-nowrap">{formatarData(d.vencimento) || "—"}</Td>
                  <Td>
                    {d.descricao}
                    {d.doPadrao && <span className="ml-1 text-xs text-muted-foreground">(valor padrão)</span>}
                  </Td>
                  <Td className="text-muted-foreground">{d.tipoOrigem || "—"}</Td>
                  <Td className="tabular">{formatarBRL(d.valor)}</Td>
                  <Td>
                    <Badge variant={STATUS[d.status][1]}>{STATUS[d.status][0]}</Badge>
                    {d.pagoEm && <div className="text-xs text-muted-foreground">em {formatarData(d.pagoEm)}</div>}
                  </Td>
                  <Td className="text-right">
                    {podeEditar ? (
                      <div className="flex flex-wrap items-center justify-end gap-1">
                        <FormAcao action={acaoValor} inline>
                          <input type="hidden" name="linhaId" value={d.linhaId} />
                          <input type="hidden" name="ano" value={m.ano} />
                          <input type="hidden" name="mes" value={m.mes} />
                          <input
                            name="valor"
                            defaultValue={formatarNumero(d.valor)}
                            inputMode="decimal"
                            aria-label={`Valor de ${d.descricao} em ${nomeMes(m)}`}
                            className="h-8 w-28 rounded-md border bg-background px-2 text-right text-sm tabular"
                          />
                          <Button size="sm" variant="outline" type="submit">
                            Salvar
                          </Button>
                        </FormAcao>
                        <FormAcao action={acaoPago} inline>
                          <input type="hidden" name="linhaId" value={d.linhaId} />
                          <input type="hidden" name="ano" value={m.ano} />
                          <input type="hidden" name="mes" value={m.mes} />
                          <input type="hidden" name="pago" value={d.pago ? "0" : "1"} />
                          <Button size="sm" variant={d.pago ? "ghost" : "default"} type="submit">
                            {d.pago ? "Desmarcar pago" : "Marcar pago"}
                          </Button>
                        </FormAcao>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">{mesFuturo ? "Mês futuro" : "Somente leitura"}</span>
                    )}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
