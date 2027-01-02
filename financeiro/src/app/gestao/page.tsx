import { LogOut } from "lucide-react";
import type { Metadata } from "next";
import { FormAcao } from "@/components/form-acao";
import { Moinho } from "@/components/marca";
import { BotaoTema } from "@/components/tema";
import { Badge, Button, Card, CardTitle, Input, Label, PageTitle, Select } from "@/components/ui";
import { formatarDataHora } from "@/lib/datas";
import { getDbCentral } from "@/lib/db-central";
import { exigirGestor } from "@/lib/sessao-gestor";
import { SENHA_MINIMA } from "@/modulos/auth/regras";
import { REGIMES } from "@/modulos/empresas/regras";
import { listarEmpresas } from "@/modulos/gestao/servico";
import {
  acaoCriarEmpresa,
  acaoDesativarEmpresa,
  acaoDescartarEmpresa,
  acaoReativarEmpresa,
  acaoRenomearEmpresa,
  sair,
} from "./acoes";

export const metadata: Metadata = { title: "Gestão de empresas" };

type Empresa = Awaited<ReturnType<typeof listarEmpresas>>[number];

const SITUACAO = {
  ATIVA: { nome: "Ativa", cor: "success" },
  INATIVA: { nome: "Desativada", cor: "destructive" },
  CRIANDO: { nome: "Incompleta", cor: "warning" },
} as const;

function CartaoDaEmpresa({ e }: { e: Empresa }) {
  const situacao = SITUACAO[e.situacao];
  return (
    <Card>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h2 className="min-w-0 font-semibold break-words">{e.nome}</h2>
        <Badge variant={situacao.cor}>{situacao.nome}</Badge>
      </div>
      <dl className="mb-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Código</dt>
        <dd className="break-all">{e.codigo}</dd>
        {e.administrador && (
          <>
            <dt className="text-muted-foreground">Administrador (login)</dt>
            <dd className="break-all">{e.administrador}</dd>
          </>
        )}
        <dt className="text-muted-foreground">Schema</dt>
        <dd className="break-all">{e.schema}</dd>
        {e.regime && (
          <>
            <dt className="text-muted-foreground">Regime atual</dt>
            <dd>{e.regime}</dd>
          </>
        )}
        <dt className="text-muted-foreground">Criada em</dt>
        <dd>{formatarDataHora(e.createdAt)}</dd>
      </dl>
      {e.situacao === "CRIANDO" ? (
        <FormAcao
          action={acaoDescartarEmpresa}
          confirmar={`Descartar a empresa incompleta "${e.nome}"? O que foi criado dela será apagado.`}
        >
          <p className="text-sm text-muted-foreground">
            A criação não terminou, e ninguém consegue entrar. Descarte a empresa para usar o código de novo.
          </p>
          <input type="hidden" name="codigo" value={e.codigo} />
          <Button size="sm" variant="ghost" type="submit" className="justify-self-start text-destructive">
            Descartar
          </Button>
        </FormAcao>
      ) : (
        <>
          <FormAcao action={acaoRenomearEmpresa}>
            <input type="hidden" name="id" value={e.id} />
            <Label>
              Nome
              <Input name="nome" defaultValue={e.nome} maxLength={80} required />
            </Label>
            <Button size="sm" variant="outline" type="submit" className="justify-self-start">
              Salvar
            </Button>
          </FormAcao>
          {e.situacao === "ATIVA" ? (
            <FormAcao
              action={acaoDesativarEmpresa}
              confirmar={`Desativar a empresa "${e.nome}"? Os usuários dela perdem o acesso na hora. Os dados são mantidos.`}
              className="mt-2"
            >
              <input type="hidden" name="id" value={e.id} />
              <Button size="sm" variant="ghost" type="submit" className="justify-self-start text-destructive">
                Desativar
              </Button>
            </FormAcao>
          ) : (
            <FormAcao action={acaoReativarEmpresa} className="mt-2">
              <input type="hidden" name="id" value={e.id} />
              <Button size="sm" variant="ghost" type="submit" className="justify-self-start">
                Reativar
              </Button>
            </FormAcao>
          )}
        </>
      )}
    </Card>
  );
}

export default async function Gestao() {
  const gestor = await exigirGestor();
  const empresas = await listarEmpresas(getDbCentral(), new Date());
  return (
    <>
      <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur">
        <Moinho tamanho={32} />
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate text-sm font-medium">Gestão de empresas</div>
          <div className="truncate text-xs text-muted-foreground">{gestor.usuario}</div>
        </div>
        <BotaoTema />
        <form action={sair}>
          <Button variant="ghost" size="sm" type="submit">
            <LogOut className="h-4 w-4" /> Sair
          </Button>
        </form>
      </header>
      <main className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-4 p-3 sm:p-5">
        <PageTitle>Empresas</PageTitle>
        {empresas.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma empresa cadastrada.</p>}
        <div className="grid gap-4 md:grid-cols-2">
          {empresas.map((e) => (
            <CartaoDaEmpresa key={e.id} e={e} />
          ))}
        </div>
        <Card>
          <CardTitle>Nova empresa</CardTitle>
          <FormAcao action={acaoCriarEmpresa} limpar>
            <div className="grid items-start gap-3 md:grid-cols-2">
              <Label>
                Nome da empresa
                <Input name="nome" maxLength={80} placeholder="Ex.: Santos BNR" required />
              </Label>
              <Label>
                Código da empresa
                <Input name="codigo" minLength={3} maxLength={40} placeholder="Ex.: santos-bnr" autoComplete="off" autoCapitalize="none" spellCheck={false} required />
                <span className="text-xs font-normal text-muted-foreground">
                  Usado em todo login. Letras sem acento, números ou hífens. Não muda depois.
                </span>
              </Label>
              <Label className="md:col-span-2">
                Regime inicial
                <Select name="regime">
                  {REGIMES.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </Select>
                <span className="text-xs font-normal text-muted-foreground">
                  No CLT, Finanças PJ não aparece. O administrador informa o salário e pode mudar o regime em Configurações.
                </span>
              </Label>
              <Label>
                Nome do administrador
                <Input name="adminNome" autoComplete="off" required />
              </Label>
              <Label>
                Usuário do administrador (login)
                <Input name="adminUsuario" autoComplete="off" autoCapitalize="none" spellCheck={false} required />
              </Label>
              <Label>
                Senha inicial
                <Input name="senha" type="password" autoComplete="new-password" minLength={SENHA_MINIMA} required />
              </Label>
              <Label>
                Confirme a senha
                <Input name="confirmacao" type="password" autoComplete="new-password" required />
              </Label>
            </div>
            <p className="text-sm text-muted-foreground">
              A criação leva alguns segundos. Você conhece a senha inicial: peça ao administrador para trocá-la no primeiro
              acesso, em Trocar senha.
            </p>
            <Button type="submit" className="justify-self-start">
              Criar empresa
            </Button>
          </FormAcao>
        </Card>
      </main>
    </>
  );
}
