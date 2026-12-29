export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  telemetry: false,
  runtimeConfig: { public: { siteUrl: process.env.SITE_URL ?? 'http://localhost:3000' } },
});
