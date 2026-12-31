import type { Metadata } from "next";
import { FormAcao } from "@/components/form-acao";
import { Button, Card, CardTitle, Input, Label, PageTitle } from "@/components/ui";
import { exigir, getDb } from "@/lib/sessao";
import { obterConfiguracao } from "@/modulos/configuracoes/servico";
import { acaoSalvarVencimento } from "../acoes";
import { CartaoIntegracao } from "./integracao";
import { CartaoRegime } from "./regime";

export const metadata: Metadata = { title: "Configurações" };

export default async function Configuracoes() {
  await exigir("admin");
  const c = await obterConfiguracao(await getDb());
  return (
    <div className="grid max-w-md grid-cols-1 gap-4">
      <PageTitle>Configurações</PageTitle>
      <CartaoRegime />
      <Card>
        <CardTitle>Finanças pessoais</CardTitle>
        <FormAcao action={acaoSalvarVencimento}>
          <Label>
            Dia padrão de vencimento das despesas
            <Input name="diaVencimentoPadrao" type="number" min={1} max={31} defaultValue={c.diaVencimentoPadrao} required />
          </Label>
          <Button type="submit" className="justify-self-start">
            Salvar
          </Button>
        </FormAcao>
      </Card>
      <CartaoIntegracao />
    </div>
  );
}
