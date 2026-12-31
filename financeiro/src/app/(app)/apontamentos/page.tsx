import type { Metadata } from "next";
import { Fragment } from "react";
import { FormAcao } from "@/components/form-acao";
import { SeletorMes } from "@/components/seletor-mes";
import { Aviso, Badge, Button, Card, CardTitle, Input, Label, PageTitle, Select, Table, Td, Th } from "@/components/ui";
import { compararMes, dataDb, dataIso, formatarData, hoje, hojeDb, lerAnoMes, mesDe, nomeMes } from "@/lib/datas";
import { formatarBRL } from "@/lib/dinheiro";
import { formatarDuracao, formatarHora } from "@/lib/horas";
import { exigir, getDb } from "@/lib/sessao";
import { cn } from "@/lib/utils";
import { listarMes, resumoFechamento, STATUS_LABEL } from "@/modulos/apontamentos/servico";
import { acaoCancelarFechamento, acaoCriar, acaoEditar, acaoExcluir, acaoFechar, acaoStatus } from "./acoes";
import { OcultarValores } from "./ocultar-valores";
import { RegistrarLiveops } from "./registrar-liveops";
import { VerificarPortal } from "./verificar-portal";

export const metadata: Metadata = { title: "Apontamentos" };

const COR = { PENDENTE: "warning", LANCADO: "primary", OK: "success", COM_ERRO: "destructive" } as const;

const RESUMO_STATUS = [
  { chave: "OK", rotulo: "Horas OK" },
  { chave: "PENDENTE", rotulo: "Pendentes" },
  { chave: "LANCADO", rotulo: "Lançadas" },
  { chave: "COM_ERRO", rotulo: "Com Erro" },
] as const;

