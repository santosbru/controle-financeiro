import Link from "next/link";
import { hoje, mesDe } from "@/lib/datas";
import { getSessao } from "@/lib/sessao";
import { listarVigencias, vigenciaDoMes } from "@/modulos/regime/vigencias";
import { Aviso } from "./ui";

/** Lembra o administrador de informar o salário enquanto o mês corrente é CLT e não tem um. */
export async function AvisoSalario() {
  const sessao = await getSessao();
  if (!sessao?.usuario.admin || sessao.usuario.regime !== "CLT") return null;
  if (vigenciaDoMes(await listarVigencias(sessao.db), mesDe(hoje())).salario) return null;
  return (
    <Aviso>
      O regime é CLT, mas o salário ainda não foi informado. Preencha em{" "}
      <Link href="/configuracoes" className="text-primary hover:underline">
        Configurações
      </Link>{" "}
      para ele entrar na linha Salário.
    </Aviso>
  );
}
