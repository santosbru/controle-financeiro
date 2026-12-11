/** Erro de regra de negócio: a mensagem é mostrada ao usuário. */
export class ErroNegocio extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = "ErroNegocio";
  }
}

/** Erro de acesso (sem sessão ou sem permissão). */
export class ErroAcesso extends Error {
  constructor(mensagem = "Acesso negado.") {
    super(mensagem);
    this.name = "ErroAcesso";
  }
}

export function falhar(mensagem: string): never {
  throw new ErroNegocio(mensagem);
}
