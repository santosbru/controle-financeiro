-- AlterTable
ALTER TABLE "LinhaPessoal" ADD COLUMN     "fimAno" INTEGER,
ADD COLUMN     "fimMes" INTEGER,
ADD COLUMN     "inicioAno" INTEGER,
ADD COLUMN     "inicioMes" INTEGER;

-- Backfill: o compromisso começa no primeiro mês materializado pelo valor padrão.
WITH primeiro AS (
  SELECT v."linhaId", v."ano", v."mes",
         ROW_NUMBER() OVER (PARTITION BY v."linhaId" ORDER BY v."ano", v."mes") AS rn
  FROM "ValorMensalPessoal" v
  WHERE v."doPadrao" = true
)
UPDATE "LinhaPessoal" l
SET "inicioAno" = p."ano", "inicioMes" = p."mes"
FROM primeiro p
WHERE p."linhaId" = l."id" AND p.rn = 1 AND l."valorPadrao" IS NOT NULL;

-- Sem valor materializado, começa no mês corrente da migração.
UPDATE "LinhaPessoal"
SET "inicioAno" = EXTRACT(YEAR FROM (CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo'))::int,
    "inicioMes" = EXTRACT(MONTH FROM (CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo'))::int
WHERE "valorPadrao" IS NOT NULL AND "inicioAno" IS NULL;
