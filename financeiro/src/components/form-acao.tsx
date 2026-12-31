"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import type { Estado } from "@/lib/acao";
import { cn } from "@/lib/utils";
import { Aviso, Button } from "./ui";

type Acao = (prev: Estado, fd: FormData) => Promise<Estado>;

/**
 * Formulário ligado a uma Server Action, com mensagem de erro/sucesso.
 * `confirmar` pede confirmação antes de enviar; `limpar` zera os campos após sucesso.
 * Se a ação pedir confirmação, a lista dela aparece com um botão que envia de novo, com `confirmado`.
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
        const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        if (confirmar && !fd.has("confirmado") && !window.confirm(confirmar)) return;
        startTransition(() => enviar(fd));
      }}
      className={cn(inline ? "inline-flex flex-wrap items-center gap-1" : "grid gap-3", className)}
      aria-busy={pendente}
    >
      <fieldset disabled={pendente} className={cn(inline ? "contents" : "grid gap-3")}>
        {children}
      </fieldset>
      {estado?.confirmar && (
        <div role="alert" className={cn("grid gap-2 rounded-md bg-warning/20 px-3 py-2 text-sm", inline && "basis-full")}>
          <p>{estado.confirmar.aviso}</p>
          <ul className="list-disc pl-5">
            {estado.confirmar.itens.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <Button type="submit" name="confirmado" value="1" size="sm" variant="outline" disabled={pendente} className="justify-self-start">
            Continuar mesmo assim
          </Button>
        </div>
      )}
      {estado?.erro && (
        <Aviso tipo="erro" className={cn(inline && "basis-full py-1 text-xs")}>
          {estado.erro}
        </Aviso>
      )}
      {estado?.ok && !silencioso && !inline && <Aviso tipo="ok">{estado.ok}</Aviso>}
    </form>
  );
}
