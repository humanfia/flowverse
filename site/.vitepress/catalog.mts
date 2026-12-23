import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { parse as parseToml } from 'smol-toml'

export interface FlowEntry {
  key: string
  name: string
  description: string
  function: string
}

export interface FlowVersion {
  version: string
  tag: string
  commit: string
  prerelease: boolean
}

export interface FlowRecord {
  id: string
  slug: string
  name: string
  description: string
  summary: string
  owner: string
  repo: string
  repoUrl: string
  subdir: string
  official: boolean
  latestVersion: string | null
  latestTag: string | null
  ref: string
  versions: FlowVersion[]
  entries: FlowEntry[]
  stars: number
  license: string | null
  topics: string[]
  updatedAt: string | null
  readme: string
  readmeDir: string
  installCmd: string
  runCmd: string
}

export type FlowSummaryRecord = Omit<FlowRecord, 'readme' | 'readmeDir'>

interface ParsedGitUrl {
  owner: string
  repo: string
  pinnedRef: string | null
  subdir: string
}

interface SemVer {
  major: number
  minor: number
  patch: number
  prerelease: string[]
  raw: string
}

const HERE = dirname(fileURLToPath(import.meta.url))
const SITE_DIR = resolve(HERE, '..')
const REPO_ROOT = resolve(SITE_DIR, '..')
const VERSE_DIR = join(REPO_ROOT, 'verse')
const SNAPSHOT_PATH = join(HERE, 'catalog.snapshot.json')

const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$/

function parseSemVer(input: string): SemVer | null {
  const m = SEMVER_RE.exec(input)
  if (!m) return null
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    prerelease: m[4] ? m[4].split('.') : [],
    raw: input,
  }
}

function compareSemVerDesc(a: SemVer, b: SemVer): number {
  if (a.major !== b.major) return b.major - a.major
  if (a.minor !== b.minor) return b.minor - a.minor
  if (a.patch !== b.patch) return b.patch - a.patch
  // Stable releases sort before prereleases of the same core version
  if (a.prerelease.length === 0 && b.prerelease.length > 0) return -1
  if (a.prerelease.length > 0 && b.prerelease.length === 0) return 1
  const len = Math.max(a.prerelease.length, b.prerelease.length)
  for (let i = 0; i < len; i++) {
    const ai = a.prerelease[i]
    const bi = b.prerelease[i]
    if (ai === undefined) return 1
    if (bi === undefined) return -1
    if (ai === bi) continue
    const an = /^\d+$/.test(ai) ? Number(ai) : null
    const bn = /^\d+$/.test(bi) ? Number(bi) : null
    if (an !== null && bn !== null) return bn - an
    if (an !== null) return 1
    if (bn !== null) return -1
    return bi.localeCompare(ai)
  }
  return 0
}

export function slugOf(id: string): string {
  return id.replace(/[/_:]+/g, '-').toLowerCase()
}

function titleFromId(id: string): string {
  const leaf = id.includes('/') ? id.split('/').pop()! : id
  return leaf
    .split(/[_-]+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ')
}

function parseGitUrl(url: string): ParsedGitUrl | null {
  const cleaned = url.trim().replace(/^git\+/, '')
  const hashIdx = cleaned.indexOf('#')
  const withoutHash = hashIdx >= 0 ? cleaned.slice(0, hashIdx) : cleaned
  const subdir = hashIdx >= 0 ? cleaned.slice(hashIdx + 1).replace(/^\/+|\/+$/g, '') : ''

  const m = /^https?:\/\/github\.com\/([^/@#]+)\/([^/@#]+?)(?:\.git)?(?:@([^#]+))?$/i.exec(withoutHash)
  if (!m) return null
  return {
    owner: m[1],
    repo: m[2],
    pinnedRef: m[3] || null,
    subdir,
  }
}

function walkVerseTomls(dir: string): string[] {
  if (!existsSync(dir)) return []
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      out.push(...walkVerseTomls(full))
    } else if (entry.isFile() && entry.name === 'hmz.toml') {
      out.push(full)
    }
  }
  return out.sort()
}

function githubHeaders(accept = 'application/vnd.github+json'): Record<string, string> {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN
  const headers: Record<string, string> = {
    Accept: accept,
    'User-Agent': 'humanfia-flowverse-site',
    'X-GitHub-Api-Version': '2022-11-28',
  }
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: githubHeaders('application/vnd.github+json'),
      signal: AbortSignal.timeout(15000),
    })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

