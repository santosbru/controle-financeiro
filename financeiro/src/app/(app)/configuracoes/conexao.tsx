"use client";

import { startTransition, useActionState } from "react";
import { Aviso, Badge, Button, Input, Label } from "@/components/ui";
import { acaoConexao } from "../acoes";

type Props = { sistema: "liveops" | "orbit"; nome: string; estado: "desconectado" | "pendente" | "ativa" | "expirada"; validade: string | null };

/**
 * Conexão com um sistema externo. As operações dividem o mesmo resultado para que a mensagem continue visível
 * quando o estado muda (ex.: prazo do código esgotado volta para o botão Conectar).
 */
export function Conexao({ sistema, nome, estado, validade }: Props) {
  const [resultado, enviar, pendente] = useActionState(acaoConexao, null);
  const executar = (operacao: string, fd = new FormData()) => {
    fd.set("sistema", sistema);
    fd.set("operacao", operacao);
    startTransition(() => enviar(fd));
  };
  return (
    <div className="grid gap-3" aria-busy={pendente}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium first-letter:uppercase">{nome}</span>
        {estado === "ativa" && <Badge variant="success">Conectado{validade && ` até ${validade}`}</Badge>}
        {estado === "pendente" && <Badge variant="warning">Aguardando código</Badge>}
        {estado === "expirada" && <Badge variant="warning">Conexão expirada</Badge>}
        {estado === "desconectado" && <Badge>Desconectado</Badge>}
      </div>
      {estado === "pendente" && (
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            executar("confirmar", new FormData(e.currentTarget));
          }}
        >
          <Label>
            Código do {nome}, recebido por e-mail
            <Input
              name="codigo"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\s*\d{6}\s*"
              title="6 dígitos"
              required
              className="max-w-40"
            />
            <span className="text-xs font-normal text-muted-foreground">6 dígitos{validade && `. Informe até ${validade}`}.</span>
          </Label>
          <Button type="submit" disabled={pendente} className="justify-self-start">
            Confirmar código
          </Button>
        </form>
      )}
      <div className="flex flex-wrap gap-2">
        {estado === "pendente" && (
          <Button variant="outline" size="sm" disabled={pendente} onClick={() => executar("conectar")}>
            Enviar outro código
          </Button>
        )}
        {(estado === "desconectado" || estado === "expirada") && (
          <Button variant="outline" disabled={pendente} onClick={() => executar("conectar")}>
            Conectar ao {nome}
          </Button>
        )}
        {(estado === "ativa" || estado === "pendente") && (
          <Button variant="ghost" size="sm" disabled={pendente} onClick={() => executar("desconectar")}>
            {estado === "ativa" ? "Desconectar" : "Cancelar"}
          </Button>
        )}
      </div>
      {resultado?.erro && <Aviso tipo="erro">{resultado.erro}</Aviso>}
      {resultado?.ok && <Aviso tipo="ok">{resultado.ok}</Aviso>}
    </div>
  );
}
