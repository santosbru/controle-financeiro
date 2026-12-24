import type { Metadata, Viewport } from "next";
import { NOME_APP } from "@/components/marca";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: NOME_APP, template: `%s · ${NOME_APP}` },
  description: "Apontamentos, finanças da PJ e finanças pessoais",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

// Aplica o tema (o claro é o padrão) e o menu recolhido salvos, antes da pintura.
const scriptTema = `try{var c=document.documentElement.classList;if(localStorage.getItem("tema")==="escuro")c.add("dark");if(localStorage.getItem("menu")==="fechado")c.add("menu-fechado")}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" suppressHydrationWarning className="h-full antialiased">
      <head>
        <script dangerouslySetInnerHTML={{ __html: scriptTema }} />
      </head>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
