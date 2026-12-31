"use client";

import { useState } from "react";
import { FormAcao } from "@/components/form-acao";
import { Button, Input, Label } from "@/components/ui";
import type { Regime } from "@/modulos/empresas/regras";
import { acaoSalvarRegime } from "../acoes";

const OPCOES = [
  { regime: "PJ", texto: "recebe pelas horas apontadas" },
  { regime: "CLT", texto: "recebe um salário fixo por mês" },
] as const;

type Props = {
  /** Regime do mês corrente. */
  atual: Regime;
  valorHora: string;
  salario: string;
  /** Mês corrente e primeiro mês em que uma mudança pode começar ("AAAA-MM"). */
  mes: string;
  minimo: string;
  /** Quantidade de itens no histórico. */
  mudancas: number;
};

/** Escolha entre PJ e CLT, com os campos de cada regime. */
export function FormRegime({ atual, valorHora, salario, mes, minimo, mudancas }: Props) {
  const [regime, setRegime] = useState(atual);
  // Quando uma mudança é removida, o formulário recomeça com o que voltou a valer, sem a mensagem de quando ela foi salva.
  const [total, setTotal] = useState(mudancas);
  const [removidas, setRemovidas] = useState(0);
  if (mudancas !== total) {
    setTotal(mudancas);
    if (mudancas < total) {
      setRegime(atual);
      setRemovidas(removidas + 1);
    }
  }
  return (
    <FormAcao key={removidas} action={acaoSalvarRegime}>
      <div role="radiogroup" aria-label="Regime de trabalho" className="grid gap-2 text-sm">
        {OPCOES.map((o) => (
          <label key={o.regime} className="flex items-center gap-2">
            <input
              type="radio"
              name="regime"
              value={o.regime}
              checked={regime === o.regime}
              onChange={() => setRegime(o.regime)}
              className="h-4 w-4 accent-primary"
            />
            <span>
              <strong className="font-medium">{o.regime}</strong>: {o.texto}
            </span>
          </label>
        ))}
      </div>
      {/* As chaves separam os campos: sem elas, um herdaria o valor digitado no outro. */}
      {regime === "PJ" ? (
        <Label key="valorHora">
          Valor da hora (R$)
          <Input name="valorHora" inputMode="decimal" defaultValue={valorHora} placeholder="0,00" required />
          <span className="text-xs font-normal text-muted-foreground">
            Usado nos próximos fechamentos. Faturamentos já gerados mantêm o valor da época.
          </span>
        </Label>
      ) : (
        <Label key="salario">
          Salário mensal líquido (R$)
          <Input name="salario" inputMode="decimal" defaultValue={salario} placeholder="0,00" required />
          <span className="text-xs font-normal text-muted-foreground">
            Entra na linha Salário de Finanças pessoais em todos os meses CLT. O sistema não calcula descontos.
          </span>
        </Label>
      )}
      {(regime === "CLT" || atual === "CLT") && (
        <Label>
          A partir de
          <Input name="inicio" type="month" min={minimo} defaultValue={mes} required />
          <span className="text-xs font-normal text-muted-foreground">
            O mês anterior, o corrente ou um futuro. Os meses antes dele não mudam.
          </span>
        </Label>
      )}
      <Button type="submit" className="justify-self-start">
        Salvar
      </Button>
    </FormAcao>
  );
}
