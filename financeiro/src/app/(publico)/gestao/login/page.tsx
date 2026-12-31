import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FormAcao } from "@/components/form-acao";
import { Button, Card, CardTitle, Input, Label } from "@/components/ui";
import { getGestor } from "@/lib/sessao-gestor";
import { entrarComoGestor } from "../../acoes";

export const metadata: Metadata = { title: "Gestão de empresas" };

export default async function LoginDoGestor() {
  if (await getGestor()) redirect("/gestao");
  return (
    <Card>
      <CardTitle className="text-lg">Gestão de empresas</CardTitle>
      <FormAcao action={entrarComoGestor}>
        <Label>
          Usuário
          <Input name="usuario" autoComplete="username" autoCapitalize="none" spellCheck={false} required autoFocus />
        </Label>
        <Label>
          Senha
          <Input name="senha" type="password" autoComplete="current-password" required />
        </Label>
        <Button type="submit">Entrar</Button>
      </FormAcao>
    </Card>
  );
}
