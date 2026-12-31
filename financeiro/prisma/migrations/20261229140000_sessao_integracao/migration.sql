-- AlterTable
ALTER TABLE "Configuracao" ADD COLUMN     "sessaoLiveops" TEXT,
ADD COLUMN     "sessaoLiveopsExpiraEm" TIMESTAMP(3),
ADD COLUMN     "sessaoOrbit" TEXT,
ADD COLUMN     "sessaoOrbitExpiraEm" TIMESTAMP(3);
