"use client";

import { Check } from "lucide-react";
import { useState, useTransition } from "react";
import type { Estado } from "@/lib/acao";
import { cn } from "@/lib/utils";

type Acao = (prev: Estado, fd: FormData) => Promise<Estado>;

export type DadosCelula = {
  linhaId: number;
  ano: number;
  mes: number;
  texto: string; // valor formatado para edição ("1.200,00") ou ""
  exibicao: string; // valor formatado para leitura
  editavel: boolean;
  despesa: boolean;
  pago: boolean;
  vencido: boolean;
  doPadrao: boolean;
  dica?: string;
};

/** Célula da planilha: edita o valor (salva ao sair do campo) e o status de pagamento. */
export function Celula({ d, salvar, marcar }: { d: DadosCelula; salvar: Acao; marcar: Acao }) {
  const [texto, setTexto] = useState(d.texto);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  const enviar = (acao: Acao, extra: Record<string, string>) =>
    iniciar(async () => {
      const fd = new FormData();
      fd.set("linhaId", String(d.linhaId));
      fd.set("ano", String(d.ano));
      fd.set("mes", String(d.mes));
      for (const [k, v] of Object.entries(extra)) fd.set(k, v);
      const r = await acao(null, fd);
      setErro(r?.erro ?? null);
      if (r?.erro) {
        setTexto(d.texto);
        window.alert(r.erro);
      }
    });

  const corStatus = d.pago ? "border-l-success" : d.vencido ? "border-l-destructive" : "border-l-transparent";

  if (!d.editavel) {
    return (
      <div
        className={cn("tabular border-l-2 border-l-transparent px-1 py-1 text-right text-muted-foreground", d.despesa && d.texto && corStatus)}
        title={d.dica ?? (d.pago ? "Pago" : d.vencido ? "Vencido" : undefined)}
      >
        {d.exibicao || "—"}
      </div>
    );
  }

  return (
    <div className={cn("flex items-center gap-0.5 border-l-2 border-l-transparent", d.despesa && d.texto && corStatus)} title={erro ?? undefined}>
      <input
        aria-label={`Valor ${d.mes}/${d.ano}`}
        value={texto}
        inputMode="decimal"
        disabled={pendente}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={() => texto !== d.texto && enviar(salvar, { valor: texto })}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        className={cn(
          "tabular h-7 w-full min-w-16 rounded border border-transparent bg-transparent px-1 text-right text-sm hover:border-border focus:border-ring focus:outline-none",
          d.doPadrao && "italic text-muted-foreground",
          d.vencido && "text-destructive",
          erro && "border-destructive",
        )}
      />
      {d.despesa && d.texto && (
        <button
          type="button"
          disabled={pendente}
          onClick={() => enviar(marcar, { pago: d.pago ? "0" : "1" })}
          className={cn(
            "flex h-5 w-5 shrink-0 items-center justify-center rounded border",
            d.pago ? "border-success bg-success text-card" : d.vencido ? "border-destructive" : "",
          )}
          aria-label={d.pago ? "Marcar como pendente" : "Marcar como pago"}
          title={d.pago ? "Pago — clique para voltar a pendente" : d.vencido ? "Vencido — clique para marcar como pago" : "Pendente — clique para marcar como pago"}
        >
          {d.pago && <Check className="h-3 w-3" />}
        </button>
      )}
      {erro && <span className="sr-only" role="alert">{erro}</span>}
    </div>
  );
}
