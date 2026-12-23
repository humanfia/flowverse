<script setup lang="ts">
import { computed, ref } from 'vue'
import { withBase } from 'vitepress'

import { data } from '../catalog.data.mts'
import type { FlowSummaryRecord } from '../../catalog.mts'

type SourceFilter = 'all' | 'official' | 'community'
type SortKey = 'updated' | 'stars' | 'name'

const query = ref('')
const sourceFilter = ref<SourceFilter>('all')
const activeTopic = ref<string | null>(null)
const multiEntryOnly = ref(false)
const sortBy = ref<SortKey>('updated')
const copiedInstall = ref(false)

const flows = computed(() => data.flows ?? [])

const officialCount = computed(() => flows.value.filter((f) => f.official).length)
const communityCount = computed(() => flows.value.filter((f) => !f.official).length)
const multiEntryCount = computed(() => flows.value.filter((f) => f.entries.length > 1).length)

const allTopics = computed(() => {
  const counts = new Map<string, number>()
  for (const flow of flows.value) {
    for (const topic of flow.topics) {
      counts.set(topic, (counts.get(topic) ?? 0) + 1)
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 12)
    .map(([topic]) => topic)
})

const filteredFlows = computed(() => {
  const q = query.value.trim().toLowerCase()
  const list = flows.value.filter((flow) => {
    if (sourceFilter.value === 'official' && !flow.official) return false
    if (sourceFilter.value === 'community' && flow.official) return false
    if (multiEntryOnly.value && flow.entries.length <= 1) return false
    if (activeTopic.value && !flow.topics.includes(activeTopic.value)) return false
    if (!q) return true

    const haystack = [
      flow.name,
      flow.id,
      flow.description,
      flow.summary,
      flow.owner,
      flow.repo,
      ...flow.topics,
      ...flow.entries.flatMap((e) => [e.key, e.name, e.description]),
    ]
      .join(' ')
      .toLowerCase()

    return q.split(/\s+/).every((term) => haystack.includes(term))
  })

  return [...list].sort((a, b) => compareFlows(a, b, sortBy.value))
})

function compareFlows(a: FlowSummaryRecord, b: FlowSummaryRecord, key: SortKey): number {
  if (key === 'stars') {
    if (b.stars !== a.stars) return b.stars - a.stars
    return a.name.localeCompare(b.name)
  }
  if (key === 'name') {
    return a.name.localeCompare(b.name)
  }
  const ta = a.updatedAt ? Date.parse(a.updatedAt) : 0
  const tb = b.updatedAt ? Date.parse(b.updatedAt) : 0
  if (tb !== ta) return tb - ta
  return a.name.localeCompare(b.name)
}

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  const diffDays = Math.floor((Date.now() - date.getTime()) / 86_400_000)
  if (diffDays <= 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 30) return `${diffDays}d ago`
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function resetFilters() {
  query.value = ''
  sourceFilter.value = 'all'
  activeTopic.value = null
  multiEntryOnly.value = false
}

async function copySnippet() {
  try {
    await navigator.clipboard.writeText('hmz flow install <id>')
    copiedInstall.value = true
    setTimeout(() => {
      copiedInstall.value = false
    }, 1800)
  } catch {
    // Clipboard unavailable
  }
}
</script>

<template>
  <div class="fv-page">
    <header class="fv-hero">
      <div class="fv-hero-top">
        <div>
          <p class="fv-eyebrow">Official hmz flow directory</p>
          <h1 class="fv-title">Flowverse</h1>
          <p class="fv-subtitle">
            Discover, compare, and install flows for
            <a href="https://humanfia.ai/humanize/">Humanize</a>. Every entry is indexed directly from
            <code>verse/</code> and synced with its upstream GitHub releases.
          </p>
        </div>

        <div class="fv-hero-aside">
          <div class="fv-stat-pill">
            <span class="fv-stat-num">{{ flows.length }}</span>
            <span class="fv-stat-label">{{ flows.length === 1 ? 'flow indexed' : 'flows indexed' }}</span>
          </div>
          <button
            type="button"
            class="fv-quick-install"
            :title="copiedInstall ? 'Copied!' : 'Copy install command'"
            @click="copySnippet"
          >
            <span class="fv-prompt">$</span>
            <code>hmz flow install &lt;id&gt;</code>
            <span class="fv-copy-tag">{{ copiedInstall ? 'Copied' : 'Copy' }}</span>
          </button>
        </div>
      </div>
    </header>

    <section class="fv-controls" aria-label="Search and filter flows">
      <div class="fv-search-row">
        <label class="fv-search-box">
          <svg class="fv-search-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <circle cx="9" cy="9" r="6" stroke="currentColor" stroke-width="1.8" />
            <path d="M13.5 13.5L17.5 17.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </svg>
          <input
            v-model="query"
            type="search"
            class="fv-search-input"
            placeholder="Search flows by name, id, author, entry, or topic..."
            aria-label="Search flows"
          />
          <button v-if="query" type="button" class="fv-clear-btn" aria-label="Clear search" @click="query = ''">
            ×
          </button>
        </label>

        <label class="fv-sort-wrap">
          <span class="fv-sort-label">Sort</span>
          <select v-model="sortBy" class="fv-sort-select" aria-label="Sort flows">
            <option value="updated">Recently updated</option>
            <option value="stars">Most starred</option>
            <option value="name">Name (A–Z)</option>
          </select>
        </label>
      </div>

      <div class="fv-filters-row">
        <div class="fv-pill-group" role="group" aria-label="Source filter">
          <button
            type="button"
            class="fv-pill"
            :class="{ active: sourceFilter === 'all' }"
            @click="sourceFilter = 'all'"
          >
            All <span class="fv-pill-count">{{ flows.length }}</span>
          </button>
          <button
            type="button"
            class="fv-pill"
            :class="{ active: sourceFilter === 'official' }"
            @click="sourceFilter = 'official'"
          >
            Official <span class="fv-pill-count">{{ officialCount }}</span>
          </button>
          <button
            v-if="communityCount > 0"
            type="button"
            class="fv-pill"
            :class="{ active: sourceFilter === 'community' }"
            @click="sourceFilter = 'community'"
          >
            Community <span class="fv-pill-count">{{ communityCount }}</span>
          </button>
          <button
            v-if="multiEntryCount > 0"
            type="button"
            class="fv-pill"
            :class="{ active: multiEntryOnly }"
            @click="multiEntryOnly = !multiEntryOnly"
          >
            Multi-entry <span class="fv-pill-count">{{ multiEntryCount }}</span>
          </button>
        </div>

        <div v-if="allTopics.length > 0" class="fv-topic-group" role="group" aria-label="Topic filters">
          <button
            v-for="topic in allTopics"
            :key="topic"
            type="button"
            class="fv-topic-pill"
            :class="{ active: activeTopic === topic }"
            @click="activeTopic = activeTopic === topic ? null : topic"
          >
            #{{ topic }}
          </button>
        </div>
      </div>
    </section>

    <div class="fv-results-meta">
      <span>
        Showing <strong>{{ filteredFlows.length }}</strong> of {{ flows.length }}
        {{ flows.length === 1 ? 'flow' : 'flows' }}
      </span>
      <a class="fv-submit-link" href="https://github.com/humanfia/flowverse/blob/main/CONTRIBUTING.md">
        Publish a flow →
      </a>
    </div>

    <div v-if="filteredFlows.length > 0" class="fv-grid">
      <a v-for="flow in filteredFlows" :key="flow.id" :href="withBase(`/${flow.slug}`)" class="fv-card">
        <div class="fv-card-head">
          <div class="fv-card-title-wrap">
            <h2 class="fv-card-title">{{ flow.name }}</h2>
            <code class="fv-card-id">{{ flow.id }}</code>
          </div>
          <div class="fv-card-badges">
            <span v-if="flow.official" class="fv-badge fv-badge-official">Official</span>
            <span class="fv-badge fv-badge-ver">
              {{ flow.latestVersion ? `v${flow.latestVersion}` : flow.ref }}
            </span>
          </div>
        </div>

        <p class="fv-card-author">
          By <span>{{ flow.owner }}</span>
          <template v-if="flow.license"> · {{ flow.license }}</template>
        </p>

        <p class="fv-card-desc">
          {{ flow.description || flow.summary || 'Installable hmz flow indexed in Flowverse.' }}
        </p>

        <div v-if="flow.entries.length > 1" class="fv-card-entries">
          <span v-for="entry in flow.entries.slice(0, 4)" :key="entry.key" class="fv-entry-chip">
            {{ flow.id }}:{{ entry.key }}
          </span>
          <span v-if="flow.entries.length > 4" class="fv-entry-more"> +{{ flow.entries.length - 4 }} more </span>
        </div>

        <div v-if="flow.topics.length > 0" class="fv-card-topics">
          <span v-for="topic in flow.topics.slice(0, 4)" :key="topic" class="fv-topic-tag"> #{{ topic }} </span>
        </div>

        <div class="fv-card-foot">
          <span class="fv-meta-item" title="GitHub stars">
            <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <path
                d="M8 1.25l2.06 4.17 4.61.67-3.33 3.25.79 4.59L8 11.76l-4.13 2.17.79-4.59L1.33 6.09l4.61-.67L8 1.25z"
              />
            </svg>
            {{ flow.stars }}
          </span>
          <span class="fv-meta-item" :title="flow.updatedAt || ''">
            Updated {{ formatDate(flow.updatedAt) }}
          </span>
        </div>
      </a>
    </div>

    <div v-else class="fv-empty">
      <p class="fv-empty-title">No flows match your search.</p>
      <p class="fv-empty-sub">Try a broader keyword or clear the active filters.</p>
      <button type="button" class="fv-reset-btn" @click="resetFilters">Reset filters</button>
    </div>
  </div>
</template>

<style scoped>
.fv-page {
  max-width: 1180px;
  margin: 0 auto;
  padding: 36px 24px 80px;
}

.fv-hero {
  padding-bottom: 28px;
  border-bottom: 1px solid var(--vp-c-divider);
}

.fv-hero-top {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-end;
  gap: 24px;
}

.fv-eyebrow {
  margin: 0 0 8px;
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--vp-c-brand-1);
}

