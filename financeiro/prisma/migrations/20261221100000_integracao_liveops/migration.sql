-- AlterTable
ALTER TABLE "Apontamento" ADD COLUMN     "avisoIntegracao" TEXT,
ADD COLUMN     "lancadoEm" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Configuracao" ADD COLUMN     "emailIntegracao" TEXT,
ADD COLUMN     "liveopsRecursoId" INTEGER,
ADD COLUMN     "liveopsUsuarioId" INTEGER,
ADD COLUMN     "senhaLiveops" TEXT,
ADD COLUMN     "senhaOrbit" TEXT;

