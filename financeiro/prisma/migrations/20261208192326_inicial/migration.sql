-- CreateEnum
CREATE TYPE "StatusApontamento" AS ENUM ('PENDENTE', 'LANCADO', 'OK', 'COM_ERRO');

-- CreateEnum
CREATE TYPE "TipoConta" AS ENUM ('PRINCIPAL', 'CAIXINHA');

-- CreateEnum
CREATE TYPE "TipoMovimentacao" AS ENUM ('FATURAMENTO', 'OUTRA_RECEITA', 'PAGAMENTO_DESPESA', 'TRANSF_CAIXINHA', 'TRANSF_PESSOAL', 'AJUSTE');

-- CreateEnum
CREATE TYPE "Periodicidade" AS ENUM ('MENSAL', 'ANUAL');

-- CreateEnum
CREATE TYPE "StatusDespesa" AS ENUM ('PENDENTE', 'PAGO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "GrupoPessoal" AS ENUM ('DESPESA', 'RECEITA');

-- CreateTable
CREATE TABLE "Usuario" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "usuario" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "admin" BOOLEAN NOT NULL DEFAULT false,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "falhasLogin" INTEGER NOT NULL DEFAULT 0,
    "primeiraFalhaEm" TIMESTAMP(3),
    "bloqueadoAte" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PermissaoModulo" (
    "usuarioId" INTEGER NOT NULL,
    "modulo" TEXT NOT NULL,

    CONSTRAINT "PermissaoModulo_pkey" PRIMARY KEY ("usuarioId","modulo")
);