async function fetchRawFile(owner: string, repo: string, path: string, ref: string): Promise<string | null> {
  const encodedPath = path
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/')
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}?ref=${encodeURIComponent(ref)}`
  try {
    const res = await fetch(url, {
      headers: githubHeaders('application/vnd.github.raw+json'),
      signal: AbortSignal.timeout(15000),
    })
    if (!res.ok) return null
    return await res.text()
  } catch {
    return null
  }
}

interface RepoMeta {
  html_url: string
  owner: { login: string }
  description: string | null
  stargazers_count: number
  pushed_at: string | null
  license: { spdx_id?: string | null } | null
  topics?: string[]
  default_branch: string
}

interface RepoTag {
  name: string
  commit: { sha: string }
}

const repoMetaCache = new Map<string, Promise<RepoMeta | null>>()
const repoTagsCache = new Map<string, Promise<RepoTag[]>>()

function getRepoMeta(owner: string, repo: string): Promise<RepoMeta | null> {
  const key = `${owner.toLowerCase()}/${repo.toLowerCase()}`
  let hit = repoMetaCache.get(key)
  if (!hit) {
    hit = fetchJson<RepoMeta>(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`)
    repoMetaCache.set(key, hit)
  }
  return hit
}

function getRepoTags(owner: string, repo: string): Promise<RepoTag[]> {
  const key = `${owner.toLowerCase()}/${repo.toLowerCase()}`
  let hit = repoTagsCache.get(key)
  if (!hit) {
    hit = (async () => {
      const page1 = await fetchJson<RepoTag[]>(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/tags?per_page=100&page=1`,
      )
      if (!Array.isArray(page1)) return []
      if (page1.length < 100) return page1
      const page2 = await fetchJson<RepoTag[]>(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/tags?per_page=100&page=2`,
      )
      return Array.isArray(page2) ? [...page1, ...page2] : page1
    })()
    repoTagsCache.set(key, hit)
  }
  return hit
}

function filterTagsForFlow(tags: RepoTag[], subdir: string): FlowVersion[] {
  const matched: Array<{ semver: SemVer; version: FlowVersion }> = []
  for (const tag of tags) {
    let verStr: string | null = null
    if (subdir) {
      const prefix = `${subdir}-v`
      if (tag.name.startsWith(prefix)) {
        verStr = tag.name.slice(prefix.length)
      } else if (tag.name.startsWith('v')) {
        verStr = tag.name.slice(1)
      }
    } else if (tag.name.startsWith('v')) {
      verStr = tag.name.slice(1)
    }
    if (!verStr) continue
    const sv = parseSemVer(verStr)
    if (!sv) continue
    matched.push({
      semver: sv,
      version: {
        version: sv.raw,
        tag: tag.name,
        commit: tag.commit?.sha ?? '',
        prerelease: sv.prerelease.length > 0,
      },
    })
  }
  matched.sort((a, b) => compareSemVerDesc(a.semver, b.semver))
  return matched.map((m) => m.version)
}

function extractEntries(parsed: Record<string, unknown>): FlowEntry[] {
  const raw = parsed.entries
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return []
  const out: FlowEntry[] = []
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!val || typeof val !== 'object' || Array.isArray(val)) continue
    const obj = val as Record<string, unknown>
    out.push({
      key,
      name: typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : key,
      description: typeof obj.description === 'string' ? obj.description.trim() : '',
      function: typeof obj.function === 'string' ? obj.function.trim() : '',
    })
  }
  return out
}

