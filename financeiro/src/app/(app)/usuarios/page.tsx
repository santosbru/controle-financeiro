import type { Metadata } from "next";
import { FormAcao } from "@/components/form-acao";
import { Badge, Button, Card, CardTitle, Input, Label, PageTitle } from "@/components/ui";
import { getDb } from "@/lib/db";
import { exigir } from "@/lib/sessao";
import { MAX_USUARIOS, MODULOS, SENHA_MINIMA } from "@/modulos/auth/regras";
import { acaoAtualizarUsuario, acaoCriarUsuario, acaoRedefinirSenha } from "../acoes";

export const metadata: Metadata = { title: "Usuários" };

function Modulos({ marcados }: { marcados: string[] }) {
  return (
    <div className="flex flex-wrap gap-3 text-sm">
      {MODULOS.map((m) => (
        <label key={m.id} className="flex items-center gap-1.5">
          <input type="checkbox" name="modulos" value={m.id} defaultChecked={marcados.includes(m.id)} /> {m.nome}
        </label>
      ))}
    </div>
  );
}

export default async function Usuarios() {
  await exigir("admin");
  const usuarios = await getDb().usuario.findMany({ orderBy: { id: "asc" }, include: { permissoes: true } });
  return (
    <div className="grid grid-cols-1 gap-4">
      <PageTitle>Usuários</PageTitle>
      {usuarios.map((x) => (
        <Card key={x.id}>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="font-semibold">{x.usuario}</span>
            {x.admin && <Badge variant="primary">Administrador</Badge>}
            {!x.ativo && <Badge variant="destructive">Desativado</Badge>}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <FormAcao action={acaoAtualizarUsuario}>
              <input type="hidden" name="id" value={x.id} />
              <Label>
                Nome
                <Input name="nome" defaultValue={x.nome} required />
              </Label>
              {x.admin ? (
                <p className="text-sm text-muted-foreground">O administrador acessa todos os módulos.</p>
              ) : (
                <Modulos marcados={x.permissoes.map((p) => p.modulo)} />
              )}
              {!x.admin && (
                <label className="flex items-center gap-1.5 text-sm">
                  <input type="checkbox" name="ativo" defaultChecked={x.ativo} /> Ativo
                </label>
              )}
              {x.admin && <input type="hidden" name="ativo" value="on" />}
              <Button type="submit" variant="outline" className="justify-self-start">
                Salvar
              </Button>
            </FormAcao>
            <FormAcao action={acaoRedefinirSenha} limpar>
              <input type="hidden" name="id" value={x.id} />
              <Label>
                Redefinir senha
                <Input name="senha" type="password" autoComplete="new-password" minLength={SENHA_MINIMA} required />
              </Label>
              <Button type="submit" variant="outline" className="justify-self-start">
                Redefinir
              </Button>
            </FormAcao>
          </div>
        </Card>
      ))}
      {usuarios.length < MAX_USUARIOS ? (
        <Card>
          <CardTitle>Novo usuário</CardTitle>
          <FormAcao action={acaoCriarUsuario} limpar>
            <div className="grid gap-3 md:grid-cols-2">
              <Label>
                Nome
                <Input name="nome" required />
              </Label>
              <Label>
                Usuário (login)
                <Input name="usuario" required />
              </Label>
              <Label>
                Senha
                <Input name="senha" type="password" autoComplete="new-password" minLength={SENHA_MINIMA} required />
              </Label>
              <Label>
                Confirme a senha
                <Input name="confirmacao" type="password" autoComplete="new-password" required />
              </Label>
            </div>
            <Modulos marcados={[]} />
            <Button type="submit" className="justify-self-start">
              Criar usuário
            </Button>
          </FormAcao>
        </Card>
      ) : (
        <p className="text-sm text-muted-foreground">Limite de {MAX_USUARIOS} usuários atingido.</p>
      )}
    </div>
  );
}
