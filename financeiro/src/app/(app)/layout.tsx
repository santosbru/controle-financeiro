import { type ItemMenu, Shell } from "@/components/shell";
import { exigir, getSessao } from "@/lib/sessao";
import { modulosPermitidos } from "@/modulos/auth/regras";
import { sair } from "./acoes";

const ICONE: Record<string, ItemMenu["icone"]> = {
  apontamentos: "apontamentos",
  "financas-pj": "pj",
  "financas-pessoais": "pessoal",
};

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const u = await exigir();
  const sessao = await getSessao();
  const itens: ItemMenu[] = [
    { href: "/", nome: "Início", icone: "home" },
    ...modulosPermitidos(u).map((m) => ({ href: m.href, nome: m.nome, icone: ICONE[m.id] })),
    ...(u.admin
      ? [
          { href: "/usuarios", nome: "Usuários", icone: "usuarios" as const },
          { href: "/configuracoes", nome: "Configurações", icone: "config" as const },
        ]
      : []),
  ];
  return (
    <Shell itens={itens} empresa={sessao!.empresa.nome} nome={u.nome} sair={sair}>
      {children}
    </Shell>
  );
}
