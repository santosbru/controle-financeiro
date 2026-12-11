import type { Metadata } from "next";
import { FormAcao } from "@/components/form-acao";
import { Button, Card, Input, Label, PageTitle } from "@/components/ui";
import { exigir } from "@/lib/sessao";
import { SENHA_MINIMA } from "@/modulos/auth/regras";
import { acaoTrocarSenha } from "../acoes";

export const metadata: Metadata = { title: "Trocar senha" };

export default async function Senha() {
  await exigir();
  return (
    <div className="grid max-w-md grid-cols-1 gap-4">
      <PageTitle>Trocar senha</PageTitle>
      <Card>
        <FormAcao action={acaoTrocarSenha} limpar>
          <Label>
            Senha atual
            <Input name="atual" type="password" autoComplete="current-password" required />
          </Label>
          <Label>
            Nova senha (mínimo {SENHA_MINIMA} caracteres)
            <Input name="nova" type="password" autoComplete="new-password" minLength={SENHA_MINIMA} required />
          </Label>
          <Label>
            Confirme a nova senha
            <Input name="confirmacao" type="password" autoComplete="new-password" required />
          </Label>
          <Button type="submit">Salvar</Button>
        </FormAcao>
      </Card>
    </div>
  );
}
