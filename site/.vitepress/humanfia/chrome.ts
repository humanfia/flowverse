// The chrome of humanfia.ai: the nav's links, the social link and the footer's lines.
//
// This site is one path of humanfia.ai (/flowverse/), built here and served beside the
// organisation's own build. A reader is meant to see one site, so the bar across the top and
// the footer are the organisation's, not this project's: the same links in the same order,
// the same wordmark, the same faces and colours (theme/humanfia/). What the links are is the
// organisation's to say, so it is read from the file its build publishes, /chrome.json, every
// time this site is built. `chrome.json` beside this file is the copy used when that cannot be
// fetched -- offline, or a build with no network -- and is what the fetched one is checked
// against for shape.
import { readFileSync } from 'node:fs'

export interface Chrome {
  /** Where the organisation's site is; every link below starts with it. */
  origin: string
  nav: ({ text: string; link: string } | { text: string; items: { text: string; link: string }[] })[]
  socialLinks: { icon: string; link: string }[]
  footer: { message: string; copyright: string }
}

const SNAPSHOT: Chrome = JSON.parse(readFileSync(new URL('./chrome.json', import.meta.url), 'utf8'))

const looksRight = (chrome: Chrome) =>
  typeof chrome?.origin === 'string' &&
  Array.isArray(chrome.nav) &&
  chrome.nav.length > 0 &&
  chrome.nav.every((entry) => typeof entry.text === 'string' && ('link' in entry || Array.isArray(entry.items))) &&
  Array.isArray(chrome.socialLinks) &&
  typeof chrome.footer?.message === 'string'

/** The organisation's chrome as it is published now, or the copy kept here. */
export async function loadChrome(): Promise<Chrome> {
  if (process.env.FLOWVERSE === 'offline') return SNAPSHOT
  try {
    const answer = await fetch(`${SNAPSHOT.origin}/chrome.json`, { signal: AbortSignal.timeout(8000) })
    if (answer.ok) {
      const chrome = (await answer.json()) as Chrome
      if (looksRight(chrome)) return chrome
    }
  } catch {
    // No network, or no answer in time: the copy is at most as old as the last change here.
  }
  return SNAPSHOT
}

/**
 * The chrome as this build's theme takes it.
 *
 * A link into this site (`<origin>/flowverse/...`) becomes a path of this site, so the router
 * follows it. Every other link is another build on the same origin: it keeps its full URL, and
 * is marked to load in this tab without the arrow the theme puts on a link that leaves.
 *
 * While humanfia.ai's published chrome.json still lists `/flows/` instead of `/flowverse/`,
 * we map that entry to this site so the active nav highlight stays consistent during rollout.
 */
export function chromeFor(chrome: Chrome, base: string, origin = chrome.origin) {
  const here = `${chrome.origin}${base}`
  const legacyHere = `${chrome.origin}/flows/`
  const hasHere = chrome.nav.some((entry) =>
    'items' in entry ? entry.items.some((item) => item.link.startsWith(here)) : entry.link.startsWith(here),
  )
  const matchesHere = (url: string) => url.startsWith(here) || (!hasHere && url.startsWith(legacyHere))
  const moved = (link: string) => (link.startsWith(chrome.origin) ? origin + link.slice(chrome.origin.length) : link)
  const link = (item: { text: string; link: string }) => {
    if (item.link.startsWith(here)) {
      return { text: item.text, link: `/${item.link.slice(here.length)}` }
    }
    if (!hasHere && item.link.startsWith(legacyHere)) {
      return { text: 'Flowverse', link: '/' }
    }
    return { text: item.text, link: moved(item.link), target: '_self', rel: 'noopener', noIcon: true }
  }
  return {
    home: `${origin}/`,
    nav: chrome.nav.map((entry) =>
      'items' in entry
        ? entry.items.some((item) => matchesHere(item.link))
          ? { text: entry.text, items: entry.items.map(link), activeMatch: '.' }
          : { text: entry.text, items: entry.items.map(link) }
        : matchesHere(entry.link)
          ? { ...link(entry), activeMatch: '.' }
          : link(entry),
    ),
    socialLinks: chrome.socialLinks,
    footer: {
      message: chrome.footer.message.replaceAll(`href="${chrome.origin}`, `href="${origin}`),
      copyright: chrome.footer.copyright,
    },
  }
}
