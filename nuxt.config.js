// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  devtools: { enabled: false },
  css: [
    '~/assets/css/main.css',
    'primeicons/primeicons.css',
    'bootstrap-icons/font/bootstrap-icons.css',
  ],
  app: {
    head: {
      charset: 'utf-8',
      viewport: 'width=device-width, initial-scale=1',
      htmlAttrs: { lang: 'ru' },
      meta: [
        // По умолчанию страницы не индексируются: кабинет, вход и документы с
        // данными сторон. Главная (pages/index.vue) разрешает индексацию сама
        { name: 'robots', content: 'noindex, nofollow' },
        { name: 'theme-color', content: '#56a4ff' },
        // Установленное приложение на iPhone: название под иконкой
        { name: 'apple-mobile-web-app-title', content: 'E-Mediator' },
        { name: 'mobile-web-app-capable', content: 'yes' },
      ],
      // Фавиконка — знак из public/img/logo; ico — для старых браузеров. Манифест — установка как приложения (PWA)
      link: [
        { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        { rel: 'manifest', href: '/manifest.webmanifest' },
      ],
    },
  },
  modules: ['nuxt-pdfmake', "@nuxtjs/i18n", 'nuxt-auth-sanctum'],

  postcss: {
    plugins: {
      tailwindcss: {},
      autoprefixer: {},
    },
  },

  runtimeConfig: {
    public: {
      apiBase: process.env.NODE_ENV === 'development' ? process.env.DEV_API_URL : process.env.PROD_API_URL,
      sanctum: {
        mode: 'token',
        baseUrl: process.env.NODE_ENV === 'development' ? process.env.DEV_API_URL : process.env.PROD_API_URL,
        endpoints: {
          login: '/auth/login',
          logout: '/auth/logout',
          user: '/auth/me',
        },
        redirect: {
          keepRequestedRoute: true,
          onLogin: '/dashboard',
          onLogout: '/auth',
          onAuthOnly: '/auth',
          onGuestOnly: '/dashboard',
        },
      },
    },
  },

  i18n: {
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: 'lang',
      alwaysRedirect: true
    },
    locales: [
      {
        name: 'Қазақша',
        short_name: 'Қаз',
        code: 'kk',
        iso: 'kk-KK',
        file: 'kk-KK.js',
        flag_img: 'kk.svg'
      },
      {
        name: 'Русский',
        short_name: 'Рус',
        code: 'ru',
        iso: 'ru-RU',
        file: 'ru-RU.js',
        flag_img: 'ru.svg'
      }
    ],
    lazy: true,
    langDir: 'lang/',
    strategy: 'no_prefix',
    defaultLocale: 'ru',
  }
})