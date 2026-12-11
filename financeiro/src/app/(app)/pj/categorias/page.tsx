import type { Metadata } from "next";
import { FormAcao } from "@/components/form-acao";
import { Button, Card, CardTitle, Input, PageTitle } from "@/components/ui";
import { getDb } from "@/lib/db";
import { exigir } from "@/lib/sessao";
import { listarCategorias } from "@/modulos/financas-pj/despesas";
import { acaoCriarCategoria, acaoEditarCategoria } from "../acoes";

export const metadata: Metadata = { title: "Categorias" };

export default async function Categorias() {
  await exigir("financas-pj");
  const lista = await listarCategorias(getDb());
  return (
    <div className="grid max-w-xl grid-cols-1 gap-4">
      <PageTitle>Categorias da PJ</PageTitle>
      <Card>
        <CardTitle>Nova categoria</CardTitle>
        <FormAcao action={acaoCriarCategoria} limpar inline>
          <Input name="nome" placeholder="Ex.: Impostos" className="w-64" required />
          <Button type="submit">Criar</Button>
        </FormAcao>
      </Card>
      <Card>
        <CardTitle>Categorias</CardTitle>
        {lista.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma categoria.</p>}
        <div className="grid gap-2">
          {lista.map((c) => (
            <FormAcao key={c.id} action={acaoEditarCategoria} inline>
              <input type="hidden" name="id" value={c.id} />
              <Input name="nome" defaultValue={c.nome} className="h-8 w-64" required />
              <label className="flex items-center gap-1 text-sm">
                <input type="checkbox" name="ativa" defaultChecked={c.ativa} /> Ativa
              </label>
              <Button size="sm" variant="outline" type="submit">
                Salvar
              </Button>
            </FormAcao>
          ))}
        </div>
      </Card>
    </div>
  );
}
