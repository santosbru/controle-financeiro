import { resolve } from "node:path";
import { prerender } from "react-dom/static";
import { expect } from "vitest";

/**
 * Navegador de mentira, no lugar de `next/headers`: guarda os cookies que as ações gravam.
 * Uso no teste: `vi.mock("next/headers", () => import("./navegador"))`.
 */
export const jar = new Map<string, string>();
/** Opções com que cada cookie foi gravado. */
export const opcoes = new Map<string, unknown>();

export const headers = async () => new Headers({ origin: "http://localhost", host: "localhost" });

export const cookies = async () => ({
  get: (nome: string) => (jar.has(nome) ? { value: jar.get(nome) } : undefined),
  set: (nome: string, valor: string, o: unknown) => {
    jar.set(nome, valor);
    opcoes.set(nome, o);
  },
  delete: (nome: string) => jar.delete(nome),
});

type Campos = Record<string, string | number | string[]>;

/** Dados de um formulário; uma lista vira vários campos de mesmo nome. */
export function formulario(campos: Campos): FormData {
  const fd = new FormData();
  for (const [nome, valor] of Object.entries(campos)) {
    for (const v of Array.isArray(valor) ? valor : [valor]) fd.append(nome, String(v));
  }
  return fd;
}

/** Monta uma página pelo caminho do arquivo dela, com os parâmetros do endereço. */
export async function abrir(pagina: string, busca: Record<string, string> = {}): Promise<React.ReactNode> {
  const { default: Pagina } = await import(/* @vite-ignore */ resolve(pagina));
  return Pagina({ searchParams: Promise.resolve(busca), params: Promise.resolve({}) });
}

export async function html(elemento: React.ReactNode): Promise<string> {
  const { prelude } = await prerender(elemento);
  return new Response(prelude).text();
}

/** Texto da tela, sem as marcações do HTML e com espaços simples. */
export const texto = async (elemento: React.ReactNode) =>
  (await html(elemento)).replaceAll("<!-- -->", "").replace(/<[^>]*>/g, " ").replace(/&quot;/g, '"').replace(/\s+/g, " ");

/** Redirecionamento do Next (`redirect`) para um caminho. */
export const redireciona = (para: string) => ({ digest: expect.stringMatching(`^NEXT_REDIRECT;.*;${para};`) });
