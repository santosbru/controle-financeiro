import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { type AnoMes, nomeMes, somarMeses } from "@/lib/datas";
import { buttonVariants } from "./ui";

/** Navegação entre meses via ?ano=&mes= na URL. */
export function SeletorMes({ m, base, aba }: { m: AnoMes; base: string; aba?: string }) {
  const ant = somarMeses(m, -1);
  const prox = somarMeses(m, 1);
  const url = (x: AnoMes) => `${base}?ano=${x.ano}&mes=${x.mes}${aba ? `&aba=${aba}` : ""}`;
  return (
    <div className="flex items-center gap-1">
      <Link href={url(ant)} className={buttonVariants({ variant: "outline", size: "icon" })} aria-label="Mês anterior">
        <ChevronLeft className="h-4 w-4" />
      </Link>
      <span className="min-w-32 text-center sm:min-w-40 font-medium inline-block first-letter:uppercase">{nomeMes(m)}</span>
      <Link href={url(prox)} className={buttonVariants({ variant: "outline", size: "icon" })} aria-label="Próximo mês">
        <ChevronRight className="h-4 w-4" />
      </Link>
    </div>
  );
}

/** Navegação entre anos via ?ano=; `m` mantém o mês de referência ao trocar de ano. */
export function SeletorAno({ ano, base, mes }: { ano: number; base: string; mes?: number }) {
  const url = (a: number) => `${base}?ano=${a}${mes ? `&m=${mes}` : ""}`;
  return (
    <div className="flex items-center gap-1">
      <Link href={url(ano - 1)} className={buttonVariants({ variant: "outline", size: "icon" })} aria-label="Ano anterior">
        <ChevronLeft className="h-4 w-4" />
      </Link>
      <span className="min-w-16 text-center font-medium">{ano}</span>
      <Link href={url(ano + 1)} className={buttonVariants({ variant: "outline", size: "icon" })} aria-label="Próximo ano">
        <ChevronRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
