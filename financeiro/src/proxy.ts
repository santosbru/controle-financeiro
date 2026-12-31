import { type NextRequest, NextResponse } from "next/server";
import { COOKIE_GESTOR, COOKIE_SESSAO } from "@/modulos/auth/regras";

/**
 * Checagem otimista: sem o cookie de sessão, manda para o login da empresa ou da gestão.
 * A validação real (banco) acontece nas páginas e nas ações.
 */
export function proxy(req: NextRequest) {
  const gestao = /^\/gestao(\/|$)/.test(req.nextUrl.pathname);
  if (!req.cookies.get(gestao ? COOKIE_GESTOR : COOKIE_SESSAO)?.value) {
    return NextResponse.redirect(new URL(gestao ? "/gestao/login" : "/login", req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!login|gestao/login|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|ico|webp)$).*)"],
};