.fv-title {
  margin: 0;
  font-size: clamp(32px, 4vw, 44px);
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -0.025em;
  color: var(--vp-c-text-1);
}

.fv-subtitle {
  max-width: 600px;
  margin: 12px 0 0;
  font-size: 16px;
  line-height: 1.6;
  color: var(--vp-c-text-2);
}

.fv-subtitle a {
  color: var(--vp-c-brand-1);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.fv-subtitle code {
  padding: 2px 6px;
  border-radius: 5px;
  background: var(--vp-c-bg-soft);
  font-family: var(--vp-font-family-mono);
  font-size: 0.9em;
  color: var(--vp-code-color);
}

.fv-hero-aside {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 10px;
}

.fv-stat-pill {
  display: inline-flex;
  align-items: baseline;
  gap: 7px;
  padding: 5px 12px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 999px;
  background: var(--vp-c-bg-soft);
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  color: var(--vp-c-text-2);
}

.fv-stat-num {
  font-weight: 700;
  color: var(--hmz-green-ink);
}

.fv-quick-install {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 9px 14px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  background: var(--fv-card-bg);
  font-family: var(--vp-font-family-mono);
  font-size: 13px;
  color: var(--vp-c-text-1);
  cursor: pointer;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.fv-quick-install:hover {
  border-color: var(--vp-c-brand-1);
  box-shadow: var(--fv-card-shadow);
}

.fv-prompt {
  color: var(--hmz-green);
  font-weight: 700;
}

.fv-copy-tag {
  padding: 2px 7px;
  border-radius: 6px;
  background: var(--vp-c-bg-soft);
  font-size: 11px;
  color: var(--vp-c-text-2);
}

.fv-controls {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-top: 24px;
}

.fv-search-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
}

.fv-search-box {
  position: relative;
  flex: 1 1 320px;
  display: flex;
  align-items: center;
}

.fv-search-icon {
  position: absolute;
  left: 14px;
  width: 17px;
  height: 17px;
  color: var(--vp-c-text-3);
  pointer-events: none;
}

.fv-search-input {
  width: 100%;
  height: 44px;
  padding: 0 38px 0 42px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  background: var(--fv-card-bg);
  color: var(--vp-c-text-1);
  font-size: 14.5px;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.fv-search-input:focus {
  outline: none;
  border-color: var(--vp-c-brand-1);
  box-shadow: 0 0 0 3px var(--vp-c-brand-soft);
}

.fv-clear-btn {
  position: absolute;
  right: 10px;
  width: 24px;
  height: 24px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--vp-c-text-3);
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
}

.fv-clear-btn:hover {
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg-soft);
}

