# flowverse

[![validate](https://github.com/humanfia/flowverse/actions/workflows/validate.yml/badge.svg)](https://github.com/humanfia/flowverse/actions/workflows/validate.yml)

The official index of [humanize](https://github.com/humanfia/humanize) flows: which flows
there are, which versions of each, and the exact commit each version is.

This repository holds no flow code. Each flow lives in a public GitHub repository, Humanfia's
together in [humanfia/flows](https://github.com/humanfia/flows), and this index points at each
by a ref to a flow, whose versions are that repository's tags. hmz pins the commit of the version
it installs.

## Table of Contents

- [Background](#background)
- [Install](#install)
- [Usage](#usage)
- [Contributing](#contributing)
- [License](#license)

## Background

The index is kept in two layouts side by side, one for each generation of hmz:

| Layout | Read by | Lists | Versions |
| --- | --- | --- | --- |
| [`hmz.toml`](hmz.toml) and [`verse/`](verse/) | hmz releases that read `hmz.toml` | one ref per flow | the git tags of the flow's repository |
| `flows/<flow>/<version>/flow.yaml` | earlier hmz releases | one manifest per version | the manifests |

### hmz.toml and verse/

The root [hmz.toml](hmz.toml) says this repository is a flowverse and that its flows are under
`verse/`. Each directory there holds a ref to a flow, an `hmz.toml` naming where the flow is:

```toml
format = "0"
type = "ref"

[ref]
of = "flow"
url = "git+https://github.com/humanfia/flows#ralph_loop"
```

hmz calls the flow what the URL ends in, `ralph_loop`, and takes its versions from the tags of
the repository: `v<semver>`, or `<flow>-v<semver>` for one of several flows in one repository,
are in order, and the newest that is not a prerelease is installed by default. A release is a
tag pushed to the flow's repository; nothing here changes. hmz pins the commit the tag is at
when it installs. A tag that holds no `hmz.toml` of the flow, such as one cut before the flow
had one, is listed and refused when somebody installs it.

### flows/ (frozen)

One manifest per released version of a flow. A flow of Humanfia's is listed under its name; a
flow of anybody else's under the GitHub user or organization that owns its repository, in
lowercase:

```text
flows/
├── humanize1/                      a flow of Humanfia's, by name
│   └── 0.1.0/                      a SemVer 2.0.0 version
│       └── flow.yaml               where that version is
└── alice/                          anybody else's: the owner of its repository
    └── kernel/                     the flow's name
        └── 0.1.0/
            └── flow.yaml
```

```yaml
name: humanize1
version: 0.2.0
description: "PolyArch/humanize's gen-idea, gen-plan and RLCR loops as hmz flows: plan first, then build under review."
repo: humanfia/flows
ref: humanize1-v0.2.0
commit: 59e1ff74f17bac8d31ccc41330f1115f6fa314a6
subdir: humanize1
license: Apache-2.0
```

hmz installs exactly `commit`, so a version means the same code for everybody, for good. A
published version is never edited: a change is a new version. Every field is described in
[CONTRIBUTING.md](CONTRIBUTING.md#the-manifest), and checked against
[schema/flow.schema.json](schema/flow.schema.json).

hmz calls each flow what its directory here says: `ralph_loop`, `alice/kernel`, and
`humanize1:rlcr` for a flow inside one. The flows of a flowverse you add yourself are
`@<flowverse>/<flow>` and `@<flowverse>/<owner>/<flow>`.

`flows/` is frozen at the versions released before the flows had an `hmz.toml`: it stays only
so that hmz releases already installed keep finding their flows, and takes no new versions. It
can be removed, along with [schema/](schema/) and the checks in [.github/](.github/) that read
it, once no supported hmz release reads it any more, that is once every hmz still supported
reads `hmz.toml`.

humanize ships no flow of its own. The loops it is built around (`ralph_loop`, `goal`,
`flame_chase`, `stateful_ralph`, `continue_loop`, `rlar`) are listed here like any other flow,
and are installed like any other.

## Install

Nothing to install: this index is built into [hmz](https://github.com/humanfia/humanize) as its
official flowverse.

## Usage

In `hmz`, open `/flows` and go to **Flowverses**. Pick a flow, pick one of its versions, and
install it; installed flows are the ones you can run. hmz keeps the index itself up to date in
the background, and tells you when a flow you installed has a newer version.

From a terminal, `hmz flowverses fetch official`, `hmz flowverses show official` and
`hmz flowverses install ralph_loop` do the same.

**Your own flowverse.** For hmz releases that read `hmz.toml`, any directory, archive or git
repository with an `hmz.toml` like [this one's](hmz.toml) at its root is a flowverse; add it
with `hmz flowverses add <url>`, and see
[Publishing](https://humanfia.ai/humanize/builder/publishing) for the whole format. For earlier
releases, a GitHub repository laid out like `flows/` here is one, a
`flows/<flow>/<version>/flow.yaml` or `flows/<owner>/<flow>/<version>/flow.yaml` per release,
except that a flow of anybody's may be listed by name alone there. Add it from the same
Flowverses page, next to this one. Copy [schema/](schema/) and [.github/](.github/) to give it
the same checks, setting `OWNER` in [validate.py](.github/scripts/validate.py) to whose flows
may be listed by name alone, or to `None` for anybody's.

> [!WARNING]
> Installing a flow runs its code on your machine, and its agents work without asking for
> approval. Review in this index lowers the risk; it does not remove it. Read
> [Security](https://humanfia.ai/humanize/user/security) first.

## Contributing

To list your flow, publish it in a repository of your own, with an `hmz.toml` describing it,
and open a pull request adding a ref to it at `verse/<flow>/hmz.toml`. Its versions are
then your repository's tags, and a new version needs no pull request here.
[CONTRIBUTING.md](CONTRIBUTING.md) also covers the frozen `flows/` manifests. Report a
malicious flow privately, as [SECURITY.md](SECURITY.md) explains. Everyone taking part follows
the [code of conduct](https://github.com/humanfia/.github/blob/main/CODE_OF_CONDUCT.md) every
humanfia repository shares.

## License

The manifests, schema and scripts here are [Apache-2.0](LICENSE) &copy; Humanfia. Each flow is
under its own license, named in its manifest.
