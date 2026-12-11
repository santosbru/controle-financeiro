import type { Metadata } from "next";
import { FormAcao } from "@/components/form-acao";
import { Badge, Button, Card, Input, PageTitle, Table, Td, Th } from "@/components/ui";
import { getDb } from "@/lib/db";
import { dataIso, formatarData, hojeDb, nomeMes } from "@/lib/datas";
import { formatarBRL } from "@/lib/dinheiro";
import { formatarDuracao } from "@/lib/horas";
import { exigir } from "@/lib/sessao";
import { listarFaturamentos } from "@/modulos/financas-pj/faturamento";
import { acaoConfirmarRecebimento, acaoRegistrarNota } from "../acoes";

export const metadata: Metadata = { title: "Faturamentos" };

const SIT = {
  AGUARDANDO: { t: "Aguardando pagamento", v: "warning" },
  ATRASADO: { t: "Atrasado", v: "destructive" },
  RECEBIDO: { t: "Recebido", v: "success" },
} as const;

export default async function Faturamentos() {
  await exigir("financas-pj");
  const lista = await listarFaturamentos(getDb(), new Date());
  const hoje = dataIso(hojeDb());
  return (
    <div className="grid grid-cols-1 gap-4">
      <PageTitle>Faturamentos</PageTitle>
      <p className="text-sm text-muted-foreground">
        Criados pelo fechamento dos apontamentos. Registre a nota fiscal e confirme o recebimento (sempre integral).
        Previsão de pagamento: dia 15 do mês seguinte.
      </p>
      <Card className="p-0">
        <Table>
          <thead>
            <tr>
              <Th>Competência</Th>
              <Th>Horas</Th>
              <Th>Valor/hora</Th>
              <Th>Valor</Th>
              <Th>Previsão</Th>
              <Th>Situação</Th>
              <Th>Nota fiscal</Th>
              <Th>Recebimento</Th>
            </tr>
          </thead>
          <tbody>
            {lista.length === 0 && (
              <tr>
                <Td colSpan={8} className="py-6 text-center text-muted-foreground">
                  Nenhum faturamento. Feche um mês em Apontamentos.
                </Td>
              </tr>
            )}
            {lista.map((f) => (
              <tr key={f.id}>
                <Td>
                  <span className="inline-block first-letter:uppercase">{nomeMes(f)}</span>
                </Td>
                <Td className="tabular">{formatarDuracao(f.minutos)}</Td>
                <Td className="tabular">{formatarBRL(f.valorHora)}</Td>
                <Td className="tabular font-medium">{formatarBRL(f.valor)}</Td>
                <Td>{formatarData(f.previsao)}</Td>
                <Td>
                  <Badge variant={SIT[f.situacao].v}>{SIT[f.situacao].t}</Badge>
                </Td>
                <Td>
                  {f.notaFiscal ? (
                    <span>
                      Nº {f.notaFiscal.numero} · {formatarData(f.notaFiscal.dataEmissao)}
                    </span>
                  ) : (
                    <FormAcao action={acaoRegistrarNota} inline>
                      <input type="hidden" name="id" value={f.id} />
                      <Input name="numero" placeholder="Número" className="h-8 w-24" required />
                      <Input name="dataEmissao" type="date" defaultValue={hoje} className="h-8 w-36" required />
                      <Button size="sm" variant="outline" type="submit">
                        Registrar
                      </Button>
                    </FormAcao>
                  )}
                </Td>
                <Td>
                  {f.recebidoEm ? (
                    formatarData(f.recebidoEm)
                  ) : f.notaFiscal ? (
                    <FormAcao action={acaoConfirmarRecebimento} inline confirmar={`Confirmar o recebimento de ${formatarBRL(f.valor)}?`}>
                      <input type="hidden" name="id" value={f.id} />
                      <Input name="data" type="date" defaultValue={hoje} max={hoje} className="h-8 w-36" required />
                      <Button size="sm" type="submit">
                        Confirmar
                      </Button>
                    </FormAcao>
                  ) : (
                    <span className="text-xs text-muted-foreground">Registre a nota antes</span>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
