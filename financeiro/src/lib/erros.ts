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

/** A operação só continua se o usuário confirmar, depois de ver o aviso e a lista. */
export class ErroConfirmacao extends Error {
  itens: string[];
  constructor(aviso: string, itens: string[]) {
    super(aviso);
    this.name = "ErroConfirmacao";
    this.itens = itens;
  }
}

export function falhar(mensagem: string): never {
  throw new ErroNegocio(mensagem);
}
