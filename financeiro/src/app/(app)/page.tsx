import { Clock, PiggyBank, Wallet } from "lucide-react";
import Link from "next/link";
import { AvisoSalario } from "@/components/aviso-salario";
import { Aviso, Card, PageTitle } from "@/components/ui";
import { exigir } from "@/lib/sessao";
import { modulosPermitidos } from "@/modulos/auth/regras";

const DESCRICAO: Record<string, string> = {
  apontamentos: "Horas trabalhadas, status e fechamento do mês.",
  "financas-pj": "Faturamentos, despesas, caixinhas e extrato da PJ.",
  "financas-pessoais": "Controle de despesas e receitas, com visão anual e mensal.",
};
const ICONE = { apontamentos: Clock, "financas-pj": Wallet, "financas-pessoais": PiggyBank };

export default async function Inicio({ searchParams }: PageProps<"/">) {
  const u = await exigir();
  const sp = await searchParams;
  const modulos = modulosPermitidos(u);
  return (
    <div className="grid grid-cols-1 gap-4">
      <PageTitle>Olá, {u.nome}</PageTitle>
      {sp.semAcesso && (
        <Aviso tipo="erro">
          Você não tem permissão para acessar aquela página.
          {u.regime === "CLT" && " No regime CLT, Finanças PJ fica indisponível para todos."}
        </Aviso>
      )}
      <AvisoSalario />
      {modulos.length === 0 && <Aviso>Nenhum módulo liberado para o seu usuário. Fale com o administrador.</Aviso>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {modulos.map((m) => {
          const Icone = ICONE[m.id];
          return (
            <Link key={m.id} href={m.href}>
              <Card className="h-full transition-colors hover:border-primary">
                <Icone className="mb-2 h-6 w-6 text-primary" />
                <h2 className="font-semibold">{m.nome}</h2>
                <p className="text-sm text-muted-foreground">{DESCRICAO[m.id]}</p>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
