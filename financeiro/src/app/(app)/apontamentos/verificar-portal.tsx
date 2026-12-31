import { FormAcao } from "@/components/form-acao";
import { Button, Card } from "@/components/ui";
import type { AnoMes } from "@/lib/datas";
import { acaoVerificarPortal } from "./acoes";

/** Consulta no portal a aprovação dos lançados do mês. Continua na tela sem lançados, para manter o resumo visível. */
export function VerificarPortal({ m, lancados }: { m: AnoMes; lancados: number }) {
  return (
    <Card>
      <FormAcao action={acaoVerificarPortal}>
        <input type="hidden" name="ano" value={m.ano} />
        <input type="hidden" name="mes" value={m.mes} />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={lancados === 0}>
            Verificar no portal ({lancados})
          </Button>
          <p className="text-sm text-muted-foreground">
            {lancados === 0
              ? "Nenhum apontamento lançado neste mês."
              : "Consulta a aprovação dos apontamentos Lançado. Nada é alterado no portal."}
          </p>
        </div>
      </FormAcao>
    </Card>
  );
}
