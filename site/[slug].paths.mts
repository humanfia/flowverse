import { adaptReadme, loadCatalog } from './.vitepress/catalog.mts'

export default {
  async paths() {
    const flows = await loadCatalog()
    return flows.map((flow) => {
      const adapted = adaptReadme(flow.readme, flow.owner, flow.repo, flow.ref, flow.readmeDir)
      const fallback = `Documentation for \`${flow.id}\` is hosted at [${flow.owner}/${flow.repo}](${flow.repoUrl}).`
      return {
        params: {
          slug: flow.slug,
          id: flow.id,
          name: flow.name,
          description: flow.description || flow.summary,
          owner: flow.owner,
          repo: flow.repo,
          repoUrl: flow.repoUrl,
          subdir: flow.subdir,
          official: flow.official,
          latestVersion: flow.latestVersion,
          latestTag: flow.latestTag,
          ref: flow.ref,
          license: flow.license,
          stars: flow.stars,
          updatedAt: flow.updatedAt,
          topics: flow.topics,
          entries: flow.entries,
          versions: flow.versions,
          installCmd: flow.installCmd,
          runCmd: flow.runCmd,
        },
        content: adapted || fallback,
      }
    })
  },
}
