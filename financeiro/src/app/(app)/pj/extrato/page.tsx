import type { Metadata } from "next";
import { Button, Card, Input, Label, PageTitle, Select, Table, Td, Th } from "@/components/ui";
import { getDb } from "@/lib/db";
import { formatarData, lerData } from "@/lib/datas";
import { formatarBRL } from "@/lib/dinheiro";
import { exigir } from "@/lib/sessao";
import type { TipoMovimentacao } from "@/generated/prisma/enums";
import { listarCategorias } from "@/modulos/financas-pj/despesas";
import { extrato, TIPO_LABEL } from "@/modulos/financas-pj/extrato";

export const metadata: Metadata = { title: "Extrato" };

const s = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
const dataOuNull = (v: string) => {
  try {
    return v ? lerData(v) : null;
  } catch {
    return null;
  }
};

export default async function Extrato({ searchParams }: PageProps<"/pj/extrato">) {
  await exigir("financas-pj");
  const sp = await searchParams;
  const f = { de: s(sp.de), ate: s(sp.ate), tipo: s(sp.tipo), categoria: s(sp.categoria), texto: s(sp.texto) };
  const db = getDb();
  const [e, categorias] = await Promise.all([
    extrato(db, {
      de: dataOuNull(f.de),
      ate: dataOuNull(f.ate),
      tipo: f.tipo in TIPO_LABEL ? (f.tipo as TipoMovimentacao) : null,
      categoriaId: Number(f.categoria) || null,
      texto: f.texto,
    }),
    listarCategorias(db),
  ]);
  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <PageTitle>Extrato do saldo principal</PageTitle>
        <span>
          Saldo atual: <strong className="tabular">{formatarBRL(e.saldoAtual)}</strong>
        </span>
      </div>
      <Card>
        <form className="grid gap-3 sm:grid-cols-6 sm:items-end">
          <Label>
            De
            <Input name="de" type="date" defaultValue={f.de} />
          </Label>
          <Label>
            Até
            <Input name="ate" type="date" defaultValue={f.ate} />
          </Label>
          <Label>
            Tipo
            <Select name="tipo" defaultValue={f.tipo}>
              <option value="">Todos</option>
              {Object.entries(TIPO_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </Label>
          <Label>
            Categoria
            <Select name="categoria" defaultValue={f.categoria}>
              <option value="">Todas</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </Select>
          </Label>
          <Label>
            Descrição
            <Input name="texto" defaultValue={f.texto} />
          </Label>
          <Button type="submit" variant="outline">
            Filtrar
          </Button>
        </form>
      </Card>
      <Card className="p-0">
        <Table>
          <thead>
            <tr>
              <Th>Data</Th>
              <Th>Tipo</Th>
              <Th>Descrição</Th>
              <Th>Categoria</Th>
              <Th className="text-right">Valor</Th>
              <Th className="text-right">Saldo após</Th>
            </tr>
          </thead>
          <tbody>
            {e.linhas.length === 0 && (
              <tr>
                <Td colSpan={6} className="py-6 text-center text-muted-foreground">
                  Nenhuma movimentação.
                </Td>
              </tr>
            )}
            {[...e.linhas].reverse().map((l) => (
              <tr key={l.id}>
                <Td className="whitespace-nowrap">{formatarData(l.data)}</Td>
                <Td className="text-xs">{TIPO_LABEL[l.tipo]}</Td>
                <Td>
                  {l.descricao}
                  {l.observacao && <div className="text-xs text-muted-foreground">{l.observacao}</div>}
                </Td>
                <Td>{l.categoria?.nome ?? "—"}</Td>
                <Td className={`tabular text-right ${Number(l.valor) < 0 ? "text-destructive" : "text-success"}`}>
                  {formatarBRL(l.valor)}
                </Td>
                <Td className="tabular text-right">{formatarBRL(l.saldoApos)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
