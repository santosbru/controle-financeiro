import type { Metadata } from "next";
import { FormAcao } from "@/components/form-acao";
import { SeletorMes } from "@/components/seletor-mes";
import { Badge, Button, Card, CardTitle, Input, Label, PageTitle, Table, Td, Th } from "@/components/ui";
import { getDb } from "@/lib/db";
import { compararMes, dataDb, dataIso, formatarData, hoje, hojeDb, lerAnoMes, mesDe, nomeMes } from "@/lib/datas";
import { formatarBRL, formatarNumero, soma } from "@/lib/dinheiro";
import { exigir } from "@/lib/sessao";
import { gerarDespesasDoMes, listarCategorias, listarDespesasDoMes } from "@/modulos/financas-pj/despesas";
import {
  acaoCancelarDespesa,
  acaoCriarDespesa,
  acaoEditarDespesa,
  acaoExcluirDespesa,
  acaoGerarDespesas,
  acaoPagarDespesa,
  acaoReativarDespesa,
} from "../acoes";
import { SelectCategoria } from "../comum";

export const metadata: Metadata = { title: "Despesas do mês" };

const STATUS = { PENDENTE: ["Pendente", "warning"], PAGO: ["Pago", "success"], CANCELADO: ["Cancelado", "default"] } as const;

