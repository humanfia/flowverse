import { fileURLToPath } from 'node:url'

import { defineConfig } from 'vitepress'

import { chromeFor, loadChrome } from './humanfia/chrome'

const BASE = '/flowverse/'
const HOST = 'https://humanfia.ai'

const CHROME = chromeFor(await loadChrome(), BASE, process.env.HUMANFIA_ORIGIN || undefined)

const PRERENDER_THE_REST = JSON.stringify({
  prerender: [
    { where: { and: [{ href_matches: '/*' }, { not: { href_matches: `${BASE}*` } }] }, eagerness: 'moderate' },
  ],
})

export default defineConfig({
  base: BASE,
  title: 'Flowverse',
  titleTemplate: ':title · Flowverse · Humanfia',
  description: "Humanfia's directory of installable hmz flows.",
  lang: 'en-US',
  cleanUrls: true,

  sitemap: { hostname: `${HOST}${BASE}` },

  head: [
    ['link', { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' }],
    ['meta', { name: 'theme-color', content: '#141a1f' }],
    ['script', { type: 'speculationrules' }, PRERENDER_THE_REST],
  ],

  transformPageData(pageData) {
    const params = pageData.params as { name?: string; description?: string; id?: string } | undefined
    if (params?.name) {
      pageData.title = params.name
    }
    if (params?.description) {
      pageData.description = params.description
    }
  },

  themeConfig: {
    siteTitle: false,
    logoLink: { link: CHROME.home, target: '_self', rel: 'home' },
    nav: CHROME.nav,
    socialLinks: CHROME.socialLinks,
    search: { provider: 'local' },
    outline: { level: [2, 3] },
    footer: {
      message: CHROME.footer.message,
      copyright: CHROME.footer.copyright,
    },
  },

  vite: {
    resolve: {
      alias: [
        {
          find: /^.*\/VPFooter\.vue$/,
          replacement: fileURLToPath(new URL('./theme/humanfia/SiteFooter.vue', import.meta.url)),
        },
      ],
    },
  },
})
