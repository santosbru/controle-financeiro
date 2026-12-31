import type { DbCentral } from "@/lib/db-central";
import { falhar } from "@/lib/erros";
import { validarCodigo } from "./regras";

/**
 * Valida o código de uma nova empresa e devolve como será guardado.
 * O código de uma empresa incompleta ou desativada continua em uso.
 */
export async function validarNovoCodigo(central: Pick<DbCentral, "empresa">, codigo: string): Promise<string> {
  const normalizado = validarCodigo(codigo);
  if (await central.empresa.findUnique({ where: { codigo: normalizado } })) {
    falhar(`O código "${normalizado}" já está em uso.`);
  }
  return normalizado;
}
