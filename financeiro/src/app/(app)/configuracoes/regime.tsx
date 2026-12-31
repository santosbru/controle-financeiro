import { FormAcao } from "@/components/form-acao";
import { Badge, Button, Card, CardTitle } from "@/components/ui";
import { compararMes, hoje, mesDe, mesIso, nomeMes } from "@/lib/datas";
import { formatarBRL, formatarNumero } from "@/lib/dinheiro";
import { getDb } from "@/lib/sessao";
import { obterConfiguracao } from "@/modulos/configuracoes/servico";
import { inicioPermitido } from "@/modulos/regime/mudanca";
import { listarVigencias, vigenciaDoMes } from "@/modulos/regime/vigencias";
import { acaoRemoverMudanca } from "../acoes";
import { FormRegime } from "./form-regime";

export async function CartaoRegime() {
  const db = await getDb();
  const [{ valorHora }, vigencias] = await Promise.all([obterConfiguracao(db), listarVigencias(db)]);
  const agora = new Date();
  const mes = mesDe(hoje(agora));
  const minimo = inicioPermitido(agora);
  const atual = vigenciaDoMes(vigencias, mes);

  return (
    <Card>
      <CardTitle>Regime de trabalho</CardTitle>
      <FormRegime
        atual={atual.regime}
        valorHora={valorHora ? formatarNumero(valorHora) : ""}
        salario={atual.salario ? formatarNumero(atual.salario) : ""}
        mes={mesIso(mes)}
        minimo={mesIso(minimo)}
        mudancas={vigencias.length}
      />
      {vigencias.length > 0 && (
        <div className="mt-4 border-t pt-3">
          <h3 className="mb-2 text-sm font-medium">Histórico</h3>
          <ul className="grid gap-2 text-sm">
            {vigencias.toReversed().map((v, i) => {
              const inicial = i === vigencias.length - 1;
              return (
                <li key={mesIso(v)} className="flex min-h-8 flex-wrap items-center gap-x-2 gap-y-1">
                  <span>
                    {inicial ? "Início" : nomeMes(v)}: <strong className="font-medium">{v.regime}</strong>
                    {v.regime === "CLT" && `, ${v.salario ? formatarBRL(v.salario) : "salário não informado"}`}
                  </span>
                  {compararMes(v, mes) > 0 && <Badge variant="primary">Agendada</Badge>}
                  {!inicial && compararMes(v, minimo) >= 0 && (
                    <FormAcao
                      action={acaoRemoverMudanca}
                      inline
                      className="ml-auto"
                      confirmar={`Remover a mudança de ${nomeMes(v)}? Volta a valer o que estava antes dela.`}
                    >
                      <input type="hidden" name="inicio" value={mesIso(v)} />
                      <Button size="sm" variant="ghost" type="submit" className="text-destructive">
                        Remover
                      </Button>
                    </FormAcao>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Card>
  );
}
