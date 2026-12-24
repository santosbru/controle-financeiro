import Image from "next/image";
import icone from "@/app/icon.svg";

export const NOME_APP = "Sancho";

/** Moinho da marca. Decorativo: o nome sempre aparece ao lado. */
export function Moinho({ tamanho }: { tamanho: number }) {
  return <Image src={icone} alt="" width={tamanho} height={tamanho} unoptimized />;
}
