import { FormAcao } from "@/components/form-acao";
import { Button, buttonVariants, Card } from "@/components/ui";
import type { Apontamento } from "@/generated/prisma/client";
import { type AnoMes, formatarData } from "@/lib/datas";
import { diaNaoUtil } from "@/lib/feriados";
import { formatarDuracao, formatarHora } from "@/lib/horas";
import { acaoRegistrarLiveops } from "./acoes";

/** Lista os pendentes do mês para o administrador escolher o que lançar no LiveOps. */
export function RegistrarLiveops({ m, pendentes }: { m: AnoMes; pendentes: Apontamento[] }) {
  return (
    <Card>
      <details>
        <summary className={buttonVariants({ className: "list-none" })}>Registrar no LiveOps ({pendentes.length})</summary>
        <FormAcao action={acaoRegistrarLiveops} className="mt-3">
          <input type="hidden" name="ano" value={m.ano} />
          <input type="hidden" name="mes" value={m.mes} />
          {pendentes.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum apontamento pendente neste mês.</p>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                Confira o que será lançado, como mensagem privada, hora normal e perfil Abap. O LiveOps não permite desfazer por aqui.
              </p>
              <ul className="grid gap-1 text-sm">
                {pendentes.map((a) => {
                  const naoUtil = diaNaoUtil(a.data);
                  return (
                    <li key={a.id}>
                      <label className="flex items-start gap-2">
                        <input type="checkbox" name="ids" value={a.id} defaultChecked={!naoUtil} className="mt-1" />
                        <span>
                          <span className="tabular">
                            {formatarData(a.data)} {formatarHora(a.inicioMin)}–{formatarHora(a.fimMin)} ({formatarDuracao(a.minutos)})
                          </span>{" "}
                          · chamado {a.numeroChamado ?? "—"} · {a.descricao}
                          {naoUtil && (
                            <span className="block text-xs text-destructive">
                              Fim de semana ou feriado: seria lançado como hora normal.
                            </span>
                          )}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
              <Button type="submit" className="justify-self-start">
                Lançar selecionados
              </Button>
            </>
          )}
        </FormAcao>
      </details>
    </Card>
  );
}
