<script setup lang="ts">
import { computed, ref } from 'vue'
import { useData, withBase } from 'vitepress'

import type { FlowEntry, FlowVersion } from '../../catalog.mts'

interface FlowPageParams {
  slug: string
  id: string
  name: string
  description: string
  owner: string
  repo: string
  repoUrl: string
  subdir: string
  official: boolean
  latestVersion: string | null
  latestTag: string | null
  ref: string
  license: string | null
  stars: number
  updatedAt: string | null
  topics: string[]
  entries: FlowEntry[]
  versions: FlowVersion[]
  installCmd: string
  runCmd: string
}

const { params } = useData()
const flow = computed(() => (params.value ?? {}) as FlowPageParams)
const copiedKey = ref<string | null>(null)

const sourceTreeUrl = computed(() => {
  if (!flow.value.repoUrl) return '#'
  if (flow.value.subdir) {
    return `${flow.value.repoUrl}/tree/${encodeURIComponent(flow.value.ref)}/${flow.value.subdir}`
  }
  return flow.value.repoUrl
})

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

async function copyText(key: string, text: string) {
  try {
    await navigator.clipboard.writeText(text)
    copiedKey.value = key
    setTimeout(() => {
      if (copiedKey.value === key) copiedKey.value = null
    }, 1800)
  } catch {
    // Clipboard unavailable
  }
}
</script>

<template>
  <section class="fh-wrap">
    <a :href="withBase('/')" class="fh-back">← All flows in Flowverse</a>

    <div class="fh-title-row">
      <div>
        <div class="fh-heading-line">
          <h1 class="fh-title">{{ flow.name }}</h1>
          <span v-if="flow.official" class="fh-badge fh-badge-official">Official</span>
          <span class="fh-badge fh-badge-ver">
            {{ flow.latestVersion ? `v${flow.latestVersion}` : flow.ref }}
          </span>
        </div>
        <p class="fh-id-line">
          <code>{{ flow.id }}</code>
          <span class="fh-dot">·</span>
          <span>By <strong>{{ flow.owner }}</strong></span>
          <template v-if="flow.license">
            <span class="fh-dot">·</span>
            <span>{{ flow.license }}</span>
          </template>
          <span class="fh-dot">·</span>
          <span>★ {{ flow.stars ?? 0 }}</span>
          <template v-if="flow.updatedAt">
            <span class="fh-dot">·</span>
            <span>Updated {{ formatDate(flow.updatedAt) }}</span>
          </template>
        </p>
      </div>

      <a :href="sourceTreeUrl" target="_blank" rel="noopener" class="fh-repo-btn">
        View on GitHub ↗
      </a>
    </div>

    <p v-if="flow.description" class="fh-desc">{{ flow.description }}</p>

    <div v-if="flow.topics?.length" class="fh-topics">
      <span v-for="topic in flow.topics" :key="topic" class="fh-topic">#{{ topic }}</span>
    </div>

    <div class="fh-commands">
      <div class="fh-cmd-box">
        <span class="fh-cmd-label">Install</span>
        <div class="fh-cmd-line">
          <code>{{ flow.installCmd }}</code>
          <button type="button" class="fh-copy-btn" @click="copyText('install', flow.installCmd)">
            {{ copiedKey === 'install' ? 'Copied' : 'Copy' }}
          </button>
        </div>
      </div>

      <div class="fh-cmd-box">
        <span class="fh-cmd-label">Run</span>
        <div class="fh-cmd-line">
          <code>{{ flow.runCmd }}</code>
          <button type="button" class="fh-copy-btn" @click="copyText('run', flow.runCmd)">
            {{ copiedKey === 'run' ? 'Copied' : 'Copy' }}
          </button>
        </div>
      </div>
    </div>

    <div v-if="flow.entries && flow.entries.length > 1" class="fh-section">
      <h2 class="fh-section-title">Entries ({{ flow.entries.length }})</h2>
      <div class="fh-entries">
        <div v-for="entry in flow.entries" :key="entry.key" class="fh-entry-card">
          <div class="fh-entry-head">
            <code class="fh-entry-ref">{{ flow.id }}:{{ entry.key }}</code>
            <span v-if="entry.name && entry.name !== entry.key" class="fh-entry-name">{{ entry.name }}</span>
          </div>
          <p v-if="entry.description" class="fh-entry-desc">{{ entry.description }}</p>
        </div>
      </div>
    </div>

    <div v-if="flow.versions && flow.versions.length > 0" class="fh-section">
      <h2 class="fh-section-title">Releases</h2>
      <div class="fh-versions">
        <a
          v-for="ver in flow.versions.slice(0, 12)"
          :key="ver.tag"
          :href="`${flow.repoUrl}/releases/tag/${encodeURIComponent(ver.tag)}`"
          target="_blank"
          rel="noopener"
          class="fh-ver-pill"
          :class="{ latest: ver.tag === flow.latestTag }"
        >
          v{{ ver.version }}
        </a>
        <span v-if="flow.versions.length > 12" class="fh-ver-more">
          +{{ flow.versions.length - 12 }} more on GitHub
        </span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.fh-wrap {
  padding-bottom: 24px;
  border-bottom: 1px solid var(--vp-c-divider);
}

