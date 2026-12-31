import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FormAcao } from "@/components/form-acao";
import { Button, Card, CardTitle, Input, Label } from "@/components/ui";
import { empresaLembrada, getSessao } from "@/lib/sessao";
import { entrar } from "../acoes";

export const metadata: Metadata = { title: "Entrar" };

export default async function Login() {
  if (await getSessao()) redirect("/");
  const empresa = await empresaLembrada();
  return (
    <Card>
      <CardTitle className="text-lg">Entrar</CardTitle>
      <FormAcao action={entrar}>
        <Label>
          Empresa
          <Input name="empresa" defaultValue={empresa} placeholder="Código da empresa" autoComplete="off" autoCapitalize="none" spellCheck={false} required autoFocus={!empresa} />
        </Label>
        <Label>
          Usuário
          <Input name="usuario" autoComplete="username" autoCapitalize="none" spellCheck={false} required autoFocus={!!empresa} />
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
