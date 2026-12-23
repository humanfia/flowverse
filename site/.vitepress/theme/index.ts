import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import { h } from 'vue'

import FlowHeader from './components/FlowHeader.vue'
import FlowverseDirectory from './components/FlowverseDirectory.vue'
import Wordmark from './humanfia/Wordmark.vue'
import './style.css'
import './humanfia/chrome.css'

export default {
  extends: DefaultTheme,
  Layout: () =>
    h(DefaultTheme.Layout, null, {
      'nav-bar-title-after': () => h(Wordmark),
    }),
  enhanceApp({ app, router, siteData }) {
    app.component('FlowverseDirectory', FlowverseDirectory)
    app.component('FlowHeader', FlowHeader)

    router.onBeforeRouteChange = (to) => {
      if (typeof window === 'undefined') return
      const url = new URL(to, window.location.origin)
      if (url.origin !== window.location.origin || url.pathname.startsWith(siteData.value.base)) return
      window.location.assign(url.href)
      return false
    }
  },
} satisfies Theme