export default async function Despesas({ searchParams }: PageProps<"/pj/despesas">) {
  const u = await exigir("financas-pj");
  const sp = await searchParams;
  const agora = new Date();
  const atual = mesDe(hoje(agora));
  const m = lerAnoMes(sp.ano, sp.mes, atual);
  const db = getDb();
  // Ao abrir um mês (até o corrente), gera as ocorrências das despesas recorrentes, sem duplicar.
  if (compararMes(m, atual) <= 0) await gerarDespesasDoMes(db, m, { usuarioId: u.id, agora });
  const [lista, categorias] = await Promise.all([listarDespesasDoMes(db, m, agora), listarCategorias(db)]);
  const hojeIso = dataIso(hojeDb(agora));
  const pendente = soma(lista.filter((d) => d.status === "PENDENTE").map((d) => d.valor));
  const pago = soma(lista.filter((d) => d.status === "PAGO").map((d) => d.valor));

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PageTitle>Despesas do mês</PageTitle>
        <SeletorMes m={m} base="/pj/despesas" />
      </div>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span>
          Pendente: <strong className="tabular">{formatarBRL(pendente)}</strong>
        </span>
        <span>
          Pago: <strong className="tabular">{formatarBRL(pago)}</strong>
        </span>
        <FormAcao action={acaoGerarDespesas} inline>
          <input type="hidden" name="ano" value={m.ano} />
          <input type="hidden" name="mes" value={m.mes} />
          <Button size="sm" variant="outline" type="submit">
            Gerar despesas do mês
          </Button>
        </FormAcao>
      </div>

      <Card className="p-0">
        <Table>
          <thead>
            <tr>
              <Th>Vencimento</Th>
              <Th>Descrição</Th>
              <Th>Categoria</Th>
              <Th>Valor</Th>
              <Th>Status</Th>
              <Th className="text-right">Ações</Th>
            </tr>
          </thead>
          <tbody>
            {lista.length === 0 && (
              <tr>
                <Td colSpan={6} className="py-6 text-center text-muted-foreground">
                  Nenhuma despesa em {nomeMes(m)}.
                </Td>
              </tr>
            )}
            {lista.map((d) => (
              <tr key={d.id} className={d.destaque === "VENCIDA" ? "bg-destructive/5" : d.destaque === "PROXIMA" ? "bg-warning/10" : ""}>
                <Td className="whitespace-nowrap">
                  {formatarData(d.vencimento)}
                  {d.destaque === "VENCIDA" && <div className="text-xs text-destructive">Vencida</div>}
                  {d.destaque === "PROXIMA" && <div className="text-xs">Vence em breve</div>}
                </Td>
                <Td>
                  {d.descricao}
                  {d.modeloId && <span className="ml-1 text-xs text-muted-foreground">(recorrente)</span>}
                </Td>
                <Td>{d.categoria?.nome ?? "—"}</Td>
                <Td className="tabular">{formatarBRL(d.valor)}</Td>
                <Td>
                  <Badge variant={STATUS[d.status][1]}>{STATUS[d.status][0]}</Badge>
                  {d.pagoEm && <div className="text-xs text-muted-foreground">em {formatarData(d.pagoEm)}</div>}
                </Td>
                <Td className="text-right">
                  {d.status === "PENDENTE" && (
                    <div className="flex flex-wrap justify-end gap-1">
                      <FormAcao action={acaoPagarDespesa} inline confirmar={`Pagar ${formatarBRL(d.valor)} com o saldo principal?`}>
                        <input type="hidden" name="id" value={d.id} />
                        <Input name="data" type="date" defaultValue={hojeIso} max={hojeIso} className="h-8 w-36" required />
                        <Button size="sm" type="submit">
                          Pagar
                        </Button>
                      </FormAcao>
                      <details className="text-left">
                        <summary className="cursor-pointer px-2 py-1 text-sm text-primary">Editar</summary>
                        <FormAcao action={acaoEditarDespesa} className="mt-2 w-64">
                          <input type="hidden" name="id" value={d.id} />
                          <Input name="descricao" defaultValue={d.descricao} required />
                          <SelectCategoria categorias={categorias} valor={d.categoriaId} />
                          <Input name="valor" defaultValue={formatarNumero(d.valor)} inputMode="decimal" required />
                          <Input name="vencimento" type="date" defaultValue={dataIso(d.vencimento)} required />
                          <Button size="sm" type="submit">
                            Salvar
                          </Button>
                        </FormAcao>
                      </details>
                      {d.modeloId ? (
                        <FormAcao action={acaoCancelarDespesa} inline confirmar="Cancelar esta ocorrência?">
                          <input type="hidden" name="id" value={d.id} />
                          <Button size="sm" variant="ghost" type="submit">
                            Cancelar
                          </Button>
                        </FormAcao>
                      ) : (
                        <FormAcao action={acaoExcluirDespesa} inline confirmar="Excluir esta despesa?">
                          <input type="hidden" name="id" value={d.id} />
                          <Button size="sm" variant="ghost" type="submit" className="text-destructive">
                            Excluir
                          </Button>
                        </FormAcao>
                      )}
                    </div>
                  )}
                  {d.status === "CANCELADO" && (
                    <FormAcao action={acaoReativarDespesa} inline>
                      <input type="hidden" name="id" value={d.id} />
                      <Button size="sm" variant="ghost" type="submit">
                        Reativar
                      </Button>
                    </FormAcao>
                  )}
                  {d.status === "PAGO" && (
                    <span className="text-xs text-muted-foreground">Para corrigir, use Receitas e transferências</span>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>

      <Card>
        <CardTitle>Nova despesa avulsa</CardTitle>
        <FormAcao action={acaoCriarDespesa} limpar>
          <div className="grid gap-3 sm:grid-cols-4 sm:items-end">
            <Label>
              Descrição
              <Input name="descricao" required />
            </Label>
            <Label>
              Categoria
              <SelectCategoria categorias={categorias} />
            </Label>
            <Label>
              Valor (R$)
              <Input name="valor" inputMode="decimal" placeholder="0,00" required />
            </Label>
            <Label>
              Vencimento
              <Input name="vencimento" type="date" defaultValue={dataIso(dataDb(m.ano, m.mes, Math.min(hoje(agora).dia, 28)))} required />
            </Label>
          </div>
          <Button type="submit" className="justify-self-start">
            Adicionar
          </Button>
        </FormAcao>
      </Card>
    </div>
  );
}
