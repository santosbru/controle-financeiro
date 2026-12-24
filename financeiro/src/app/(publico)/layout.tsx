export default function LayoutPublico({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm">
        <p className="mb-4 border-l-4 border-accent pl-3 text-2xl font-semibold text-primary">Financeiro</p>
        {children}
      </div>
    </main>
  );
}