.fv-sort-wrap {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 44px;
  padding: 0 12px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  background: var(--fv-card-bg);
}

.fv-sort-label {
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  color: var(--vp-c-text-3);
}

.fv-sort-select {
  border: none;
  background: transparent;
  color: var(--vp-c-text-1);
  font-size: 13.5px;
  font-weight: 500;
  cursor: pointer;
}

.fv-sort-select:focus {
  outline: none;
}

.fv-filters-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 10px 16px;
}

.fv-pill-group,
.fv-topic-group {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.fv-pill,
.fv-topic-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 999px;
  background: var(--fv-card-bg);
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  color: var(--vp-c-text-2);
  cursor: pointer;
  transition: border-color 0.18s, background-color 0.18s, color 0.18s;
}

.fv-pill:hover,
.fv-topic-pill:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-text-1);
}

.fv-pill.active,
.fv-topic-pill.active {
  border-color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
  font-weight: 600;
}

.fv-pill-count {
  font-size: 11px;
  opacity: 0.78;
}

.fv-results-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 22px 0 14px;
  font-size: 13px;
  color: var(--vp-c-text-3);
}

.fv-submit-link {
  font-family: var(--vp-font-family-mono);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--vp-c-brand-1);
  text-decoration: none;
}

.fv-submit-link:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.fv-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(330px, 1fr));
  gap: 16px;
}

