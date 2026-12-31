import type { Metadata } from "next";
import Link from "next/link";
import { AvisoSalario } from "@/components/aviso-salario";
import { FormAcao } from "@/components/form-acao";
import { SeletorMes } from "@/components/seletor-mes";
import { Badge, Button, Card, CardTitle, Input, Label, PageTitle, Select, Table, Td, Th } from "@/components/ui";
import { type AnoMes, formatarData, hoje, lerAnoMes, mesDe, mesIso, nomeMes } from "@/lib/datas";
import { formatarBRL, formatarNumero } from "@/lib/dinheiro";
import type { Db } from "@/lib/db";
import { exigir, getDb } from "@/lib/sessao";
import { cn } from "@/lib/utils";
import {
  type Compromisso,
  compromissosPessoais,
  inicioJanela,
  type LinhaDoMes,
  mesDoAno,
  type MesDoAno,
  mesEditavel,
} from "@/modulos/financas-pessoais/servico";
import {
  acaoAdicionarAvulsa,
  acaoCriarCompromisso,
  acaoEditarCompromisso,
  acaoEncerrarCompromisso,
  acaoExcluirLinha,
  acaoPago,
  acaoReabrirLinha,
  acaoValor,
} from "../acoes";
import { Celula, type DadosCelula } from "../celula";
import { MenuLinha } from "../linha-menu";

export const metadata: Metadata = { title: "Mês" };

const STATUS = { PAGO: ["Pago", "success"], PENDENTE: ["Pendente", "warning"], VENCIDO: ["Vencido", "destructive"] } as const;
const SITUACAO = { ATIVO: ["Ativo", "success"], ENCERRADO: ["Encerrado", "default"], ENCERRADA: ["Linha encerrada", "default"], SISTEMA: ["Sistema", "primary"] } as const;

/** De onde vem o valor da linha Salário, conforme o regime do mês. */
const ORIGEM_SALARIO: Record<string, string> = {
  PJ: "Valor vindo de Finanças PJ (transferências para o pessoal). Corrija na PJ.",
  CLT: "Valor vindo do salário em Configurações, somado às transferências da PJ no mês, se houver. Corrija em Configurações.",
};

const BASE = "/pessoal/despesas";

function urlAba(m: AnoMes, aba: "mes" | "recorrentes") {
  return `${BASE}?ano=${m.ano}&mes=${m.mes}&aba=${aba}`;
}

function dadosCelula(l: LinhaDoMes, m: AnoMes): DadosCelula {
  return {
    linhaId: l.linhaId,
    ano: m.ano,
    mes: m.mes,
    texto: l.valor ? formatarNumero(l.valor) : "",
    exibicao: l.valor ? formatarBRL(l.valor) : "",
    editavel: l.editavel,
    despesa: l.grupo === "DESPESA",
    pago: l.pago,
    vencido: l.vencido,
    doPadrao: l.doPadrao,
    dica: l.sistema ? ORIGEM_SALARIO[l.tipoOrigem] : undefined,
  };
}

/** A `key` recria a célula ao trocar de mês ou de valor; sem ela o campo manteria o texto do mês anterior. */
function CelulaDoMes({ l, m }: { l: LinhaDoMes; m: AnoMes }) {
  const d = dadosCelula(l, m);
  return <Celula key={`${m.ano}-${m.mes}-${d.texto}`} d={d} salvar={acaoValor} marcar={acaoPago} />;
}

function Abas({ m, aba }: { m: AnoMes; aba: "mes" | "recorrentes" }) {
  const item = (id: "mes" | "recorrentes", nome: string) => (
    <Link
      href={urlAba(m, id)}
      className={cn(
        "rounded-md px-3 py-1.5 text-sm",
        aba === id ? "bg-button text-button-foreground" : "border hover:bg-muted",
      )}
      aria-current={aba === id ? "page" : undefined}
    >
      {nome}
    </Link>
  );
  return (
    <div className="flex flex-wrap gap-2">
      {item("mes", "Do mês")}
      {item("recorrentes", "Recorrentes")}
    </div>
  );
}

