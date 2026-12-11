-- CreateEnum
CREATE TYPE "TipoMovimentacaoContaPessoal" AS ENUM ('GUARDAR', 'RESGATAR');

-- CreateTable
CREATE TABLE "ContaPessoal" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" INTEGER,
    "updatedBy" INTEGER,

    CONSTRAINT "ContaPessoal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MovimentacaoContaPessoal" (
    "id" SERIAL NOT NULL,
    "contaId" INTEGER NOT NULL,
    "data" DATE NOT NULL,
    "valor" DECIMAL(12,2) NOT NULL,
    "tipo" "TipoMovimentacaoContaPessoal" NOT NULL,
    "descricao" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" INTEGER,
    "updatedBy" INTEGER,

    CONSTRAINT "MovimentacaoContaPessoal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MovimentacaoContaPessoal_contaId_data_idx" ON "MovimentacaoContaPessoal"("contaId", "data");

-- AddForeignKey
ALTER TABLE "MovimentacaoContaPessoal" ADD CONSTRAINT "MovimentacaoContaPessoal_contaId_fkey" FOREIGN KEY ("contaId") REFERENCES "ContaPessoal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
