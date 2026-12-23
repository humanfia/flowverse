import { loadCatalog, toSummary, type FlowSummaryRecord } from '../catalog.mts'

export interface CatalogData {
  flows: FlowSummaryRecord[]
  generatedAt: string
}

declare const data: CatalogData
export { data }

export default {
  async load(): Promise<CatalogData> {
    const flows = await loadCatalog()
    return {
      flows: flows.map(toSummary),
      generatedAt: new Date().toISOString(),
    }
  },
}
