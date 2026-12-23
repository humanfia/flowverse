import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { loadCatalog } from './catalog.mts'

const HERE = dirname(fileURLToPath(import.meta.url))
const SNAPSHOT_PATH = join(HERE, 'catalog.snapshot.json')

const flows = await loadCatalog({ forceRefresh: true })
const payload = {
  generatedAt: new Date().toISOString(),
  flows,
}
writeFileSync(SNAPSHOT_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8')
console.log(`Wrote ${flows.length} flow(s) to ${SNAPSHOT_PATH}`)
