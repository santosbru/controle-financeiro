import Link from "next/link";
import { FormAcao } from "@/components/form-acao";
import { Button, Input, Label, Select } from "@/components/ui";
import { type AnoMes, compararMes, nomeMes, somarMeses } from "@/lib/datas";
import type { Decimal } from "@/lib/dinheiro";
import type { GrupoPessoal } from "@/generated/prisma/enums";
import { acaoEditarLinha, acaoEncerrarLinha, acaoExcluirLinha, acaoMoverLinha } from "./acoes";

export type LinhaComMenu = {
  id: number;
  grupo: GrupoPessoal;
  tipoOrigem: string;
  descricao: string;
  diaVencimento: number | null;
  sistema: string | null;
  encerradaAno: number | null;
  encerradaMes: number | null;
  valorPadrao: Decimal | null;
};

/** Meses editáveis visíveis para encerrar a linha (do início da janela até dezembro do ano exibido + 1). */
function opcoesEncerrar(inicio: AnoMes, ano: number) {
  const fim = { ano: Math.max(ano, inicio.ano) + 1, mes: 12 };
  const r: AnoMes[] = [];
  for (let m = inicio; compararMes(m, fim) <= 0 && r.length < 24; m = somarMeses(m, 1)) r.push(m);
  return r;
}

function BotaoMover({ id, direcao, descricao }: { id: number; direcao: "cima" | "baixo"; descricao: string }) {
  return (
    <FormAcao action={acaoMoverLinha} inline silencioso>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="direcao" value={direcao} />
      <Button
        size="sm"
        variant="ghost"
        type="submit"
        aria-label={`Mover ${descricao} para ${direcao === "cima" ? "cima" : "baixo"}`}
        title={`Mover para ${direcao === "cima" ? "cima" : "baixo"}`}
      >
        {direcao === "cima" ? "↑" : "↓"}
      </Button>
    </FormAcao>
  );
}

/** Ações da linha na tela Mês: mover, editar, encerrar e excluir (formulários inline, sem popup). */
export function MenuLinha({
  l,
  inicioJanela,
  ano,
  diaVencimentoPadrao,
  urlRecorrentes,
}: {
  l: LinhaComMenu;
  inicioJanela: AnoMes;
  ano: number;
  diaVencimentoPadrao: number;
  urlRecorrentes: string;
}) {
  if (l.sistema) {
    return (
      <span className="text-xs text-muted-foreground" title="Linha mantida pelo sistema">
        PJ
      </span>
    );
  }
  return (
    <div className="flex flex-wrap items-start justify-end gap-1">
      <BotaoMover id={l.id} direcao="cima" descricao={l.descricao} />
      <BotaoMover id={l.id} direcao="baixo" descricao={l.descricao} />
      <details className="text-left">
        <summary className="inline-flex h-8 cursor-pointer list-none items-center rounded-md px-2 text-xs font-medium text-primary hover:bg-muted">
          Editar
        </summary>
        <div className="mt-2 grid w-64 gap-3 rounded-md border bg-muted/30 p-2">
          <FormAcao action={acaoEditarLinha}>
            <input type="hidden" name="id" value={l.id} />
            <Label className="text-xs">
              Tipo/Origem
              <Input name="tipoOrigem" defaultValue={l.tipoOrigem} placeholder="Tipo/Origem" className="h-8" />
            </Label>
            <Label className="text-xs">
              Descrição
              <Input name="descricao" defaultValue={l.descricao} placeholder="Descrição" required className="h-8" />
            </Label>
            {l.grupo === "DESPESA" && (
              <Label className="text-xs">
                Dia de vencimento (padrão {diaVencimentoPadrao})
                <Input
                  name="diaVencimento"
                  type="number"
                  min={0}
                  max={31}
                  defaultValue={l.diaVencimento ?? ""}
                  className="h-8"
                />
              </Label>
            )}
            <Button size="sm" type="submit" className="justify-self-start">
              Salvar
            </Button>
          </FormAcao>
          <FormAcao action={acaoEncerrarLinha} confirmar="Encerrar a linha? Os valores a partir do mês escolhido serão apagados.">
            <input type="hidden" name="id" value={l.id} />
            <Label className="text-xs">
              Encerrar a partir de
              <Select name="aPartirDe" className="h-8">
                {opcoesEncerrar(inicioJanela, ano).map((m) => (
                  <option key={`${m.ano}-${m.mes}`} value={`${m.ano}-${m.mes}`}>
                    {nomeMes(m)}
                  </option>
                ))}
              </Select>
            </Label>
            <Button size="sm" variant="outline" type="submit" className="justify-self-start">
              Encerrar
            </Button>
          </FormAcao>
          <FormAcao action={acaoExcluirLinha} confirmar={`Excluir a linha "${l.descricao}" e todos os valores?`}>
            <input type="hidden" name="id" value={l.id} />
            <Button size="sm" variant="ghost" type="submit" className="justify-self-start text-destructive">
              Excluir linha
            </Button>
          </FormAcao>
          <Link href={urlRecorrentes} className="text-xs text-primary hover:underline">
            Recorrência e parcelamento ficam em Recorrentes.
          </Link>
        </div>
      </details>
    </div>
  );
}