.fv-card {
  display: flex;
  flex-direction: column;
  padding: 20px;
  border: 1px solid var(--fv-card-border);
  border-radius: 14px;
  background: var(--fv-card-bg);
  box-shadow: var(--fv-card-shadow);
  text-decoration: none;
  color: inherit;
  transition: border-color 0.2s, transform 0.2s, box-shadow 0.2s;
}

.fv-card:hover {
  border-color: var(--fv-card-hover-border);
  transform: translateY(-2px);
  box-shadow: var(--fv-card-hover-shadow);
}

.fv-card-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
}

.fv-card-title-wrap {
  min-width: 0;
}

.fv-card-title {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  line-height: 1.3;
  color: var(--vp-c-text-1);
}

.fv-card-id {
  display: inline-block;
  margin-top: 4px;
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  color: var(--vp-code-color);
}

.fv-card-badges {
  display: flex;
  flex-shrink: 0;
  gap: 6px;
  align-items: center;
}

.fv-badge {
  padding: 2px 8px;
  border-radius: 999px;
  font-family: var(--vp-font-family-mono);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.5;
}

.fv-badge-official {
  background: var(--hmz-green-soft);
  color: var(--hmz-green-ink);
}

.fv-badge-ver {
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
}

.fv-card-author {
  margin: 8px 0 0;
  font-size: 12.5px;
  color: var(--vp-c-text-3);
}

.fv-card-author span {
  font-weight: 600;
  color: var(--vp-c-text-2);
}

.fv-card-desc {
  margin: 12px 0 0;
  font-size: 14px;
  line-height: 1.58;
  color: var(--vp-c-text-2);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.fv-card-entries {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 14px;
}

.fv-entry-chip {
  padding: 2px 8px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg-soft);
  font-family: var(--vp-font-family-mono);
  font-size: 11.5px;
  color: var(--vp-c-text-2);
}

.fv-entry-more {
  align-self: center;
  font-family: var(--vp-font-family-mono);
  font-size: 11px;
  color: var(--vp-c-text-3);
}

.fv-card-topics {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}

.fv-topic-tag {
  font-family: var(--vp-font-family-mono);
  font-size: 11.5px;
  color: var(--vp-c-brand-1);
}

.fv-card-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: auto;
  padding-top: 14px;
  border-top: 1px solid var(--vp-c-gutter);
  margin-top: 16px;
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  color: var(--vp-c-text-3);
}

.fv-meta-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.fv-meta-item svg {
  width: 14px;
  height: 14px;
  color: var(--hmz-warm);
}

.fv-empty {
  padding: 56px 24px;
  border: 1px dashed var(--vp-c-divider);
  border-radius: 14px;
  text-align: center;
  background: var(--fv-card-bg);
}

.fv-empty-title {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  color: var(--vp-c-text-1);
}

.fv-empty-sub {
  margin: 6px 0 18px;
  font-size: 14px;
  color: var(--vp-c-text-3);
}

.fv-reset-btn {
  padding: 8px 16px;
  border: 1px solid var(--vp-c-brand-1);
  border-radius: 8px;
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
  font-family: var(--vp-font-family-mono);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

@media (max-width: 720px) {
  .fv-page {
    padding: 24px 16px 64px;
  }

  .fv-hero-aside {
    align-items: flex-start;
  }

  .fv-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (prefers-reduced-motion: reduce) {
  .fv-card {
    transition: none;
  }

  .fv-card:hover {
    transform: none;
  }
}
</style>