-- CreateTable
CREATE TABLE "Sessao" (
    "id" SERIAL NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "usuarioId" INTEGER NOT NULL,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ultimoUsoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Sessao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Configuracao" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "valorHora" DECIMAL(12,2),
    "diaVencimentoPadrao" INTEGER NOT NULL DEFAULT 10,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" INTEGER,

    CONSTRAINT "Configuracao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Apontamento" (
    "id" SERIAL NOT NULL,
    "data" DATE NOT NULL,
    "inicioMin" INTEGER NOT NULL,
    "fimMin" INTEGER NOT NULL,
    "minutos" INTEGER NOT NULL,
    "descricao" TEXT NOT NULL,
    "status" "StatusApontamento" NOT NULL DEFAULT 'PENDENTE',
    "motivoErro" TEXT,
    "faturamentoId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" INTEGER,
    "updatedBy" INTEGER,

    CONSTRAINT "Apontamento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Faturamento" (
    "id" SERIAL NOT NULL,
    "ano" INTEGER NOT NULL,
    "mes" INTEGER NOT NULL,
    "minutos" INTEGER NOT NULL,
    "valorHora" DECIMAL(12,2) NOT NULL,
    "valor" DECIMAL(12,2) NOT NULL,
    "recebidoEm" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" INTEGER,

    CONSTRAINT "Faturamento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotaFiscal" (
    "id" SERIAL NOT NULL,
    "faturamentoId" INTEGER NOT NULL,
    "numero" TEXT NOT NULL,
    "dataEmissao" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" INTEGER,

    CONSTRAINT "NotaFiscal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Conta" (
    "id" SERIAL NOT NULL,
    "tipo" "TipoConta" NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" INTEGER,
    "updatedBy" INTEGER,

    CONSTRAINT "Conta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Categoria" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Categoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Movimentacao" (
    "id" SERIAL NOT NULL,
    "grupo" TEXT NOT NULL,
    "contaId" INTEGER NOT NULL,
    "data" DATE NOT NULL,
    "valor" DECIMAL(12,2) NOT NULL,
    "tipo" "TipoMovimentacao" NOT NULL,
    "descricao" TEXT NOT NULL,
    "observacao" TEXT,
    "categoriaId" INTEGER,
    "faturamentoId" INTEGER,
    "despesaId" INTEGER,
    "ajusteDeGrupo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" INTEGER,
    "updatedBy" INTEGER,

    CONSTRAINT "Movimentacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DespesaModelo" (
    "id" SERIAL NOT NULL,
    "descricao" TEXT NOT NULL,
    "categoriaId" INTEGER,
    "valor" DECIMAL(12,2) NOT NULL,
    "diaVencimento" INTEGER NOT NULL,
    "periodicidade" "Periodicidade" NOT NULL,
    "inicio" DATE NOT NULL,
    "fim" DATE,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" INTEGER,
    "updatedBy" INTEGER,

    CONSTRAINT "DespesaModelo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Despesa" (
    "id" SERIAL NOT NULL,
    "modeloId" INTEGER,
    "ano" INTEGER NOT NULL,
    "mes" INTEGER NOT NULL,
    "descricao" TEXT NOT NULL,
    "categoriaId" INTEGER,
    "valor" DECIMAL(12,2) NOT NULL,
    "vencimento" DATE NOT NULL,
    "status" "StatusDespesa" NOT NULL DEFAULT 'PENDENTE',
    "pagoEm" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" INTEGER,
    "updatedBy" INTEGER,

    CONSTRAINT "Despesa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LinhaPessoal" (
    "id" SERIAL NOT NULL,
    "grupo" "GrupoPessoal" NOT NULL,
    "tipoOrigem" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "valorPadrao" DECIMAL(12,2),
    "diaVencimento" INTEGER,
    "sistema" TEXT,
    "encerradaAno" INTEGER,
    "encerradaMes" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" INTEGER,
    "updatedBy" INTEGER,

    CONSTRAINT "LinhaPessoal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ValorMensalPessoal" (
    "linhaId" INTEGER NOT NULL,
    "ano" INTEGER NOT NULL,
    "mes" INTEGER NOT NULL,
    "valor" DECIMAL(12,2) NOT NULL,
    "pago" BOOLEAN NOT NULL DEFAULT false,
    "pagoEm" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" INTEGER,
    "updatedBy" INTEGER,

    CONSTRAINT "ValorMensalPessoal_pkey" PRIMARY KEY ("linhaId","ano","mes")
);

-- CreateTable
CREATE TABLE "ReceitaPessoalPJ" (
    "id" SERIAL NOT NULL,
    "movimentacaoId" INTEGER NOT NULL,
    "ano" INTEGER NOT NULL,
    "mes" INTEGER NOT NULL,
    "valor" DECIMAL(12,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReceitaPessoalPJ_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_usuario_key" ON "Usuario"("usuario");

-- CreateIndex
CREATE UNIQUE INDEX "Sessao_tokenHash_key" ON "Sessao"("tokenHash");

-- CreateIndex
CREATE INDEX "Sessao_usuarioId_idx" ON "Sessao"("usuarioId");

-- CreateIndex
CREATE INDEX "Apontamento_data_idx" ON "Apontamento"("data");

-- CreateIndex
CREATE UNIQUE INDEX "Faturamento_ano_mes_key" ON "Faturamento"("ano", "mes");

-- CreateIndex
CREATE UNIQUE INDEX "NotaFiscal_faturamentoId_key" ON "NotaFiscal"("faturamentoId");

-- CreateIndex
CREATE UNIQUE INDEX "Categoria_nome_key" ON "Categoria"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "Movimentacao_faturamentoId_key" ON "Movimentacao"("faturamentoId");

-- CreateIndex
CREATE UNIQUE INDEX "Movimentacao_despesaId_key" ON "Movimentacao"("despesaId");

-- CreateIndex
CREATE INDEX "Movimentacao_contaId_data_idx" ON "Movimentacao"("contaId", "data");

-- CreateIndex
CREATE INDEX "Movimentacao_grupo_idx" ON "Movimentacao"("grupo");

-- CreateIndex
CREATE INDEX "Despesa_ano_mes_idx" ON "Despesa"("ano", "mes");

-- CreateIndex
CREATE UNIQUE INDEX "Despesa_modeloId_ano_mes_key" ON "Despesa"("modeloId", "ano", "mes");

-- CreateIndex
CREATE UNIQUE INDEX "LinhaPessoal_sistema_key" ON "LinhaPessoal"("sistema");

-- CreateIndex
CREATE INDEX "ValorMensalPessoal_ano_mes_idx" ON "ValorMensalPessoal"("ano", "mes");

-- CreateIndex
CREATE UNIQUE INDEX "ReceitaPessoalPJ_movimentacaoId_key" ON "ReceitaPessoalPJ"("movimentacaoId");

-- CreateIndex
CREATE INDEX "ReceitaPessoalPJ_ano_mes_idx" ON "ReceitaPessoalPJ"("ano", "mes");

-- AddForeignKey
ALTER TABLE "PermissaoModulo" ADD CONSTRAINT "PermissaoModulo_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sessao" ADD CONSTRAINT "Sessao_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Apontamento" ADD CONSTRAINT "Apontamento_faturamentoId_fkey" FOREIGN KEY ("faturamentoId") REFERENCES "Faturamento"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotaFiscal" ADD CONSTRAINT "NotaFiscal_faturamentoId_fkey" FOREIGN KEY ("faturamentoId") REFERENCES "Faturamento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimentacao" ADD CONSTRAINT "Movimentacao_contaId_fkey" FOREIGN KEY ("contaId") REFERENCES "Conta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimentacao" ADD CONSTRAINT "Movimentacao_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "Categoria"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimentacao" ADD CONSTRAINT "Movimentacao_faturamentoId_fkey" FOREIGN KEY ("faturamentoId") REFERENCES "Faturamento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimentacao" ADD CONSTRAINT "Movimentacao_despesaId_fkey" FOREIGN KEY ("despesaId") REFERENCES "Despesa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DespesaModelo" ADD CONSTRAINT "DespesaModelo_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "Categoria"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Despesa" ADD CONSTRAINT "Despesa_modeloId_fkey" FOREIGN KEY ("modeloId") REFERENCES "DespesaModelo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Despesa" ADD CONSTRAINT "Despesa_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "Categoria"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValorMensalPessoal" ADD CONSTRAINT "ValorMensalPessoal_linhaId_fkey" FOREIGN KEY ("linhaId") REFERENCES "LinhaPessoal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReceitaPessoalPJ" ADD CONSTRAINT "ReceitaPessoalPJ_movimentacaoId_fkey" FOREIGN KEY ("movimentacaoId") REFERENCES "Movimentacao"("id") ON DELETE CASCADE ON UPDATE CASCADE;
