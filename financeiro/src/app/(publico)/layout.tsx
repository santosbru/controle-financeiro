import { Moinho, NOME_APP } from "@/components/marca";

export default function LayoutPublico({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm">
        <div className="mb-4 flex items-center gap-3 border-l-4 border-accent pl-3">
          <Moinho tamanho={48} />
          <div>
            <p className="text-2xl font-semibold text-primary">{NOME_APP}</p>
            <p className="text-sm text-muted-foreground">Você sonha, Sancho faz as contas.</p>
          </div>
        </div>
        {children}
      </div>
    </main>
  );
}
