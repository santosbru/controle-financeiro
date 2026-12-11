"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import type { Estado } from "@/lib/acao";
import { cn } from "@/lib/utils";
import { Aviso } from "./ui";

type Acao = (prev: Estado, fd: FormData) => Promise<Estado>;

/**
 * Formulário ligado a uma Server Action, com mensagem de erro/sucesso.
 * `confirmar` pede confirmação antes de enviar; `limpar` zera os campos após sucesso.
 */
export function FormAcao({
  action,
  children,
  className,
  confirmar,
  limpar = false,
  silencioso = false,
  inline = false,
}: {
  action: Acao;
  children: React.ReactNode;
  className?: string;
  confirmar?: string;
  limpar?: boolean;
  silencioso?: boolean;
  inline?: boolean;
}) {
  const [estado, enviar, pendente] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (estado?.ok && limpar) ref.current?.reset();
  }, [estado, limpar]);
  return (
    <form
      ref={ref}
      onSubmit={(e) => {
        // Envio manual: evita o reset automático do React 19, para não perder o que foi digitado quando há erro.
        e.preventDefault();
        if (confirmar && !window.confirm(confirmar)) return;
        const fd = new FormData(e.currentTarget);
        startTransition(() => enviar(fd));
      }}
      className={cn(inline ? "inline-flex flex-wrap items-center gap-1" : "grid gap-3", className)}
      aria-busy={pendente}
    >
      <fieldset disabled={pendente} className={cn(inline ? "contents" : "grid gap-3")}>
        {children}
      </fieldset>
      {estado?.erro && (
        <Aviso tipo="erro" className={cn(inline && "basis-full py-1 text-xs")}>
          {estado.erro}
        </Aviso>
      )}
      {estado?.ok && !silencioso && !inline && <Aviso tipo="ok">{estado.ok}</Aviso>}
    </form>
  );
}
