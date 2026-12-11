import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { FormAcao } from "@/components/form-acao";
import { Aviso, Button, Card, CardTitle, Input, Label } from "@/components/ui";
import { getDb } from "@/lib/db";
import { SENHA_MINIMA } from "@/modulos/auth/regras";
import { existeUsuario } from "@/modulos/auth/servico";
import { configurar } from "../acoes";

export const metadata: Metadata = { title: "Configuração inicial" };

export default async function Setup() {
  await connection();
  if (await existeUsuario(getDb())) redirect("/login");
  return (
    <Card>
      <CardTitle className="text-lg">Configuração inicial</CardTitle>
      <Aviso className="mb-3">Crie o usuário administrador. Esta tela só aparece enquanto não existe nenhum usuário.</Aviso>
      <FormAcao action={configurar}>
        <Label>
          Nome
          <Input name="nome" required autoFocus />
        </Label>
        <Label>
          Usuário (login)
          <Input name="usuario" autoComplete="username" required />
        </Label>
        <Label>
          Senha (mínimo {SENHA_MINIMA} caracteres)
          <Input name="senha" type="password" autoComplete="new-password" minLength={SENHA_MINIMA} required />
        </Label>
        <Label>
          Confirme a senha
          <Input name="confirmacao" type="password" autoComplete="new-password" required />
        </Label>
        <Button type="submit">Criar administrador</Button>
      </FormAcao>
    </Card>
  );
}
