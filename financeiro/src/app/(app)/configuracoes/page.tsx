import type { Metadata } from "next";
import { FormAcao } from "@/components/form-acao";
import { Button, Card, Input, Label, PageTitle } from "@/components/ui";
import { getDb } from "@/lib/db";
import { formatarNumero } from "@/lib/dinheiro";
import { exigir } from "@/lib/sessao";
import { obterConfiguracao } from "@/modulos/configuracoes/servico";
import { acaoSalvarConfiguracoes } from "../acoes";
import { CartaoIntegracao } from "./integracao";

export const metadata: Metadata = { title: "Configurações" };

export default async function Configuracoes() {
  await exigir("admin");
  const c = await obterConfiguracao(getDb());
  return (
    <div className="grid max-w-md grid-cols-1 gap-4">
      <PageTitle>Configurações</PageTitle>
      <Card>
        <FormAcao action={acaoSalvarConfiguracoes}>
          <Label>
            Valor da hora (R$)
            <Input name="valorHora" inputMode="decimal" defaultValue={c.valorHora ? formatarNumero(c.valorHora) : ""} placeholder="0,00" required />
            <span className="text-xs font-normal text-muted-foreground">
              Usado nos próximos fechamentos. Faturamentos já gerados mantêm o valor da época.
            </span>
          </Label>
          <Label>
            Dia padrão de vencimento das despesas pessoais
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
