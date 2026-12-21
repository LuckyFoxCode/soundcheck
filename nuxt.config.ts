import tailwindcss from '@tailwindcss/vite';

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: true },

  modules: ['@nuxt/eslint', '@pinia/nuxt'],

  components: [{ path: '~/components/ui', pathPrefix: false }, '~/components'],

  css: [
    '@fontsource-variable/inter',
    '@fontsource-variable/jetbrains-mono',
    '~/assets/css/main.css',
  ],

  vite: {
    plugins: [tailwindcss()],
  },

  typescript: {
    strict: true,
    typeCheck: false,
  },

  runtimeConfig: {
    tursoDatabaseUrl: process.env.TURSO_DATABASE_URL || 'file:data/dev.db',
    tursoAuthToken: process.env.TURSO_AUTH_TOKEN || '',
  },

  app: {
    head: {
      title: 'SOUNDCHECK // STUDIO BOOKING',
      htmlAttrs: {
        lang: 'en',
      },
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        {
          name: 'description',
          content:
            'Hourly podcast and audio studio booking platform with an interactive timeline and gear setup builder.',
        },
      ],
    },
  },
});
