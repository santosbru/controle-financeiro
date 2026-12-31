# Imagem de produção da aplicação (Next.js standalone + migrações Prisma).
FROM node:24-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1

# --- Dependências e build ------------------------------------------------------
FROM base AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run db:generate && npm run build

# --- Ferramenta de migração (só o Prisma CLI, sem o resto das dependências) ------
FROM base AS migrador
WORKDIR /migr
RUN npm init -y >/dev/null \
 && npm install --no-audit --no-fund --omit=dev prisma@7.10.1 dotenv@18
COPY prisma.config.ts ./
COPY prisma ./prisma

# --- Execução -----------------------------------------------------------------------
FROM base AS runner
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    TZ=America/Sao_Paulo \
    PASTA_MIGRACOES=/migr
WORKDIR /app
COPY --from=build --chown=node:node /src/.next/standalone ./
COPY --from=build --chown=node:node /src/.next/static ./.next/static
COPY --from=build --chown=node:node /src/public ./public
COPY --from=migrador --chown=node:node /migr /migr
COPY --chown=node:node scripts/iniciar.sh /iniciar.sh
# Comandos do servidor e os módulos que eles usam, executados direto pelo Node.
COPY --chown=node:node scripts/*.mjs ./scripts/
COPY --chown=node:node src/lib/erros.ts ./src/lib/
COPY --chown=node:node src/modulos/auth/credenciais.ts src/modulos/auth/regras.ts ./src/modulos/auth/
COPY --chown=node:node src/modulos/empresas ./src/modulos/empresas
USER node
EXPOSE 3000
# Aplica as migrações de todas as empresas e só então inicia o servidor; se uma falhar, o container não sobe.
CMD ["/bin/sh", "/iniciar.sh"]
