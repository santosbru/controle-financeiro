-- Regime PJ ou CLT a partir de cada mês, com o salário do CLT.
DO $$ BEGIN
  CREATE TYPE "Regime" AS ENUM ('PJ', 'CLT');

  CREATE TABLE "VigenciaRegime" (
      "ano" INTEGER NOT NULL,
      "mes" INTEGER NOT NULL,
      "regime" "Regime" NOT NULL,
      "salario" DECIMAL(12,2),
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      "createdBy" INTEGER,
      "updatedBy" INTEGER,

      CONSTRAINT "VigenciaRegime_pkey" PRIMARY KEY ("ano","mes")
  );
END $$;
