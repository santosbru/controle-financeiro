-- AlterTable
ALTER TABLE "LinhaPessoal" ADD COLUMN     "geradoAteAno" INTEGER;

-- Backfill: ao salvar, o compromisso era gerado até o ano seguinte; vale o último ano gerado, se for maior.
UPDATE "LinhaPessoal" l
SET "geradoAteAno" = GREATEST(
  EXTRACT(YEAR FROM (l."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Sao_Paulo'))::int + 1,
  (SELECT MAX(v."ano") FROM "ValorMensalPessoal" v WHERE v."linhaId" = l."id" AND v."doPadrao" = true)
)
WHERE l."valorPadrao" IS NOT NULL;
