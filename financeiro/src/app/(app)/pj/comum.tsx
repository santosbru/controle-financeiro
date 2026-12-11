import { Select } from "@/components/ui";

export function SelectCategoria({
  categorias,
  valor,
  className,
}: {
  categorias: { id: number; nome: string; ativa: boolean }[];
  valor?: number | null;
  className?: string;
}) {
  return (
    <Select name="categoriaId" defaultValue={valor ?? ""} className={className}>
      <option value="">Sem categoria</option>
      {categorias
        .filter((c) => c.ativa || c.id === valor)
        .map((c) => (
          <option key={c.id} value={c.id}>
            {c.nome}
          </option>
        ))}
    </Select>
  );
}