.fh-back {
  display: inline-block;
  margin-bottom: 16px;
  font-family: var(--vp-font-family-mono);
  font-size: 13px;
  font-weight: 500;
  color: var(--vp-c-brand-1);
  text-decoration: none;
}

.fh-back:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.fh-title-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
}

.fh-heading-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.fh-title {
  margin: 0 !important;
  font-size: clamp(28px, 3.6vw, 38px) !important;
  line-height: 1.15 !important;
  letter-spacing: -0.02em;
}

.fh-badge {
  padding: 2px 9px;
  border-radius: 999px;
  font-family: var(--vp-font-family-mono);
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.6;
}

.fh-badge-official {
  background: var(--hmz-green-soft);
  color: var(--hmz-green-ink);
}

.fh-badge-ver {
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
}

.fh-id-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 10px 0 0 !important;
  font-size: 13.5px;
  color: var(--vp-c-text-2);
}

.fh-id-line code {
  font-family: var(--vp-font-family-mono);
  font-size: 13px;
  color: var(--vp-code-color);
}

.fh-dot {
  color: var(--vp-c-text-3);
}

.fh-repo-btn {
  display: inline-flex;
  align-items: center;
  padding: 8px 14px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 9px;
  background: var(--fv-card-bg);
  font-family: var(--vp-font-family-mono);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--vp-c-text-1) !important;
  text-decoration: none !important;
  transition: border-color 0.2s;
}

.fh-repo-btn:hover {
  border-color: var(--vp-c-brand-1);
}

.fh-desc {
  margin: 14px 0 0 !important;
  font-size: 16px;
  line-height: 1.6;
  color: var(--vp-c-text-2);
}

.fh-topics {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.fh-topic {
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  color: var(--vp-c-brand-1);
}

.fh-commands {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 12px;
  margin-top: 20px;
}

.fh-cmd-box {
  padding: 12px 14px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  background: var(--fv-card-bg);
}

.fh-cmd-label {
  display: block;
  margin-bottom: 6px;
  font-family: var(--vp-font-family-mono);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--vp-c-text-3);
}

.fh-cmd-line {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.fh-cmd-line code {
  overflow-x: auto;
  white-space: nowrap;
  background: transparent !important;
  padding: 0 !important;
  font-family: var(--vp-font-family-mono);
  font-size: 13px;
  color: var(--vp-c-text-1) !important;
}

.fh-copy-btn {
  flex-shrink: 0;
  padding: 3px 9px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg-soft);
  font-family: var(--vp-font-family-mono);
  font-size: 11px;
  color: var(--vp-c-text-2);
  cursor: pointer;
}

.fh-copy-btn:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}

.fh-section {
  margin-top: 22px;
}

.fh-section-title {
  margin: 0 0 10px !important;
  padding: 0 !important;
  border: none !important;
  font-family: var(--vp-font-family-mono);
  font-size: 12px !important;
  font-weight: 600 !important;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--vp-c-text-3);
}

.fh-entries {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 10px;
}

.fh-entry-card {
  padding: 12px 14px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  background: var(--fv-card-bg);
}

.fh-entry-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px;
}

.fh-entry-ref {
  font-family: var(--vp-font-family-mono);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--vp-code-color);
  background: transparent !important;
  padding: 0 !important;
}

.fh-entry-name {
  font-size: 12.5px;
  color: var(--vp-c-text-3);
}

.fh-entry-desc {
  margin: 6px 0 0 !important;
  font-size: 13px;
  line-height: 1.5;
  color: var(--vp-c-text-2);
}

.fh-versions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
}

.fh-ver-pill {
  padding: 3px 10px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 999px;
  background: var(--fv-card-bg);
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  color: var(--vp-c-text-2) !important;
  text-decoration: none !important;
}

.fh-ver-pill:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1) !important;
}

.fh-ver-pill.latest {
  border-color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1) !important;
  font-weight: 600;
}

.fh-ver-more {
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  color: var(--vp-c-text-3);
}
</style>
