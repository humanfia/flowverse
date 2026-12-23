# Contributing to flowverse

Thank you for sharing a flow. This index lists flows; it does not hold them. You publish your
flow in a public GitHub repository of your own, then open a pull request here adding a ref file
under `verse/`.

See Humanize's [Publishing guide](https://humanfia.ai/humanize/builder/publishing) for how to
structure an `hmz.toml` in your flow repository.

## Submitting a flow

1. **Publish your flow in a public GitHub repository** with an `hmz.toml` (describing `id`,
   `name`, `description`, and `[entries.*]`), a `README.md`, and a `LICENSE`.
2. **Tag a SemVer release** (`v0.1.0`, or `<subdir>-v0.1.0` if multiple flows share one repo):
   ```sh
   git tag v0.1.0 && git push origin v0.1.0
   ```
3. **Add a ref file** in this repository at `verse/<owner>/<flow>/hmz.toml` (where `<owner>` is
   your GitHub username or organization in lowercase, and `<flow>` matches `[a-z][a-z0-9_]*`):
   ```toml
   format = "0"
   type = "ref"

   [ref]
   of = "flow"
   url = "git+https://github.com/<owner>/<repo>"
   ```
   If the flow lives in a subdirectory, append `#<subdir>` to `url`.
4. **Validate locally**:
   ```sh
   uv run .github/scripts/validate.py
   ```
5. **Open a pull request.** Once merged, the directory at
   [humanfia.ai/flowverse](https://humanfia.ai/flowverse/) automatically indexes your flow and
   stays in sync with your upstream tags and README—future releases require no pull request here.

## Naming rules

- **Community flows** live under `verse/<owner>/<flow>/hmz.toml`, matching the GitHub owner of
  `ref.url` in lowercase.
- **Humanfia flows** live directly under `verse/<flow>/hmz.toml`.
- Flow names must match `[a-z][a-z0-9_]{0,63}`.

## Changing the index or site

Run what CI runs before opening a pull request:

```sh
uv run .github/scripts/validate.py
uvx yamllint --strict .
uvx --from actionlint-py actionlint
uvx zizmor .
uvx ruff check .github/scripts && uvx ruff format --check .github/scripts
(cd site && pnpm install --frozen-lockfile && pnpm build)
```

Everyone taking part follows the
[code of conduct](https://github.com/humanfia/.github/blob/main/CODE_OF_CONDUCT.md) every humanfia
repository shares.