function stripInlineMarkdown(text: string): string {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function extractSummary(readme: string): string {
  if (!readme) return ''
  const lines = readme.split(/\r?\n/)
  let inFence = false
  const para: string[] = []
  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (/^```|^~~~/.test(line)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    if (!line) {
      if (para.length > 0) break
      continue
    }
    // Skip headings, badges, HTML blocks, blockquotes, horizontal rules, list items
    if (
      line.startsWith('#') ||
      line.startsWith('![') ||
      line.startsWith('[![') ||
      line.startsWith('<') ||
      line.startsWith('---') ||
      line.startsWith('***') ||
      line.startsWith('- ') ||
      line.startsWith('* ')
    ) {
      if (para.length > 0) break
      continue
    }
    para.push(line)
  }
  const clean = stripInlineMarkdown(para.join(' '))
  if (clean.length <= 240) return clean
  return `${clean.slice(0, 237).replace(/\s+\S*$/, '')}…`
}

export function adaptReadme(
  markdown: string,
  owner: string,
  repo: string,
  ref: string,
  readmeDir: string,
): string {
  if (!markdown.trim()) return ''

  let lines = markdown.split(/\r?\n/)

  // Strip leading empty lines and top-level `# Title`
  while (lines.length && !lines[0].trim()) lines.shift()
  if (lines.length && /^#\s+/.test(lines[0])) {
    lines.shift()
  }

  // Strip leading badge-only lines and blank lines right below the title
  while (lines.length) {
    const t = lines[0].trim()
    if (!t || /^(\[!\[.*?\]\(.*?\)\]\(.*?\)|!\[.*?\]\(.*?\)\s*)+$/.test(t)) {
      lines.shift()
    } else {
      break
    }
  }

  // Strip `## Table of Contents` / `## Contents` section if present
  const filtered: string[] = []
  let skippingToc = false
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (!skippingToc && /^##\s+(?:Table of Contents|Contents)\s*$/i.test(line.trim())) {
      skippingToc = true
      continue
    }
    if (skippingToc) {
      if (/^##\s+/.test(line.trim())) {
        skippingToc = false
        filtered.push(line)
      }
      continue
    }
    filtered.push(line)
  }
  lines = filtered

  const baseDir = readmeDir ? `${readmeDir.replace(/^\/+|\/+$/g, '')}/` : ''
  const blobBase = `https://github.com/${owner}/${repo}/blob/${ref}/${baseDir}`
  const rawBase = `https://raw.githubusercontent.com/${owner}/${repo}/${ref}/${baseDir}`

  const resolveUrl = (target: string, isImage: boolean): string => {
    const trimmed = target.trim()
    if (
      !trimmed ||
      trimmed.startsWith('#') ||
      /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ||
      trimmed.startsWith('//')
    ) {
      return trimmed
    }
    const base = isImage ? rawBase : blobBase
    try {
      return new URL(trimmed.replace(/^\//, ''), isImage ? `https://raw.githubusercontent.com/${owner}/${repo}/${ref}/` : `https://github.com/${owner}/${repo}/blob/${ref}/`).href
    } catch {
      return `${base}${trimmed}`
    }
  }

  const resolveRelative = (target: string, isImage: boolean): string => {
    const trimmed = target.trim()
    if (
      !trimmed ||
      trimmed.startsWith('#') ||
      /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ||
      trimmed.startsWith('//')
    ) {
      return trimmed
    }
    if (trimmed.startsWith('/')) {
      return resolveUrl(trimmed, isImage)
    }
    try {
      return new URL(trimmed, isImage ? rawBase : blobBase).href
    } catch {
      return `${isImage ? rawBase : blobBase}${trimmed}`
    }
  }

  // Rewrite relative markdown images & links outside fenced code blocks
  let inFence = false
  const rewritten = lines.map((line) => {
    if (/^\s*(?:```|~~~)/.test(line)) {
      inFence = !inFence
      return line
    }
    if (inFence) return line
    // Images: ![alt](url)
    let out = line.replace(/!\[([^\]]*)\]\(([^)\s]+)([^)]*)\)/g, (_, alt: string, url: string, rest: string) => {
      return `![${alt}](${resolveRelative(url, true)}${rest})`
    })
    // Links: [text](url) (not preceded by !)
    out = out.replace(/(?<!!)\[([^\]]+)\]\(([^)\s]+)([^)]*)\)/g, (_, text: string, url: string, rest: string) => {
      return `[${text}](${resolveRelative(url, false)}${rest})`
    })
    return out
  })

  // Prevent Vue mustache interpolation from breaking on `{{ ... }}` in flow READMEs
  const body = rewritten.join('\n').trim()
  if (!body) return ''
  return `<div class="fv-readme" v-pre>\n\n${body}\n\n</div>`
}

function readSnapshot(): Map<string, FlowRecord> {
  if (!existsSync(SNAPSHOT_PATH)) return new Map()
  try {
    const data = JSON.parse(readFileSync(SNAPSHOT_PATH, 'utf8')) as { flows?: FlowRecord[] } | FlowRecord[]
    const list = Array.isArray(data) ? data : Array.isArray(data?.flows) ? data.flows : []
    return new Map(list.map((f) => [f.id, f]))
  } catch {
    return new Map()
  }
}

async function resolveVerseFile(tomlPath: string, snapshot: Map<string, FlowRecord>, offline: boolean): Promise<FlowRecord | null> {
  const dirRel = relative(VERSE_DIR, dirname(tomlPath)).replaceAll('\\', '/')
  const id = dirRel
  const slug = slugOf(id)
  const rawToml = readFileSync(tomlPath, 'utf8')
  const parsed = parseToml(rawToml) as Record<string, unknown>

  const installCmd = `hmz flow install ${id}`
  const runCmd = `hmz exec -f ${id} "your task"`

  if (parsed.type === 'flow') {
    const entries = extractEntries(parsed)
    const readmePath = join(dirname(tomlPath), 'README.md')
    const readme = existsSync(readmePath) ? readFileSync(readmePath, 'utf8') : ''
    const description = typeof parsed.description === 'string' ? parsed.description.trim() : ''
    const name = typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim() : titleFromId(id)
    return {
      id,
      slug,
      name,
      description,
      summary: description || extractSummary(readme),
      owner: 'humanfia',
      repo: 'flowverse',
      repoUrl: `https://github.com/humanfia/flowverse/tree/main/verse/${id}`,
      subdir: `verse/${id}`,
      official: true,
      latestVersion: null,
      latestTag: null,
      ref: 'main',
      versions: [],
      entries,
      stars: 0,
      license: 'Apache-2.0',
      topics: [],
      updatedAt: null,
      readme,
      readmeDir: `verse/${id}`,
      installCmd,
      runCmd,
    }
  }

  if (parsed.type !== 'ref') return null
  const refBlock = parsed.ref as Record<string, unknown> | undefined
  if (!refBlock || refBlock.of !== 'flow' || typeof refBlock.url !== 'string') return null

  const gitUrl = parseGitUrl(refBlock.url)
  if (!gitUrl) return null

  const snap = snapshot.get(id)
  if (offline && snap) {
    return snap
  }

  const { owner, repo, pinnedRef, subdir } = gitUrl
  const repoUrl = `https://github.com/${owner}/${repo}`
  const official = owner.toLowerCase() === 'humanfia'

  if (offline) {
    return {
      id,
      slug,
      name: titleFromId(id),
      description: '',
      summary: '',
      owner,
      repo,
      repoUrl,
      subdir,
      official,
      latestVersion: null,
      latestTag: null,
      ref: pinnedRef || 'main',
      versions: [],
      entries: [],
      stars: 0,
      license: null,
      topics: [],
      updatedAt: null,
      readme: '',
      readmeDir: subdir,
      installCmd,
      runCmd,
    }
  }

  const [meta, tags] = await Promise.all([getRepoMeta(owner, repo), getRepoTags(owner, repo)])

  if (!meta) {
    // Graceful fallback if repo is not yet created or unreachable
    if (snap && snap.owner.toLowerCase() === owner.toLowerCase() && snap.repo.toLowerCase() === repo.toLowerCase()) {
      return snap
    }
    return {
      id,
      slug,
      name: titleFromId(id),
      description: '',
      summary: '',
      owner,
      repo,
      repoUrl,
      subdir,
      official,
      latestVersion: null,
      latestTag: null,
      ref: pinnedRef || 'main',
      versions: [],
      entries: [],
      stars: 0,
      license: null,
      topics: [],
      updatedAt: null,
      readme: '',
      readmeDir: subdir,
      installCmd,
      runCmd,
    }
  }

  const versions = filterTagsForFlow(tags, subdir)
  const latest = versions.find((v) => !v.prerelease) ?? versions[0] ?? null
  const chosenRef = pinnedRef ?? latest?.tag ?? meta.default_branch ?? 'main'

  const tomlRelPath = subdir ? `${subdir}/hmz.toml` : 'hmz.toml'
  const readmeSubPath = subdir ? `${subdir}/README.md` : 'README.md'

  const [flowTomlText, subReadmeText] = await Promise.all([
    fetchRawFile(owner, repo, tomlRelPath, chosenRef),
    fetchRawFile(owner, repo, readmeSubPath, chosenRef),
  ])

  let readme = subReadmeText ?? ''
  let readmeDir = subdir
  if (!readme && subdir) {
    const rootReadme = await fetchRawFile(owner, repo, 'README.md', chosenRef)
    if (rootReadme) {
      readme = rootReadme
      readmeDir = ''
    }
  }

  let flowName = titleFromId(id)
  let flowDesc = ''
  let entries: FlowEntry[] = []

  if (flowTomlText) {
    try {
      const flowToml = parseToml(flowTomlText) as Record<string, unknown>
      if (typeof flowToml.name === 'string' && flowToml.name.trim()) {
        flowName = flowToml.name.trim()
      }
      if (typeof flowToml.description === 'string' && flowToml.description.trim()) {
        flowDesc = flowToml.description.trim()
      }
      entries = extractEntries(flowToml)
    } catch {
      // Ignore malformed upstream TOML; keep fallback fields
    }
  }

  const summary = flowDesc || extractSummary(readme) || (meta.description?.trim() ?? '')
  const license =
    meta.license?.spdx_id && meta.license.spdx_id !== 'NOASSERTION' ? meta.license.spdx_id : null

  return {
    id,
    slug,
    name: flowName,
    description: flowDesc || summary,
    summary,
    owner: meta.owner?.login ?? owner,
    repo,
    repoUrl: meta.html_url || repoUrl,
    subdir,
    official: (meta.owner?.login ?? owner).toLowerCase() === 'humanfia',
    latestVersion: latest?.version ?? null,
    latestTag: latest?.tag ?? null,
    ref: chosenRef,
    versions,
    entries,
    stars: typeof meta.stargazers_count === 'number' ? meta.stargazers_count : 0,
    license,
    topics: Array.isArray(meta.topics) ? meta.topics : [],
    updatedAt: meta.pushed_at ?? null,
    readme,
    readmeDir,
    installCmd,
    runCmd,
  }
}

let cachedCatalog: Promise<FlowRecord[]> | null = null

export async function loadCatalog(options?: { forceRefresh?: boolean }): Promise<FlowRecord[]> {
  if (!options?.forceRefresh && cachedCatalog) return cachedCatalog

  const work = (async () => {
    const offline = process.env.FLOWVERSE === 'offline'
    const snapshot = readSnapshot()
    const files = walkVerseTomls(VERSE_DIR)
    const records = await Promise.all(files.map((f) => resolveVerseFile(f, snapshot, offline)))
    return records
      .filter((r): r is FlowRecord => r !== null)
      .sort((a, b) => a.name.localeCompare(b.name))
  })()

  if (!options?.forceRefresh) cachedCatalog = work
  return work
}

export function toSummary(flow: FlowRecord): FlowSummaryRecord {
  const { readme: _readme, readmeDir: _readmeDir, ...rest } = flow
  return rest
}