export default async function Apontamentos({ searchParams }: PageProps<"/apontamentos">) {
  const u = await exigir("apontamentos");
  const sp = await searchParams;
  const m = lerAnoMes(sp.ano, sp.mes, mesDe(hoje()));
  const db = await getDb();
  const [lista, r] = await Promise.all([listarMes(db, m), resumoFechamento(db, m)]);
  const bloqueado = r.fechado;
  const clt = r.regime === "CLT";
  // Data sugerida: hoje no mês corrente; dia 1 ao lançar em mês anterior.
  const dataPadrao = compararMes(m, mesDe(hoje())) < 0 ? dataIso(dataDb(m.ano, m.mes, 1)) : dataIso(hojeDb());

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PageTitle>Apontamentos</PageTitle>
        <SeletorMes m={m} base="/apontamentos" />
      </div>

      <section aria-label="Resumo de horas por status" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {RESUMO_STATUS.map((s) => {
          const t = r.porStatus[s.chave];
          return (
            <Card key={s.chave} className="py-3">
              <p className="text-xs text-muted-foreground">{s.rotulo}</p>
              <p className={cn("tabular text-xl font-semibold", s.chave === "COM_ERRO" && t.apontamentos > 0 && "text-destructive")}>
                {formatarDuracao(t.minutos)}
              </p>
              <p className="tabular text-xs text-muted-foreground">
                {t.apontamentos} {t.apontamentos === 1 ? "apontamento" : "apontamentos"}
                {s.chave === "OK" && !clt && " · entram no faturamento"}
              </p>
            </Card>
          );
        })}
      </section>

      {bloqueado && <Aviso>Este mês está fechado: os apontamentos são somente leitura.</Aviso>}

      {!bloqueado && (
        <Card>
          <CardTitle>Novo apontamento</CardTitle>
          <FormAcao action={acaoCriar}>
            <div className="grid gap-3 sm:grid-cols-[9rem_7rem_6rem_6rem_1fr_auto] sm:items-end">
              <Label>
                Data
                <Input key={dataPadrao} name="data" type="date" defaultValue={dataPadrao} max={dataIso(hojeDb())} required />
              </Label>
              <Label>
                Chamado
                <Input name="numeroChamado" inputMode="numeric" pattern="\d+" maxLength={20} placeholder="12345" required />
              </Label>
              <Label>
                Início
                <Input name="inicio" placeholder="08:00" pattern="\d{1,2}:\d{2}" required />
              </Label>
              <Label>
                Fim
                <Input name="fim" placeholder="12:00" pattern="\d{1,2}:\d{2}" required />
              </Label>
              <Label>
                Descrição
                <Input name="descricao" required />
              </Label>
              <Button type="submit">Adicionar</Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Use 24:00 para terminar à meia-noite. Trabalho que passa da meia-noite vira dois apontamentos.
            </p>
          </FormAcao>
        </Card>
      )}

      {!bloqueado && u.admin && (
        // A chave descarta o resumo da operação ao trocar de mês.
        <Fragment key={`${m.ano}-${m.mes}`}>
          <RegistrarLiveops m={m} pendentes={lista.filter((a) => a.status === "PENDENTE")} />
          <VerificarPortal m={m} lancados={r.porStatus.LANCADO.apontamentos} />
        </Fragment>
      )}

      <Card className="p-0">
        <Table>
          <thead>
            <tr>
              <Th>Data</Th>
              <Th>Horário</Th>
              <Th>Duração</Th>
              <Th>Chamado</Th>
              <Th>Descrição</Th>
              <Th>Status</Th>
              {!bloqueado && <Th className="text-right">Ações</Th>}
            </tr>
          </thead>
          <tbody>
            {lista.length === 0 && (
              <tr>
                <Td colSpan={7} className="py-6 text-center text-muted-foreground">
                  Nenhum apontamento em {nomeMes(m)}.
                </Td>
              </tr>
            )}
            {lista.map((a) => (
              <tr key={a.id}>
                <Td className="whitespace-nowrap">{formatarData(a.data)}</Td>
                <Td className="tabular whitespace-nowrap">
                  {formatarHora(a.inicioMin)}–{formatarHora(a.fimMin)}
                </Td>
                <Td className="tabular">{formatarDuracao(a.minutos)}</Td>
                <Td className="tabular whitespace-nowrap">{a.numeroChamado ?? "—"}</Td>
                <Td>
                  {a.descricao}
                  {a.motivoErro && <div className="text-xs text-destructive">Erro: {a.motivoErro}</div>}
                  {a.avisoIntegracao && <div className="text-xs text-muted-foreground">Aviso: {a.avisoIntegracao}</div>}
                </Td>
                <Td>
                  {bloqueado ? (
                    <Badge variant={COR[a.status]}>{STATUS_LABEL[a.status]}</Badge>
                  ) : (
                    <FormAcao action={acaoStatus} inline>
                      <input type="hidden" name="id" value={a.id} />
                      {/* A chave refaz o campo quando o status muda por outra ação (ex.: registro no LiveOps). */}
                      <Select key={a.status} name="status" defaultValue={a.status} className="h-8 w-28">
                        {Object.entries(STATUS_LABEL).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </Select>
                      <Input key={a.motivoErro ?? ""} name="motivoErro" placeholder="Motivo (se erro)" defaultValue={a.motivoErro ?? ""} className="h-8 w-36" />
                      <Button size="sm" variant="outline" type="submit">
                        OK
                      </Button>
                    </FormAcao>
                  )}
                </Td>
                {!bloqueado && (
                  <Td className="text-right">
                    <details className="inline-block text-left">
                      <summary className="cursor-pointer text-sm text-primary">Editar</summary>
                      <FormAcao action={acaoEditar} className="mt-2 w-64">
                        <input type="hidden" name="id" value={a.id} />
                        <Input name="data" type="date" defaultValue={dataIso(a.data)} required />
                        <Input
                          name="numeroChamado"
                          inputMode="numeric"
                          pattern="\d+"
                          maxLength={20}
                          placeholder="Chamado"
                          defaultValue={a.numeroChamado ?? ""}
                          required
                        />
                        <div className="flex gap-2">
                          <Input name="inicio" defaultValue={formatarHora(a.inicioMin)} required />
                          <Input name="fim" defaultValue={formatarHora(a.fimMin)} required />
                        </div>
                        <Input name="descricao" defaultValue={a.descricao} required />
                        <Button size="sm" type="submit">
                          Salvar
                        </Button>
                      </FormAcao>
                    </details>
                    <FormAcao action={acaoExcluir} inline confirmar="Excluir este apontamento?" className="ml-2">
                      <input type="hidden" name="id" value={a.id} />
                      <Button size="sm" variant="ghost" type="submit" className="text-destructive">
                        Excluir
                      </Button>
                    </FormAcao>
                  </Td>
                )}
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>

      <Card>
        <CardTitle>{clt ? "Horas OK por chamado em" : "Fechamento de"} {nomeMes(m)}</CardTitle>
        {clt ? (
          <p className="text-sm text-muted-foreground">
            Mês CLT: as horas servem para controle, sem valor nem fechamento.
            {r.porChamado.length === 0 && " Ainda não há horas OK."}
          </p>
        ) : (
          <div className="grid gap-1 text-sm">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <OcultarValores
                valorHora={r.valorHora ? formatarBRL(r.valorHora) : "não definido"}
                valor={r.valor ? formatarBRL(r.valor) : "—"}
              />
            </div>
            {r.comErro.length > 0 && (
              <div className="text-muted-foreground">{r.comErro.length} apontamento(s) Com Erro não entram no faturamento.</div>
            )}
          </div>
        )}
        {r.porChamado.length > 0 && (
          <div className="mt-3 overflow-x-auto">
            <Table>
              <thead>
                <tr>
                  <Th>Chamado</Th>
                  <Th className="text-right">Apontamentos</Th>
                  <Th className="text-right">Horas</Th>
                </tr>
              </thead>
              <tbody>
                {r.porChamado.map((c) => (
                  <tr key={c.numeroChamado ?? "sem-chamado"}>
                    <Td className="tabular whitespace-nowrap">{c.numeroChamado ?? "Sem chamado"}</Td>
                    <Td className="tabular text-right">{c.apontamentos}</Td>
                    <Td className="tabular text-right">{formatarDuracao(c.minutos)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
        {clt ? null : r.fechado ? (
          <FormAcao action={acaoCancelarFechamento} className="mt-3" confirmar="Cancelar o fechamento deste mês? O faturamento será apagado.">
            <input type="hidden" name="ano" value={m.ano} />
            <input type="hidden" name="mes" value={m.mes} />
            <p className="text-sm">
              Mês fechado. O cancelamento só é possível no último mês fechado e antes do registro da nota fiscal.
            </p>
            <Button variant="outline" type="submit" className="justify-self-start">
              Cancelar fechamento
            </Button>
          </FormAcao>
        ) : (
          <div className="mt-3 grid gap-2">
            {r.total === 0 && <Aviso>Não há apontamentos neste mês.</Aviso>}
            {r.pendentes.length > 0 && (
              <Aviso tipo="erro">
                Pendentes ou lançados que impedem o fechamento:{" "}
                {r.pendentes.map((a) => `${formatarData(a.data)} ${formatarHora(a.inicioMin)} (chamado ${a.numeroChamado ?? "—"})`).join(", ")}
              </Aviso>
            )}
            {r.anterioresAbertos.length > 0 && (
              <Aviso tipo="erro">
                Feche antes: {r.anterioresAbertos.map((x) => nomeMes(x)).join(", ")}.
              </Aviso>
            )}
            {!r.valorHora && <Aviso tipo="erro">Defina o valor da hora em Configurações.</Aviso>}
            <FormAcao
              action={acaoFechar}
              confirmar={`Fechar ${nomeMes(m)}? Será criado o faturamento de ${r.valor ? formatarBRL(r.valor) : "—"} (${formatarDuracao(r.minutos)}).`}
            >
              <input type="hidden" name="ano" value={m.ano} />
              <input type="hidden" name="mes" value={m.mes} />
              <Button type="submit" variant="accent" className="justify-self-start">
                Fechar mês
              </Button>
            </FormAcao>
          </div>
        )}
      </Card>
    </div>
  );
}
