import type { Metadata } from "next";
import { FormAcao } from "@/components/form-acao";
import { Badge, Button, Card, CardTitle, Input, Label, PageTitle } from "@/components/ui";
import { getDb } from "@/lib/db";
import { formatarBRL } from "@/lib/dinheiro";
import { exigir } from "@/lib/sessao";
import { listarCaixinhas } from "@/modulos/financas-pj/movimentos";
import { acaoCriarCaixinha, acaoEditarCaixinha, acaoExcluirCaixinha } from "../acoes";

export const metadata: Metadata = { title: "Caixinhas" };

export default async function Caixinhas() {
  await exigir("financas-pj");
  const lista = await listarCaixinhas(getDb());
  return (
    <div className="grid grid-cols-1 gap-4">
      <PageTitle>Caixinhas</PageTitle>
      <p className="text-sm text-muted-foreground">
        Reservas separadas do saldo principal. Para mover dinheiro, use Receitas e transferências. Caixinha com saldo não pode
        ser inativada nem excluída; caixinha com histórico só pode ser inativada.
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        {lista.map((c) => (
          <Card key={c.id}>
            <div className="mb-3 flex items-center justify-between">
              <span className="font-semibold">{c.nome}</span>
              <span className="tabular text-lg">{formatarBRL(c.saldo)}</span>
            </div>
            {!c.ativa && <Badge className="mb-2">Inativa</Badge>}
            <FormAcao action={acaoEditarCaixinha}>
              <input type="hidden" name="id" value={c.id} />
              <Input name="nome" defaultValue={c.nome} required />
              <Input name="descricao" defaultValue={c.descricao ?? ""} placeholder="Descrição (opcional)" />
              <label className="flex items-center gap-1.5 text-sm">
                <input type="checkbox" name="ativa" defaultChecked={c.ativa} /> Ativa
              </label>
              <Button size="sm" variant="outline" type="submit" className="justify-self-start">
                Salvar
              </Button>
            </FormAcao>
            <FormAcao action={acaoExcluirCaixinha} confirmar={`Excluir a caixinha "${c.nome}"?`} className="mt-2">
              <input type="hidden" name="id" value={c.id} />
              <Button size="sm" variant="ghost" type="submit" className="justify-self-start text-destructive">
                Excluir
              </Button>
            </FormAcao>
          </Card>
        ))}
      </div>
      <Card>
        <CardTitle>Nova caixinha</CardTitle>
        <FormAcao action={acaoCriarCaixinha} limpar>
          <div className="grid gap-3 sm:grid-cols-2">
            <Label>
              Nome
              <Input name="nome" placeholder="Ex.: Impostos" required />
            </Label>
            <Label>
              Descrição
              <Input name="descricao" />
            </Label>
          </div>
          <Button type="submit" className="justify-self-start">
            Criar
          </Button>
        </FormAcao>
      </Card>
    </div>
  );
}
