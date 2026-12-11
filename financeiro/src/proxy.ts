import { type NextRequest, NextResponse } from "next/server";
import { COOKIE_SESSAO } from "@/modulos/auth/regras";

/**
 * Checagem otimista: sem cookie de sessão, manda para o login.
 * A validação real (banco) acontece nas páginas e nas ações.
 */
export function proxy(req: NextRequest) {
  if (!req.cookies.get(COOKIE_SESSAO)?.value) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!login|setup|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|ico|webp)$).*)"],
};
