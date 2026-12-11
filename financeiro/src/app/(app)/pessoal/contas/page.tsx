import type { Metadata } from "next";
import { FormAcao } from "@/components/form-acao";
import { Badge, Button, Card, CardTitle, Input, Label, PageTitle, Select } from "@/components/ui";
import { getDb } from "@/lib/db";
import { dataIso, formatarData, hojeDb } from "@/lib/datas";
import { formatarBRL, formatarNumero } from "@/lib/dinheiro";
import { exigir } from "@/lib/sessao";
import { listarContasPessoais, totalNasContas } from "@/modulos/financas-pessoais/contas";
import {
  acaoCriarContaPessoal,
  acaoEditarContaPessoal,
  acaoEditarMovimentacaoContaPessoal,
  acaoExcluirContaPessoal,
  acaoExcluirMovimentacaoContaPessoal,
  acaoMovimentarContaPessoal,
} from "../acoes";

export const metadata: Metadata = { title: "Contas" };

const TIPOS = [
  { valor: "GUARDAR", nome: "Guardar" },
  { valor: "RESGATAR", nome: "Resgatar" },
] as const;

export default async function ContasPessoais() {
  await exigir("financas-pessoais");
  const db = getDb();
  const [contas, total] = await Promise.all([listarContasPessoais(db), totalNasContas(db)]);
  const hojeIso = dataIso(hojeDb());

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <PageTitle>Contas</PageTitle>
        <div className="text-sm">
          Total guardado: <strong className="tabular">{formatarBRL(total)}</strong>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        Reservas pessoais separadas do saldo acumulado da planilha. Guardar e Resgatar são lançamentos manuais e não alteram
        o resultado nem o saldo acumulado. Conta com saldo não pode ser inativada nem excluída; Conta com histórico só pode
        ser inativada.
      </p>

      <div className="grid gap-4 md:grid-cols-2">
        {contas.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma Conta cadastrada.</p>}
        {contas.map((c) => (
          <Card key={c.id}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="font-semibold">{c.nome}</span>
              <span className="tabular text-lg">{formatarBRL(c.saldo)}</span>
            </div>
            {!c.ativa && <Badge className="mb-2">Inativa</Badge>}
            {c.descricao && <p className="mb-2 text-sm text-muted-foreground">{c.descricao}</p>}

            <FormAcao action={acaoEditarContaPessoal}>
              <input type="hidden" name="id" value={c.id} />
              <Input name="nome" defaultValue={c.nome} required aria-label="Nome da Conta" />
              <Input name="descricao" defaultValue={c.descricao ?? ""} placeholder="Descrição (opcional)" />
              <label className="flex items-center gap-1.5 text-sm">
                <input type="checkbox" name="ativa" defaultChecked={c.ativa} /> Ativa
              </label>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" type="submit">
                  Salvar
                </Button>
              </div>
            </FormAcao>
            <FormAcao action={acaoExcluirContaPessoal} confirmar={`Excluir a Conta "${c.nome}"?`} className="mt-2">
              <input type="hidden" name="id" value={c.id} />
              <Button size="sm" variant="ghost" type="submit" className="justify-self-start text-destructive">
                Excluir Conta
              </Button>
            </FormAcao>

            {c.ativa && (
              <FormAcao action={acaoMovimentarContaPessoal} limpar className="mt-3 border-t pt-3">
                <input type="hidden" name="contaId" value={c.id} />
                <div className="grid gap-2 sm:grid-cols-2">
                  <Label>
                    Movimento
                    <Select name="tipo" defaultValue="GUARDAR">
                      {TIPOS.map((t) => (
                        <option key={t.valor} value={t.valor}>
                          {t.nome}
                        </option>
                      ))}
                    </Select>
                  </Label>
                  <Label>
                    Data
                    <Input name="data" type="date" defaultValue={hojeIso} max={hojeIso} required />
                  </Label>
                  <Label>
                    Valor (R$)
                    <Input name="valor" inputMode="decimal" placeholder="0,00" required />
                  </Label>
                  <Label>
                    Descrição
                    <Input name="descricao" placeholder="Opcional" />
                  </Label>
                </div>
                <Button size="sm" type="submit" className="justify-self-start">
                  Lançar
                </Button>
              </FormAcao>
            )}

            <details className="mt-3 border-t pt-3">
              <summary className="cursor-pointer text-sm font-medium">
                Histórico ({c.movimentacoes.length})
              </summary>
              {c.movimentacoes.length === 0 && (
                <p className="mt-2 text-sm text-muted-foreground">Nenhuma movimentação nesta Conta.</p>
              )}
              <ul className="mt-2 grid gap-2">
                {c.movimentacoes.map((mov) => (
                  <li key={mov.id} className="rounded-md border p-2 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        {formatarData(mov.data)} · {mov.tipo === "GUARDAR" ? "Guardar" : "Resgatar"}
                      </span>
                      <strong className="tabular">{formatarBRL(mov.valor)}</strong>
                    </div>
                    {mov.descricao && <div className="text-muted-foreground">{mov.descricao}</div>}
                    {c.ativa && (
                      <div className="mt-2 flex flex-wrap items-start gap-2">
                        <details>
                          <summary className="cursor-pointer text-xs text-primary">Editar</summary>
                          <FormAcao action={acaoEditarMovimentacaoContaPessoal} className="mt-2 w-56">
                            <input type="hidden" name="id" value={mov.id} />
                            <Label className="text-xs">
                              Movimento
                              <Select name="tipo" defaultValue={mov.tipo}>
                                {TIPOS.map((t) => (
                                  <option key={t.valor} value={t.valor}>
                                    {t.nome}
                                  </option>
                                ))}
                              </Select>
                            </Label>
                            <Label className="text-xs">
                              Data
                              <Input name="data" type="date" defaultValue={dataIso(mov.data)} max={hojeIso} required />
                            </Label>
                            <Label className="text-xs">
                              Valor (R$)
                              <Input name="valor" defaultValue={formatarNumero(mov.valor)} inputMode="decimal" required />
                            </Label>
                            <Label className="text-xs">
                              Descrição
                              <Input name="descricao" defaultValue={mov.descricao ?? ""} placeholder="Opcional" />
                            </Label>
                            <Button size="sm" type="submit">
                              Salvar
                            </Button>
                          </FormAcao>
                        </details>
                        <FormAcao
                          action={acaoExcluirMovimentacaoContaPessoal}
                          inline
                          confirmar="Excluir esta movimentação? O saldo da Conta será recalculado."
                        >
                          <input type="hidden" name="id" value={mov.id} />
                          <Button size="sm" variant="ghost" type="submit" className="text-destructive">
                            Excluir
                          </Button>
                        </FormAcao>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          </Card>
        ))}
      </div>

      <Card>
        <CardTitle>Nova Conta</CardTitle>
        <FormAcao action={acaoCriarContaPessoal} limpar>
          <div className="grid gap-3 sm:grid-cols-2">
            <Label>
              Nome
              <Input name="nome" placeholder="Ex.: Reserva de emergência" required />
            </Label>
            <Label>
              Descrição
              <Input name="descricao" placeholder="Opcional" />
            </Label>
          </div>
          <Button type="submit" className="justify-self-start">
            Criar Conta
          </Button>
        </FormAcao>
      </Card>
    </div>
  );
}
