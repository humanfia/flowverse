# /// script
# requires-python = ">=3.12"
# ///
"""Validates the Flowverse index: root hmz.toml and every entry under verse/."""

from __future__ import annotations

import os
import re
import sys
from pathlib import Path
from typing import Any

import tomllib

ROOT = Path(__file__).resolve().parents[2]
VERSE = ROOT / "verse"
OWNER = "humanfia"
NAME = re.compile(r"[a-z][a-z0-9_-]{0,63}")
NAMESPACE = re.compile(r"[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){0,38}")
GIT_URL = re.compile(
    r"^git\+https://github\.com/"
    r"(?P<owner>[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)/"
    r"(?P<repo>[A-Za-z0-9._-]+?)(?:\.git)?"
    r"(?:@(?P<ref>[^#\s]+))?"
    r"(?:#(?P<subdir>[^\s#]+))?$"
)


class Report:
    def __init__(self) -> None:
        self.errors = 0

    def error(self, where: str, message: str) -> None:
        self.errors += 1
        if os.environ.get("GITHUB_ACTIONS") == "true":
            escapes = {"%": "%25", "\r": "%0D", "\n": "%0A"}
            msg = message.translate(str.maketrans(escapes))
            loc = where.translate(str.maketrans({**escapes, ":": "%3A", ",": "%2C"}))
            print(f"::error file={loc}::{msg}")
        else:
            print(f"error: {where}: {message}")


def rel(path: Path) -> str:
    return path.relative_to(ROOT).as_posix()


def load_toml(report: Report, path: Path) -> dict[str, Any] | None:
    try:
        data = tomllib.loads(path.read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError, tomllib.TOMLDecodeError) as err:
        report.error(rel(path), f"invalid TOML: {err}")
        return None
    if not isinstance(data, dict):
        report.error(rel(path), "TOML root must be a table")
        return None
    return data


def check_root(report: Report) -> None:
    root_toml = ROOT / "hmz.toml"
    if not root_toml.is_file():
        report.error("hmz.toml", "missing root hmz.toml")
        return
    data = load_toml(report, root_toml)
    if data is None:
        return
    if data.get("format") != "0":
        report.error("hmz.toml", 'format must be "0"')
    if data.get("type") != "flowverse":
        report.error("hmz.toml", 'type must be "flowverse"')
    if data.get("flows") != "verse":
        report.error("hmz.toml", 'flows must be "verse"')


def check_entry(
    report: Report, toml_path: Path, namespace: str | None, flow: str
) -> None:
    where = rel(toml_path)
    data = load_toml(report, toml_path)
    if data is None:
        return
    if data.get("format") != "0":
        report.error(where, 'format must be "0"')

    kind = data.get("type")
    if kind == "flow":
        return
    if kind != "ref":
        report.error(where, f'type must be "ref" or "flow", got {kind!r}')
        return

    ref = data.get("ref")
    if not isinstance(ref, dict):
        report.error(where, "missing [ref] table")
        return
    if ref.get("of") != "flow":
        report.error(where, 'ref.of must be "flow"')
    url = ref.get("url")
    if not isinstance(url, str):
        report.error(where, "ref.url must be a string")
        return
    match = GIT_URL.fullmatch(url)
    if not match:
        report.error(
            where,
            f"ref.url {url!r} must match git+https://github.com/<owner>/<repo>[@<ref>][#<subdir>]",
        )
        return

    owner = match.group("owner").lower()
    if namespace is None and owner != OWNER:
        report.error(
            where,
            f"ref.url is owned by {owner!r}; only {OWNER}'s flows are bare under verse/<flow>/ "
            f"(list under verse/{owner}/{flow}/)",
        )
    elif namespace is not None and owner != namespace:
        report.error(
            where,
            f"ref.url is owned by {owner!r}, which does not match namespace verse/{namespace}/",
        )


def check_verse(report: Report) -> int:
    if not VERSE.is_dir():
        report.error("verse", "missing verse/ directory")
        return 0

    count = 0
    for top in sorted(VERSE.iterdir()):
        if top.is_symlink() or not top.is_dir():
            report.error(
                rel(top), "verse/ must contain only flow or namespace directories"
            )
            continue

        direct = top / "hmz.toml"
        if direct.exists():
            if not NAME.fullmatch(top.name):
                report.error(
                    rel(top),
                    f"{top.name!r} is not a valid flow name ([a-z][a-z0-9_-]*)",
                )
                continue
            if direct.is_symlink() or not direct.is_file():
                report.error(rel(direct), "hmz.toml must be a regular file")
                continue
            for extra in sorted(top.iterdir()):
                if extra.name not in ("hmz.toml", "README.md"):
                    report.error(
                        rel(extra), "unexpected file in verse/<flow>/ directory"
                    )
            check_entry(report, direct, None, top.name)
            count += 1
            continue

        if not NAMESPACE.fullmatch(top.name):
            report.error(
                rel(top),
                f"{top.name!r} is neither a flow directory with hmz.toml nor a valid GitHub namespace",
            )
            continue
        if top.name == OWNER:
            report.error(rel(top), f"{OWNER}'s flows must be bare under verse/<flow>/")
            continue

        subentries = sorted(top.iterdir())
        if not subentries:
            report.error(rel(top), "empty namespace directory")
            continue
        for sub in subentries:
            if sub.is_symlink() or not sub.is_dir():
                report.error(
                    rel(sub), "namespace directory must contain only flow directories"
                )
                continue
            if not NAME.fullmatch(sub.name):
                report.error(
                    rel(sub),
                    f"{sub.name!r} is not a valid flow name ([a-z][a-z0-9_-]*)",
                )
                continue
            toml_path = sub / "hmz.toml"
            if toml_path.is_symlink() or not toml_path.is_file():
                report.error(rel(sub), "missing hmz.toml")
                continue
            for extra in sorted(sub.iterdir()):
                if extra.name not in ("hmz.toml", "README.md"):
                    report.error(
                        rel(extra), "unexpected file in verse/<owner>/<flow>/ directory"
                    )
            check_entry(report, toml_path, top.name, sub.name)
            count += 1

    return count


def main() -> int:
    report = Report()
    check_root(report)
    count = check_verse(report)
    print(f"Validated {count} flow(s) in verse/")
    if report.errors:
        print(f"{report.errors} error(s)")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