function Totais({ mes }: { mes: MesDoAno }) {
  return (
    <Card className="grid gap-x-8 gap-y-1 p-3 text-sm sm:grid-cols-2">
      <div className="flex justify-between">
        <span>Total de despesas</span>
        <span className="tabular font-semibold">{formatarBRL(mes.totalDespesas)}</span>
      </div>
      <div className="flex justify-between">
        <span>Total de receitas</span>
        <span className="tabular font-semibold">{formatarBRL(mes.totalReceitas)}</span>
      </div>
      <div className="flex justify-between">
        <span>Resultado</span>
        <span className="tabular font-semibold">{formatarBRL(mes.resultado)}</span>
      </div>
      <div className="flex justify-between">
        <span>Saldo acumulado</span>
        <span className="tabular font-semibold">{formatarBRL(mes.saldoAcumulado)}</span>
      </div>
    </Card>
  );
}

function TabelaDespesas({ mes, m }: { mes: Awaited<ReturnType<typeof mesDoAno>>; m: AnoMes }) {
  return (
    <Card className="p-0">
      <CardTitle className="px-3 pt-3 text-sm uppercase">Despesas</CardTitle>
      <Table>
        <thead>
          <tr>
            <Th>Vencimento</Th>
            <Th>Descrição</Th>
            <Th>Tipo/Origem</Th>
            <Th className="text-right">Valor</Th>
            <Th>Status</Th>
            <Th className="text-right">%</Th>
            <Th className="text-right">Ações</Th>
          </tr>
        </thead>
        <tbody>
          {mes.despesas.length === 0 && (
            <tr>
              <Td colSpan={7} className="py-6 text-center text-muted-foreground">
                Nenhuma despesa em {nomeMes(m)}.
              </Td>
            </tr>
          )}
          {mes.despesas.map((d) => (
            <tr key={d.linhaId} className={d.status === "VENCIDO" ? "bg-destructive/5" : ""}>
              <Td className="whitespace-nowrap">{formatarData(d.vencimento) || "—"}</Td>
              <Td>
                {d.descricao}
                {d.doPadrao && <span className="ml-1 text-xs text-muted-foreground">(valor do compromisso)</span>}
              </Td>
              <Td className="text-muted-foreground">{d.tipoOrigem || "—"}</Td>
              <Td className="min-w-28">
                <CelulaDoMes l={d} m={m} />
                {d.pagoEm && <div className="text-right text-xs text-muted-foreground">pago em {formatarData(d.pagoEm)}</div>}
              </Td>
              <Td>
                {d.status ? <Badge variant={STATUS[d.status][1]}>{STATUS[d.status][0]}</Badge> : <span className="text-muted-foreground">—</span>}
              </Td>
              <Td className="tabular text-right text-muted-foreground">{d.percentual || "—"}</Td>
              <Td className="text-right">
                <MenuLinha
                  l={d}
                  inicioJanela={mes.inicioJanela}
                  m={m}
                  diaVencimentoPadrao={mes.diaVencimentoPadrao}
                  urlRecorrentes={urlAba(m, "recorrentes")}
                />
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

function TabelaReceitas({ mes, m }: { mes: Awaited<ReturnType<typeof mesDoAno>>; m: AnoMes }) {
  return (
    <Card className="p-0">
      <CardTitle className="px-3 pt-3 text-sm uppercase">Receitas</CardTitle>
      <Table>
        <thead>
          <tr>
            <Th>Descrição</Th>
            <Th>Tipo/Origem</Th>
            <Th className="text-right">Valor</Th>
            <Th className="text-right">Ações</Th>
          </tr>
        </thead>
        <tbody>
          {mes.receitas.length === 0 && (
            <tr>
              <Td colSpan={4} className="py-6 text-center text-muted-foreground">
                Nenhuma receita em {nomeMes(m)}.
              </Td>
            </tr>
          )}
          {mes.receitas.map((r) => (
            <tr key={r.linhaId}>
              <Td>
                {r.descricao}
                {r.doPadrao && <span className="ml-1 text-xs text-muted-foreground">(valor do compromisso)</span>}
                {r.sistema && <span className="ml-1 rounded bg-muted px-1 text-[10px] uppercase">Sistema</span>}
              </Td>
              <Td className="text-muted-foreground">{r.tipoOrigem || "—"}</Td>
              <Td className="min-w-28">
                <CelulaDoMes l={r} m={m} />
              </Td>
              <Td className="text-right">
                <MenuLinha
                  l={r}
                  inicioJanela={mes.inicioJanela}
                  m={m}
                  diaVencimentoPadrao={mes.diaVencimentoPadrao}
                  urlRecorrentes={urlAba(m, "recorrentes")}
                />
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

function FormNovaLinha({ m }: { m: AnoMes }) {
  return (
    <Card>
      <CardTitle>Nova linha em {nomeMes(m)}</CardTitle>
      <FormAcao action={acaoAdicionarAvulsa} limpar>
        <input type="hidden" name="ano" value={m.ano} />
        <input type="hidden" name="mes" value={m.mes} />
        <div className="grid gap-3 sm:grid-cols-3 sm:items-end lg:grid-cols-5">
          <Label>
            Grupo
            <Select name="grupo" defaultValue="DESPESA">
              <option value="DESPESA">Despesa</option>
              <option value="RECEITA">Receita</option>
            </Select>
          </Label>
          <Label>
            Tipo/Origem
            <Input name="tipoOrigem" placeholder="Ex.: Casa" />
          </Label>
          <Label>
            Descrição
            <Input name="descricao" placeholder="Ex.: Presente" required />
          </Label>
          <Label>
            Valor
            <Input name="valor" inputMode="decimal" placeholder="0,00" required />
          </Label>
          <Label>
            Dia de vencimento (opcional)
            <Input name="diaVencimento" type="number" min={0} max={31} placeholder="Padrão das configurações" />
          </Label>
        </div>
        <Button type="submit" className="justify-self-start">
          Adicionar linha
        </Button>
      </FormAcao>
      <p className="mt-2 text-xs text-muted-foreground">
        A linha aparece só em {nomeMes(m)}. Para contas de todo mês, mesmo com valor variável, ou parceladas, use{" "}
        <Link href={urlAba(m, "recorrentes")} className="text-primary hover:underline">
          Recorrentes
        </Link>
        .
      </p>
    </Card>
  );
}

function LinhaCompromisso({ c }: { c: Compromisso }) {
  const sistema = c.sistema != null;
  const semCompromisso = !sistema && !c.valorPadrao;
  const valor = sistema ? c.valorMesAtual : semCompromisso ? null : c.valorPadrao;
  return (
    <tr>
      <Td>
        <div>{c.descricao}</div>
        <div className="text-xs text-muted-foreground">{c.tipoOrigem || "—"}</div>
      </Td>
      <Td className="tabular">
        {valor ? formatarBRL(valor) : "—"}
        {sistema && <div className="text-xs text-muted-foreground">valor do mês</div>}
      </Td>
      <Td className="whitespace-nowrap">{c.inicio ? nomeMes(c.inicio) : "—"}</Td>
      <Td className="whitespace-nowrap">{c.fim ? nomeMes(c.fim) : sistema || semCompromisso ? "—" : "sem fim"}</Td>
      <Td>
        {semCompromisso ? (
          <Badge>Sem recorrência</Badge>
        ) : (
          <Badge variant={SITUACAO[c.situacao][1]}>{SITUACAO[c.situacao][0]}</Badge>
        )}
      </Td>
      <Td className="tabular text-right">
        {c.fim ? (
          <>
            <div>Total {formatarBRL(c.totalContratado)}</div>
            <div className="text-xs text-muted-foreground">Restante {formatarBRL(c.restante)}</div>
          </>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </Td>
      <Td className="text-right">
        {sistema ? (
          <span className="text-xs text-muted-foreground" title="Linha mantida pelo sistema">
            Somente leitura
          </span>
        ) : c.encerrada ? (
          <div className="flex flex-wrap items-start justify-end gap-1">
            <FormAcao action={acaoReabrirLinha} inline silencioso>
              <input type="hidden" name="id" value={c.linhaId} />
              <Button size="sm" variant="outline" type="submit" title="Voltar a usar a linha; depois configure o compromisso em Editar">
                Reabrir
              </Button>
            </FormAcao>
            <FormAcao action={acaoExcluirLinha} inline confirmar={`Excluir a linha "${c.descricao}" e todos os valores?`}>
              <input type="hidden" name="id" value={c.linhaId} />
              <Button size="sm" variant="ghost" type="submit" className="text-destructive">
                Excluir
              </Button>
            </FormAcao>
          </div>
        ) : (
          <div className="flex flex-wrap items-start justify-end gap-1">
            <details className="text-left">
              <summary className="inline-flex h-8 cursor-pointer list-none items-center rounded-md px-2 text-xs font-medium text-primary hover:bg-muted">
                Editar
              </summary>
              <div className="mt-2 grid w-64 gap-3 rounded-md border bg-muted/30 p-2">
                <FormAcao action={acaoEditarCompromisso}>
                  <input type="hidden" name="id" value={c.linhaId} />
                  <Label className="text-xs">
                    Valor
                    <Input name="valor" defaultValue={c.valorPadrao ? formatarNumero(c.valorPadrao) : ""} inputMode="decimal" placeholder="0,00" />
                  </Label>
                  <Label className="text-xs">
                    Início
                    <Input name="inicio" type="month" defaultValue={c.inicio ? mesIso(c.inicio) : ""} />
                  </Label>
                  <Label className="text-xs">
                    Fim (vazio = sem fim)
                    <Input name="fim" type="month" defaultValue={c.fim ? mesIso(c.fim) : ""} />
                  </Label>
                  <Button size="sm" type="submit">
                    Salvar
                  </Button>
                </FormAcao>
                {semCompromisso ? (
                  <p className="text-xs text-muted-foreground">
                    Preencha valor e início para transformar a linha em recorrência, ou valor, início e fim para parcelar.
                  </p>
                ) : (
                  <FormAcao
                    action={acaoEncerrarCompromisso}
                    confirmar="Encerrar o compromisso? Os valores já lançados são mantidos e os meses futuros gerados por ele são removidos."
                  >
                    <input type="hidden" name="id" value={c.linhaId} />
                    <Button size="sm" variant="outline" type="submit">
                      Encerrar compromisso
                    </Button>
                  </FormAcao>
                )}
              </div>
            </details>
            <FormAcao action={acaoExcluirLinha} inline confirmar={`Excluir a linha "${c.descricao}" e todos os valores?`}>
              <input type="hidden" name="id" value={c.linhaId} />
              <Button size="sm" variant="ghost" type="submit" className="text-destructive">
                Excluir
              </Button>
            </FormAcao>
          </div>
        )}
      </Td>
    </tr>
  );
}

function GrupoCompromissos({ titulo, lista }: { titulo: string; lista: Compromisso[] }) {
  return (
    <Card className="p-0">
      <CardTitle className="px-3 pt-3 text-sm uppercase">{titulo}</CardTitle>
      <Table>
        <thead>
          <tr>
            <Th>Descrição</Th>
            <Th>Valor</Th>
            <Th>Início</Th>
            <Th>Fim</Th>
            <Th>Situação</Th>
            <Th className="text-right">Dívida</Th>
            <Th />
          </tr>
        </thead>
        <tbody>
          {lista.length === 0 && (
            <tr>
              <Td colSpan={7} className="py-6 text-center text-muted-foreground">
                Nenhum compromisso de {titulo.toLowerCase()}.
              </Td>
            </tr>
          )}
          {lista.map((c) => (
            <LinhaCompromisso key={c.linhaId} c={c} />
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

function FormNovoCompromisso({ m, inicioJanela }: { m: AnoMes; inicioJanela: AnoMes }) {
  return (
    <Card>
      <CardTitle>Novo compromisso</CardTitle>
      <FormAcao action={acaoCriarCompromisso} limpar>
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
          <Label>
            Grupo
            <Select name="grupo" defaultValue="DESPESA">
              <option value="DESPESA">Despesa</option>
              <option value="RECEITA">Receita</option>
            </Select>
          </Label>
          <Label>
            Tipo/Origem
            <Input name="tipoOrigem" placeholder="Ex.: Casa" />
          </Label>
          <Label>
            Descrição
            <Input name="descricao" placeholder="Ex.: Internet" required />
          </Label>
          <Label>
            Valor
            <Input name="valor" inputMode="decimal" placeholder="0,00" required />
          </Label>
          <Label>
            Início
            <Input name="inicio" type="month" defaultValue={mesIso(m)} required />
          </Label>
          <Label>
            Fim (opcional)
            <Input name="fim" type="month" />
          </Label>
          <Label>
            Dia de vencimento (opcional)
            <Input name="diaVencimento" type="number" min={0} max={31} placeholder="Padrão das configurações" />
          </Label>
        </div>
        <Button type="submit" className="justify-self-start">
          Adicionar compromisso
        </Button>
      </FormAcao>
      <p className="mt-2 text-xs text-muted-foreground">
        Sem fim: recorrência que continua todo mês. Com fim: parcelamento do início ao fim, inclusive.
      </p>
      <p className="text-xs text-muted-foreground">
        Início anterior a {nomeMes(inicioJanela)}: os meses já bloqueados não são alterados; o valor começa em{" "}
        {nomeMes(inicioJanela)}.
      </p>
    </Card>
  );
}

function Recorrentes({
  c,
  m,
  inicio,
}: {
  c: Awaited<ReturnType<typeof compromissosPessoais>>;
  m: AnoMes;
  inicio: AnoMes;
}) {
  return (
    <div className="grid grid-cols-1 gap-4">
      <p className="text-sm text-muted-foreground">
        Compromissos do mês de {nomeMes(c.mesAtual)}. Recorrências sem fim continuam todo mês; parcelamentos têm início e
        fim. Linhas avulsas ficam somente nos meses em que têm valor. Valores já lançados continuam editáveis mês a mês na sub-aba{" "}
        <Link href={urlAba(m, "mes")} className="text-primary hover:underline">
          Do mês
        </Link>
        .
      </p>
      <FormNovoCompromisso m={m} inicioJanela={inicio} />
      <GrupoCompromissos titulo="Despesas" lista={c.despesas} />
      <GrupoCompromissos titulo="Receitas" lista={c.receitas} />
      {c.foraDeUso.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-medium">Fora de uso ({c.foraDeUso.length})</summary>
          <p className="my-2 text-sm text-muted-foreground">
            Linhas encerradas ou sem nenhum valor. Configure um compromisso em Editar, reabra ou exclua.
          </p>
          <GrupoCompromissos titulo="Fora de uso" lista={c.foraDeUso} />
        </details>
      )}
      <Card className="grid gap-1 p-3 text-sm">
        <div className="flex justify-between">
          <span>Compromisso recorrente / mês</span>
          <span className="tabular font-semibold">{formatarBRL(c.totalRecorrenteMes)}</span>
        </div>
        <div className="flex justify-between">
          <span>Dívida parcelada restante</span>
          <span className="tabular font-semibold">{formatarBRL(c.totalDividaRestante)}</span>
        </div>
      </Card>
    </div>
  );
}

export default async function MesPessoal({ searchParams }: PageProps<"/pessoal/despesas">) {
  const u = await exigir("financas-pessoais");
  const sp = await searchParams;
  const agora = new Date();
  const m = lerAnoMes(sp.ano, sp.mes, mesDe(hoje(agora)));
  const aba = sp.aba === "recorrentes" ? "recorrentes" : "mes";
  const ctx = { usuarioId: u.id, agora };
  const db = await getDb();

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PageTitle>Mês</PageTitle>
        <SeletorMes m={m} base={BASE} aba={aba} />
      </div>
      <Abas m={m} aba={aba} />
      {aba === "mes" ? <ConteudoMes db={db} m={m} ctx={ctx} /> : <ConteudoRecorrentes db={db} m={m} ctx={ctx} />}
    </div>
  );
}

async function ConteudoMes({
  db,
  m,
  ctx,
}: {
  db: Db;
  m: AnoMes;
  ctx: { usuarioId: number; agora: Date };
}) {
  const mes = await mesDoAno(db, m, ctx);
  const editavel = mesEditavel(m, ctx.agora);
  return (
    <div className="grid grid-cols-1 gap-4">
      <p className="text-sm text-muted-foreground">
        Aqui você edita despesas, receitas, valores e pagamentos de {nomeMes(m)}.
        {!editavel && " Este mês está fora da janela de edição e aparece somente para leitura."}
      </p>
      <AvisoSalario />
      <TabelaDespesas mes={mes} m={m} />
      <TabelaReceitas mes={mes} m={m} />
      <Totais mes={mes} />
      {editavel && <FormNovaLinha m={m} />}
    </div>
  );
}

async function ConteudoRecorrentes({
  db,
  m,
  ctx,
}: {
  db: Db;
  m: AnoMes;
  ctx: { usuarioId: number; agora: Date };
}) {
  const c = await compromissosPessoais(db, ctx);
  return <Recorrentes c={c} m={m} inicio={inicioJanela(ctx.agora)} />;
}
