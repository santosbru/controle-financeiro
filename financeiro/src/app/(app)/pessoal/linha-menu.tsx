import Link from "next/link";
import { FormAcao } from "@/components/form-acao";
import { Button, Input, Label, Select } from "@/components/ui";
import { type AnoMes, compararMes, nomeMes, somarMeses } from "@/lib/datas";
import type { Decimal } from "@/lib/dinheiro";
import type { GrupoPessoal } from "@/generated/prisma/enums";
import { acaoEditarLinha, acaoEncerrarLinha, acaoExcluirLinha } from "./acoes";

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

/** Menu de ações da linha na tela Mês: mover, editar, encerrar, reabrir e excluir. */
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
    <div className="grid gap-4 md:hidden">
      <div className="flex items-center justify-between">
        <Button size="sm">Mover para cima</Button>
        <Button size="sm">Mover para baixo</Button>
      </div>
      <FormAcao action={acaoEditarLinha}>
        <input type="hidden" name="id" value={l.id} />
        <Input name="tipoOrigem" defaultValue={l.tipoOrigem} placeholder="Tipo/Origem" />
        <Input name="descricao" defaultValue={l.descricao} placeholder="Descrição" required />
        {l.grupo === "DESPESA" && (
          <Input
            name="diaVencimento"
            type="number"
            min={0}
            max={31}
            defaultValue={l.diaVencimento ?? ""}
            placeholder={`Dia de vencimento (padrão ${diaVencimentoPadrao})`}
          />
        )}
        <Button size="sm" type="submit">Salvar</Button>
      </FormAcao>
      <FormAcao action={acaoEncerrarLinha} confirmar="Encerrar a linha? Os valores a partir do mês escolhido serão apagados.">
        <input type="hidden" name="id" value={l.id} />
        <Label className="text-xs"><Select name="aPartirDe" className="h-8">{opcoesEncerrar(inicioJanela, ano).map((m) => (
          <option key={`${m.ano}-${m.mes}`} value={`${m.ano}-${m.mes}`}>
            {nomeMes(m)}
          </option>
        ))}</Select></Label>
        <Button size="sm" variant="outline" type="submit">Encerrar</Button>
      </FormAcao>
      <FormAcao action={acaoExcluirLinha} confirmar={`Excluir a linha "${l.descricao}" e todos os valores?`}>
        <input type="hidden" name="id" value={l.id} />
        <Button size="sm" variant="ghost" type="submit" className="text-destructive">Excluir linha</Button>
      </FormAcao>
      <Link href={urlRecorrentes} className="text-xs text-primary hover:underline">Recorrência e parcelamento ficam em Recorrentes.</Link>
    </div>
  );
}
