// Cifragem de segredos guardados no banco (AES-256-GCM). A chave fica só no ambiente.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { falhar } from "./erros";

const VERSAO = "v1";

function lerChave(): Buffer | null {
  const chave = Buffer.from(process.env.CHAVE_CREDENCIAIS ?? "", "base64");
  return chave.length === 32 ? chave : null;
}

export function temChave(): boolean {
  return lerChave() !== null;
}

function exigirChave(): Buffer {
  return lerChave() ?? falhar("Defina CHAVE_CREDENCIAIS no .env (32 bytes em base64) para usar a integração.");
}

/** `campo` identifica o segredo: um valor cifrado para um campo não pode ser lido como outro. */
export function cifrar(texto: string, campo: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", exigirChave(), iv);
  c.setAAD(Buffer.from(campo));
  const dados = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return [VERSAO, iv.toString("base64"), c.getAuthTag().toString("base64"), dados.toString("base64")].join(".");
}

export function decifrar(cifrado: string, campo: string): string {
  const chave = exigirChave();
  try {
    const [versao, iv, tag, dados] = cifrado.split(".");
    if (versao !== VERSAO) throw new Error("versão");
    const d = createDecipheriv("aes-256-gcm", chave, Buffer.from(iv, "base64"), { authTagLength: 16 });
    d.setAAD(Buffer.from(campo));
    d.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([d.update(Buffer.from(dados, "base64")), d.final()]).toString("utf8");
  } catch {
    falhar("Não foi possível ler os dados salvos: a CHAVE_CREDENCIAIS mudou. Informe as senhas de novo em Configurações e conecte outra vez.");
  }
}
