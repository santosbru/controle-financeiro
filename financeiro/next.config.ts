import type { NextConfig } from "next";

// cacheComponents/partialPrefetching foram desligados: o sistema é interno,
// todas as páginas são autenticadas e dinâmicas (sessão em cookie, dados do
// banco e data atual), então o modelo de cache estático não traz ganho.
const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["@node-rs/argon2"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
