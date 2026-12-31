-- CreateEnum
CREATE TYPE "SituacaoEmpresa" AS ENUM ('CRIANDO', 'ATIVA', 'INATIVA');

-- CreateTable
CREATE TABLE "Empresa" (
    "id" SERIAL NOT NULL,
    "codigo" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "schema" TEXT NOT NULL,
    "situacao" "SituacaoEmpresa" NOT NULL DEFAULT 'CRIANDO',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Empresa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Gestor" (
    "id" SERIAL NOT NULL,
    "usuario" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "falhasLogin" INTEGER NOT NULL DEFAULT 0,
    "primeiraFalhaEm" TIMESTAMP(3),
    "bloqueadoAte" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Gestor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SessaoGestor" (
    "id" SERIAL NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "gestorId" INTEGER NOT NULL,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ultimoUsoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SessaoGestor_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Empresa_codigo_key" ON "Empresa"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "Empresa_schema_key" ON "Empresa"("schema");

-- CreateIndex
CREATE UNIQUE INDEX "Gestor_usuario_key" ON "Gestor"("usuario");

-- CreateIndex
CREATE UNIQUE INDEX "SessaoGestor_tokenHash_key" ON "SessaoGestor"("tokenHash");

-- CreateIndex
CREATE INDEX "SessaoGestor_gestorId_idx" ON "SessaoGestor"("gestorId");

-- AddForeignKey
ALTER TABLE "SessaoGestor" ADD CONSTRAINT "SessaoGestor_gestorId_fkey" FOREIGN KEY ("gestorId") REFERENCES "Gestor"("id") ON DELETE CASCADE ON UPDATE CASCADE;
