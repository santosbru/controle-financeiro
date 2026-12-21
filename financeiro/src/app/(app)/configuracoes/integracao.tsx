import { FormAcao } from "@/components/form-acao";
import { Aviso, Button, Card, CardTitle, Input, Label } from "@/components/ui";
import { getDb } from "@/lib/db";
import { obterIntegracao } from "@/modulos/integracao/credenciais";
import { acaoRemoverSenhaIntegracao, acaoSalvarIntegracao, acaoTestarLiveops } from "../acoes";

function CampoSenha({ nome, rotulo, salva, dica }: { nome: string; rotulo: string; salva: boolean; dica: string }) {
  return (
    <Label>
      {rotulo}
      <Input name={nome} type="password" autoComplete="new-password" placeholder={salva ? "Senha salva" : "Não informada"} />
      <span className="text-xs font-normal text-muted-foreground">
        {dica}
        {salva && " Deixe em branco para manter a atual."}
      </span>
    </Label>
  );
}

function RemoverSenha({ sistema, rotulo }: { sistema: string; rotulo: string }) {
  return (
    <FormAcao action={acaoRemoverSenhaIntegracao} inline confirmar={`Remover a senha ${rotulo}?`}>
      <input type="hidden" name="sistema" value={sistema} />
      <Button size="sm" variant="ghost" type="submit" className="text-destructive">
        Remover senha {rotulo}
      </Button>
    </FormAcao>
  );
}

export async function CartaoIntegracao() {
  const c = await obterIntegracao(getDb());
  return (
    <Card>
      <CardTitle>Integração LiveOps e Portal</CardTitle>
      {!c.temChave && (
        <Aviso tipo="erro" className="mb-3">
          Falta a CHAVE_CREDENCIAIS no .env do servidor. Sem ela não é possível salvar as senhas.
        </Aviso>
      )}
      <FormAcao action={acaoSalvarIntegracao} limpar>
        <Label>
          E-mail
          <Input name="email" type="email" autoComplete="off" defaultValue={c.email ?? ""} />
          <span className="text-xs font-normal text-muted-foreground">O mesmo para o LiveOps e o portal Orbit.</span>
        </Label>
        <CampoSenha nome="senhaLiveops" rotulo="Senha LiveOps" salva={c.temSenhaLiveops} dica="Usada para registrar os apontamentos." />
        <CampoSenha nome="senhaOrbit" rotulo="Senha Orbit" salva={c.temSenhaOrbit} dica="Usada para verificar a aprovação no portal." />
        <div className="grid gap-3 sm:grid-cols-2">
          <Label>
            Id do usuário no LiveOps
            <Input name="liveopsUsuarioId" inputMode="numeric" pattern="\d+" defaultValue={c.liveopsUsuarioId ?? ""} />
          </Label>
          <Label>
            Id do recurso técnico
            <Input name="liveopsRecursoId" inputMode="numeric" pattern="\d+" defaultValue={c.liveopsRecursoId ?? ""} />
          </Label>
        </div>
        <Button type="submit" className="justify-self-start">
          Salvar integração
        </Button>
      </FormAcao>
      <div className="mt-4 grid gap-2 border-t pt-3">
        <FormAcao action={acaoTestarLiveops}>
          <Button type="submit" variant="outline" className="justify-self-start">
            Testar LiveOps
          </Button>
        </FormAcao>
        {(c.temSenhaLiveops || c.temSenhaOrbit) && (
          <div className="flex flex-wrap gap-2">
            {c.temSenhaLiveops && <RemoverSenha sistema="liveops" rotulo="LiveOps" />}
            {c.temSenhaOrbit && <RemoverSenha sistema="orbit" rotulo="Orbit" />}
          </div>
        )}
      </div>
    </Card>
  );
}
