import type { Metadata } from "next";
import { FormAcao } from "@/components/form-acao";
import { SeletorMes } from "@/components/seletor-mes";
import { Button, Card, CardTitle, Input, Label, PageTitle, Select, Table, Td, Th } from "@/components/ui";
import { getDb } from "@/lib/db";
import { dataIso, formatarData, hoje, hojeDb, lerAnoMes, mesDe, mesmoMes, nomeMes } from "@/lib/datas";
import { dec, formatarBRL, formatarNumero } from "@/lib/dinheiro";
import { exigir } from "@/lib/sessao";
import { obterPrincipal, saldosPorConta } from "@/modulos/financas-pj/contas";
import { listarCategorias } from "@/modulos/financas-pj/despesas";
import { listarLancamentosDoMes, TIPO_LABEL } from "@/modulos/financas-pj/extrato";
import { acaoAjuste, acaoEditarLancamento, acaoExcluirLancamento, acaoOutraReceita, acaoTransferir } from "../acoes";
import { SelectCategoria } from "../comum";

export const metadata: Metadata = { title: "Receitas e transferências" };

export default async function Movimentacoes({ searchParams }: PageProps<"/pj/movimentacoes">) {
  await exigir("financas-pj");
  const sp = await searchParams;
  const agora = new Date();
  const atual = mesDe(hoje(agora));
  const m = lerAnoMes(sp.ano, sp.mes, atual);
  const db = getDb();
  await obterPrincipal(db);
  const [grupos, categorias, contas, saldos] = await Promise.all([
    listarLancamentosDoMes(db, m),
    listarCategorias(db),
    db.conta.findMany({ where: { ativa: true }, orderBy: [{ tipo: "asc" }, { nome: "asc" }] }),
    saldosPorConta(db),
  ]);
  const hojeIso = dataIso(hojeDb(agora));
  const corrente = mesmoMes(m, atual);
  const nomeConta = (c: (typeof contas)[number]) => `${c.nome} (${formatarBRL(saldos.get(c.id) ?? 0)})`;

  return (
    <div className="grid grid-cols-1 gap-4">
      <PageTitle>Receitas e transferências</PageTitle>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle>Transferir</CardTitle>
          <FormAcao action={acaoTransferir} limpar>
            <div className="grid gap-3 sm:grid-cols-2">
              <Label>
                De
                <Select name="origemId" required>
                  {contas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {nomeConta(c)}
                    </option>
                  ))}
                </Select>
              </Label>
              <Label>
                Para
                <Select name="destino" required>
                  <option value="pessoal">Pessoal (linha Salário)</option>
                  {contas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </Select>
              </Label>
              <Label>
                Valor (R$)
                <Input name="valor" inputMode="decimal" placeholder="0,00" required />
              </Label>
              <Label>
                Data
                <Input name="data" type="date" defaultValue={hojeIso} max={hojeIso} required />
              </Label>
            </div>
            <Label>
              Descrição (opcional)
              <Input name="descricao" />
            </Label>
            <Button type="submit" className="justify-self-start">
              Transferir
            </Button>
          </FormAcao>
        </Card>
        <Card>
          <CardTitle>Outra receita (uso raro)</CardTitle>
          <FormAcao action={acaoOutraReceita} limpar>
            <div className="grid gap-3 sm:grid-cols-2">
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
                Data do recebimento
                <Input name="data" type="date" defaultValue={hojeIso} max={hojeIso} required />
              </Label>
            </div>
            <Label>
              Observação
              <Input name="observacao" />
            </Label>
            <Button type="submit" className="justify-self-start">
              Lançar
            </Button>
          </FormAcao>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Lançamentos de {nomeMes(m)}</h2>
        <SeletorMes m={m} base="/pj/movimentacoes" />
      </div>
      <p className="text-sm text-muted-foreground">
        {corrente
          ? "Lançamentos do mês corrente podem ser editados ou excluídos."
          : "Mês anterior: somente leitura. Corrija com um ajuste — informe a diferença no valor do lançamento (positiva aumenta, negativa diminui); o ajuste entra no mês atual."}
      </p>
      <Card className="p-0">
        <Table>
          <thead>
            <tr>
              <Th>Data</Th>
              <Th>Tipo</Th>
              <Th>Descrição</Th>
              <Th>Contas</Th>
              <Th className="text-right">Valor</Th>
              <Th className="text-right">Correção</Th>
            </tr>
          </thead>
          <tbody>
            {grupos.length === 0 && (
              <tr>
                <Td colSpan={6} className="py-6 text-center text-muted-foreground">
                  Nenhum lançamento.
                </Td>
              </tr>
            )}
            {grupos.map(({ grupo, itens, principal: p }) => {
              const valorAbs = dec(p.valor).abs();
              const editavel = p.tipo !== "FATURAMENTO";
              const temCategoria = p.tipo === "OUTRA_RECEITA" || p.tipo === "PAGAMENTO_DESPESA";
              return (
                <tr key={grupo}>
                  <Td className="whitespace-nowrap">{formatarData(p.data)}</Td>
                  <Td className="text-xs">{TIPO_LABEL[p.tipo]}</Td>
                  <Td>
                    {p.descricao}
                    {p.categoria && <div className="text-xs text-muted-foreground">{p.categoria.nome}</div>}
                  </Td>
                  <Td className="text-xs">
                    {itens.map((i) => (
                      <div key={i.id}>
                        {i.conta.nome}: <span className="tabular">{formatarBRL(i.valor)}</span>
                      </div>
                    ))}
                  </Td>
                  <Td className="tabular text-right">{formatarBRL(itens.length > 1 ? valorAbs : p.valor)}</Td>
                  <Td className="text-right">
                    {corrente ? (
                      <div className="flex flex-wrap justify-end gap-1">
                        {editavel && (
                          <details className="text-left">
                            <summary className="cursor-pointer px-2 py-1 text-sm text-primary">Editar</summary>
                            <FormAcao action={acaoEditarLancamento} className="mt-2 w-60">
                              <input type="hidden" name="grupo" value={grupo} />
                              <Input name="valor" defaultValue={formatarNumero(valorAbs)} inputMode="decimal" required />
                              <Input name="data" type="date" defaultValue={dataIso(p.data)} max={hojeIso} required />
                              <Input name="descricao" defaultValue={p.descricao} required />
                              {temCategoria && <SelectCategoria categorias={categorias} valor={p.categoriaId} />}
                              <Button size="sm" type="submit">
                                Salvar
                              </Button>
                            </FormAcao>
                          </details>
                        )}
                        <FormAcao action={acaoExcluirLancamento} inline confirmar="Excluir este lançamento? Os saldos serão recalculados.">
                          <input type="hidden" name="grupo" value={grupo} />
                          <Button size="sm" variant="ghost" type="submit" className="text-destructive">
                            Excluir
                          </Button>
                        </FormAcao>
                      </div>
                    ) : p.tipo !== "FATURAMENTO" && p.tipo !== "AJUSTE" ? (
                      <details className="text-left">
                        <summary className="cursor-pointer px-2 py-1 text-sm text-primary">Ajustar</summary>
                        <FormAcao action={acaoAjuste} className="mt-2 w-60">
                          <input type="hidden" name="grupo" value={grupo} />
                          <Input name="diferenca" placeholder="Diferença, ex.: 50,00 ou -50,00" inputMode="decimal" required />
                          <Input name="descricao" placeholder="Descrição do ajuste (opcional)" />
                          <Button size="sm" type="submit">
                            Lançar ajuste
                          </Button>
                        </FormAcao>
                      </details>
                    ) : null}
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
