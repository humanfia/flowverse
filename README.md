# flowverse

[![validate](https://github.com/humanfia/flowverse/actions/workflows/validate.yml/badge.svg)](https://github.com/humanfia/flowverse/actions/workflows/validate.yml)

The official index of [humanize](https://github.com/humanfia/humanize) flows, browsable at
[humanfia.ai/flowverse](https://humanfia.ai/flowverse/).

This repository holds no flow code. Each flow lives in a public GitHub repository, and this index
points at each by a ref in `verse/<flow>/hmz.toml` (or `verse/<owner>/<flow>/hmz.toml` for
community flows). Versions come from that repository's git tags, and `hmz` pins the commit of the
version it installs.

## Layout

The root [`hmz.toml`](hmz.toml) declares this repository as a flowverse whose flows live under
[`verse/`](verse/). Each directory there holds a ref to a flow:

```toml
format = "0"
type = "ref"

[ref]
of = "flow"
url = "git+https://github.com/humanfia/basic-flows#ralph_loop"
```

- **Humanfia flows** live directly at `verse/<flow>/hmz.toml` and are referenced as `<flow>`
  (e.g. `ralph_loop`, `flame_chase`, `humanize1:rlcr`).
- **Community flows** live at `verse/<owner>/<flow>/hmz.toml` and are referenced as
  `<owner>/<flow>`.
- **Versions** are the upstream repository's `v<semver>` tags (or `<subdir>-v<semver>` when
  multiple flows share a repository). Cutting a new release only requires pushing a tag to the
  flow's repository—no pull request here is needed.

## Usage

This index is built into [hmz](https://github.com/humanfia/humanize) as its official flowverse.

```sh
hmz flow install ralph_loop
hmz exec -f ralph_loop "your task"
```

To browse flows, entries, versions, and documentation on the web, visit
[humanfia.ai/flowverse](https://humanfia.ai/flowverse/).

> [!WARNING]
> Installing a flow runs its code on your machine, and its agents work without asking for
> approval. Review in this index lowers the risk; it does not remove it. Read
> [Security](https://humanfia.ai/humanize/user/security) first.

## Directory Site (`site/`)

The web directory at [humanfia.ai/flowverse](https://humanfia.ai/flowverse/) is auto-generated from
`verse/**/hmz.toml` and upstream GitHub metadata/READMEs using VitePress:

```sh
cd site
pnpm install
pnpm dev      # local preview
pnpm build    # production build
pnpm refresh  # update .vitepress/catalog.snapshot.json
```

## Contributing

To list your flow, publish it in a public GitHub repository with an `hmz.toml` and open a pull
request adding `verse/<owner>/<flow>/hmz.toml`. See [CONTRIBUTING.md](CONTRIBUTING.md) for
details, and report a malicious flow privately as [SECURITY.md](SECURITY.md) explains.

## License

The index files, scripts, and site here are [Apache-2.0](LICENSE) &copy; Humanfia. Each flow is
under its own license in its upstream repository.
