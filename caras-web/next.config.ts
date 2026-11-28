import type { NextConfig } from "next";

const esDev = process.env.NODE_ENV !== "production";

// Cabeceras de seguridad para todas las páginas.
const cabeceras = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${esDev ? " 'unsafe-eval'" : ""}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' blob: data: https://*.r2.cloudflarestorage.com",
      "font-src 'self'",
      `connect-src 'self'${esDev ? " ws:" : ""}`,
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join("; "),
  },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["sharp", "pg"],
  // Que el empaquetado de Vercel no arrastre herramientas de desarrollo ni datos locales
  // (el límite de una función es 500 MB).
  outputFileTracingExcludes: {
    "*": [
      ".data/**",
      ".next/cache/**",
      "drizzle/**",
      "scripts/**",
      "node_modules/@next/swc-*/**",
      "node_modules/@electric-sql/**",
      "node_modules/typescript/**",
      "node_modules/esbuild/**",
      "node_modules/@esbuild/**",
      "node_modules/drizzle-kit/**",
      "node_modules/eslint*/**",
      "node_modules/@eslint/**",
      "node_modules/@typescript-eslint/**",
      "node_modules/@tailwindcss/**",
      "node_modules/tailwindcss/**",
      "node_modules/lightningcss*/**",
      "node_modules/tsx/**",
    ],
  },
  async headers() {
    return [{ source: "/:path*", headers: cabeceras }];
  },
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
