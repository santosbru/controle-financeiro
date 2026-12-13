"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui";

/** Mostra ou oculta os valores financeiros do fechamento. Começa oculto para proteger o sigilo. */
export function OcultarValores({ valorHora, valor }: { valorHora: string; valor: string }) {
  const [oculto, setOculto] = useState(true);
  const rotulo = oculto ? "Mostrar valores" : "Ocultar valores";
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <span>
        Valor/hora: <strong className="tabular">{oculto ? "R$ ****" : valorHora}</strong>
      </span>
      <span aria-hidden className="text-muted-foreground">
        ·
      </span>
      <span>
        Valor do faturamento: <strong className="tabular">{oculto ? "R$ ****" : valor}</strong>
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-7 w-7"
        onClick={() => setOculto((v) => !v)}
        aria-label={rotulo}
        title={rotulo}
        aria-pressed={oculto}
      >
        {oculto ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
      </Button>
    </span>
  );
}
