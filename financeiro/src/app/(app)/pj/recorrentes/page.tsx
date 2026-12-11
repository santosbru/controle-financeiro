import type { Metadata } from "next";
import { FormAcao } from "@/components/form-acao";
import { Badge, Button, Card, CardTitle, Input, Label, PageTitle, Select } from "@/components/ui";
import { getDb } from "@/lib/db";
import { dataIso, formatarData, hojeDb } from "@/lib/datas";
import { formatarBRL, formatarNumero } from "@/lib/dinheiro";
import { exigir } from "@/lib/sessao";
import { listarCategorias, listarModelos } from "@/modulos/financas-pj/despesas";
import { acaoCriarModelo, acaoEditarModelo } from "../acoes";
import { SelectCategoria } from "../comum";

export const metadata: Metadata = { title: "Despesas recorrentes" };

type Modelo = Awaited<ReturnType<typeof listarModelos>>[number];
type Categorias = Awaited<ReturnType<typeof listarCategorias>>;

function Campos({ m, categorias }: { m?: Modelo; categorias: Categorias }) {
  return (
    <div className="grid gap-3 sm:grid-cols-4">
      <Label>
        Descrição
        <Input name="descricao" defaultValue={m?.descricao} required />
      </Label>
      <Label>
        Categoria
        <SelectCategoria categorias={categorias} valor={m?.categoriaId} />
      </Label>
      <Label>
        Valor (R$)
        <Input name="valor" inputMode="decimal" defaultValue={m ? formatarNumero(m.valor) : ""} placeholder="0,00" required />
      </Label>
      <Label>
        Dia do vencimento
        <Input name="diaVencimento" type="number" min={1} max={31} defaultValue={m?.diaVencimento ?? 10} required />
      </Label>
      <Label>
        Periodicidade
        <Select name="periodicidade" defaultValue={m?.periodicidade ?? "MENSAL"}>
          <option value="MENSAL">Mensal</option>
          <option value="ANUAL">Anual (no mês do início)</option>
        </Select>
      </Label>
      <Label>
        Início
        <Input name="inicio" type="date" defaultValue={dataIso(m?.inicio ?? hojeDb())} required />
      </Label>
      <Label>
        Término (opcional)
        <Input name="fim" type="date" defaultValue={m?.fim ? dataIso(m.fim) : ""} />
      </Label>
      <label className="flex items-center gap-1.5 self-end pb-2 text-sm">
        <input type="checkbox" name="ativa" defaultChecked={m?.ativa ?? true} /> Ativa
      </label>
    </div>
  );
}

export default async function Recorrentes() {
  await exigir("financas-pj");
  const db = getDb();
  const [modelos, categorias] = await Promise.all([listarModelos(db), listarCategorias(db)]);
  return (
    <div className="grid grid-cols-1 gap-4">
      <PageTitle>Despesas recorrentes</PageTitle>
      <p className="text-sm text-muted-foreground">
        Modelos que geram as despesas de cada mês. Quando o dia não existe no mês, vale o último dia. Alterações valem para as
        próximas gerações; inativar não apaga as despesas já geradas.
      </p>
      {modelos.map((m) => (
        <Card key={m.id}>
          <details>
            <summary className="flex cursor-pointer flex-wrap items-center gap-2">
              <span className="font-medium">{m.descricao}</span>
              <span className="tabular text-sm">{formatarBRL(m.valor)}</span>
              <span className="text-sm text-muted-foreground">
                {m.periodicidade === "MENSAL" ? `todo dia ${m.diaVencimento}` : `anual, dia ${m.diaVencimento}`} · desde{" "}
                {formatarData(m.inicio)}
                {m.fim && ` até ${formatarData(m.fim)}`}
              </span>
              {!m.ativa && <Badge>Inativa</Badge>}
            </summary>
            <FormAcao action={acaoEditarModelo} className="mt-3">
              <input type="hidden" name="id" value={m.id} />
              <Campos m={m} categorias={categorias} />
              <Button type="submit" variant="outline" className="justify-self-start">
                Salvar
              </Button>
            </FormAcao>
          </details>
        </Card>
      ))}
      <Card>
        <CardTitle>Nova despesa recorrente</CardTitle>
        <FormAcao action={acaoCriarModelo} limpar>
          <Campos categorias={categorias} />
          <Button type="submit" className="justify-self-start">
            Criar
          </Button>
        </FormAcao>
      </Card>
    </div>
  );
}
