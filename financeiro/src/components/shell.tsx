"use client";

import { Clock, Home, KeyRound, LogOut, Menu, PiggyBank, Settings, Users, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Moinho, NOME_APP } from "./marca";
import { BotaoTema } from "./tema";
import { Button } from "./ui";

export type ItemMenu = { href: string; nome: string; icone: "home" | "apontamentos" | "pj" | "pessoal" | "usuarios" | "config" };

const ICONES = { home: Home, apontamentos: Clock, pj: Wallet, pessoal: PiggyBank, usuarios: Users, config: Settings };

const SUBMENU_PJ = [
  { href: "/pj", nome: "Painel" },
  { href: "/pj/faturamentos", nome: "Faturamentos" },
  { href: "/pj/despesas", nome: "Despesas do mês" },
  { href: "/pj/recorrentes", nome: "Despesas recorrentes" },
  { href: "/pj/movimentacoes", nome: "Receitas e transferências" },
  { href: "/pj/caixinhas", nome: "Caixinhas" },
  { href: "/pj/extrato", nome: "Extrato" },
  { href: "/pj/categorias", nome: "Categorias" },
];

const SUBMENU_PESSOAL = [
  { href: "/pessoal", nome: "Painel" },
  { href: "/pessoal/despesas", nome: "Mês" },
  { href: "/pessoal/contas", nome: "Contas" },
  { href: "/pessoal/planilha", nome: "Anual" },
];

export function Shell({
  itens,
  empresa,
  nome,
  sair,
  children,
}: {
  itens: ItemMenu[];
  empresa: string;
  nome: string;
  sair: () => Promise<void>;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const [movel, setMovel] = useState(false);

  // No desktop o estado recolhido fica numa classe do <html> (aplicada antes da pintura) e no navegador.
  const alternar = () => {
    if (window.matchMedia("(max-width: 767px)").matches) return setMovel((v) => !v);
    const fechado = document.documentElement.classList.toggle("menu-fechado");
    localStorage.setItem("menu", fechado ? "fechado" : "aberto");
  };

  const ativo = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

  return (
    <div className="flex min-h-screen">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 w-60 border-r bg-sidebar text-sidebar-foreground transition-transform md:sticky md:top-0 md:h-screen md:translate-x-0",
          movel ? "translate-x-0" : "-translate-x-full",
          "[.menu-fechado_&]:md:hidden",
        )}
        aria-label="Menu principal"
      >
        <div className="flex h-14 items-center gap-2 border-b border-sidebar-muted px-4 font-semibold text-sidebar-active">
          <Moinho tamanho={32} /> {NOME_APP}
        </div>
        <nav className="grid gap-0.5 overflow-y-auto py-2 pr-2 text-sm" onClick={(e) => (e.target as HTMLElement).closest("a") && setMovel(false)}>
          {itens.map((i) => {
            const Icone = ICONES[i.icone];
            return (
              <div key={i.href}>
                <Link
                  href={i.href}
                  className={cn(
                    "flex items-center gap-2 border-l-3 border-transparent px-3 py-2 hover:bg-sidebar-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent",
                    ativo(i.href) && "border-accent bg-sidebar-muted font-medium text-sidebar-active",
                  )}
                >
                  <Icone className="h-4 w-4" /> {i.nome}
                </Link>
                {i.icone === "pj" && path.startsWith("/pj") && (
                  <div className="ml-6 grid border-l border-sidebar-muted pl-2">
                    {SUBMENU_PJ.map((s) => (
                      <Link
                        key={s.href}
                        href={s.href}
                        className={cn("rounded-md px-2 py-1.5 hover:bg-sidebar-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent", path === s.href && "font-medium text-sidebar-active")}
                      >
                        {s.nome}
                      </Link>
                    ))}
                  </div>
                )}
                {i.icone === "pessoal" && path.startsWith("/pessoal") && (
                  <div className="ml-6 grid border-l border-sidebar-muted pl-2">
                    {SUBMENU_PESSOAL.map((s) => (
                      <Link
                        key={s.href}
                        href={s.href}
                        className={cn("rounded-md px-2 py-1.5 hover:bg-sidebar-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent", path === s.href && "font-medium text-sidebar-active")}
                      >
                        {s.nome}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </aside>
      {movel && <div className="fixed inset-0 z-20 bg-black/40 md:hidden" onClick={() => setMovel(false)} />}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur">
          <Button variant="ghost" size="icon" onClick={alternar} aria-label="Abrir ou recolher o menu">
            <Menu className="h-5 w-5" />
          </Button>
          <div className="min-w-0 flex-1 text-right leading-tight">
            <div className="truncate text-sm font-medium" title={empresa}>{empresa}</div>
            <div className="truncate text-xs text-muted-foreground">{nome}</div>
          </div>
          <BotaoTema />
          <Link href="/senha" title="Trocar senha" aria-label="Trocar senha" className="rounded-md p-2 hover:bg-muted">
            <KeyRound className="h-4 w-4" />
          </Link>
          <form action={sair}>
            <Button variant="ghost" size="sm" type="submit">
              <LogOut className="h-4 w-4" /> Sair
            </Button>
          </form>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 p-3 has-data-largo:max-w-[120rem] sm:p-5">{children}</main>
      </div>
    </div>
  );
}
