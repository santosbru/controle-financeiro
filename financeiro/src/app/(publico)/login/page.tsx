import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { FormAcao } from "@/components/form-acao";
import { Button, Card, CardTitle, Input, Label } from "@/components/ui";
import { getDb } from "@/lib/db";
import { getUsuario } from "@/lib/sessao";
import { existeUsuario } from "@/modulos/auth/servico";
import { entrar } from "../acoes";

export const metadata: Metadata = { title: "Entrar" };

export default async function Login() {
  await connection();
  if (!(await existeUsuario(getDb()))) redirect("/setup");
  if (await getUsuario()) redirect("/");
  return (
    <Card>
      <CardTitle className="text-lg">Financeiro — entrar</CardTitle>
      <FormAcao action={entrar}>
        <Label>
          Usuário
          <Input name="usuario" autoComplete="username" required autoFocus />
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
