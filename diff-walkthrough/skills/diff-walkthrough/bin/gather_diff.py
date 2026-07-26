#!/usr/bin/env python3
"""gather_diff.py — deterministic facts collector for the diff-walkthrough skill.

Python 3 stdlib only, no deps. Always regenerates from the live repo state —
never reads or writes a cached/committed diff. Emits one JSON blob to stdout
(or --out FILE) containing, per changed file, parsed hunks with a lightweight
"is this line just reformatting?" flag and a heuristic risk score, plus a
changed-together file graph. Claude reads this JSON and does all the actual
judgement (narrative, callouts, quiz) — this script only measures.

Usage:
    gather_diff.py [--repo PATH] [--base REF] [--head REF] [--out FILE]

Defaults: --repo=cwd, --base=the repo's default branch (origin/main or
origin/master, falling back to 'main'/'master' if no origin), --head=WORKING
— diffs base's tree straight against the current working tree, so staged,
unstaged, AND untracked-new files are all included. This is the common case:
reviewing your own in-progress changes before committing. Pass an explicit
--head (a branch/tag/commit) for the "diff this branch/PR against its base"
case instead.
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

RISK_PATTERNS = [
    (re.compile(r"\b(if|elif|while)\s*\("), "conditional/guard changed"),
    (re.compile(r"\b(null|None|nil|undefined)\b"), "null/nil handling"),
    (re.compile(r"\b(try|except|catch|finally|throw|raise)\b"), "error handling"),
    (re.compile(r"\b(auth|token|password|secret|credential|jwt|session)\b", re.I), "auth/security-sensitive"),
    (re.compile(r"[<>=!]=?=?\s*[\d'\"]"), "comparison/boundary changed"),
    (re.compile(r"\b\d{2,}\b"), "numeric constant"),
]
DELETION_RISK = "line removed"


def run(cmd: list[str], cwd: str) -> str:
    r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    return r.stdout


def default_base(repo: str) -> str:
    for ref in ("origin/main", "origin/master", "main", "master"):
        out = run(["git", "rev-parse", "--verify", "--quiet", ref], repo)
        if out.strip():
            return ref
    return "HEAD~1"


def norm(line: str) -> str:
    """Strip a diff line's leading marker + all whitespace, for reformat detection."""
    return re.sub(r"\s+", "", line[1:] if line[:1] in "+-" else line)


def score_line(text: str, is_removed: bool) -> tuple[int, list[str]]:
    reasons = []
    score = 0
    if is_removed:
        reasons.append(DELETION_RISK)
        score += 1
    for pattern, reason in RISK_PATTERNS:
        if pattern.search(text):
            reasons.append(reason)
            score += 1
    return score, reasons


def parse_unified_diff(raw: str) -> list[dict]:
    """Parse `git diff` unified output into a list of per-file records."""
    files: list[dict] = []
    current = None
    hunk = None
    old_no = new_no = 0

    for line in raw.splitlines():
        if line.startswith("diff --git "):
            if current is not None:
                files.append(current)
            current = {"path": None, "oldPath": None, "hunks": [], "isBinary": False}
            continue
        if current is None:
            continue
        if line.startswith("--- "):
            p = line[4:]
            current["oldPath"] = None if p == "/dev/null" else p[2:]
            continue
        if line.startswith("+++ "):
            p = line[4:]
            current["path"] = current["oldPath"] if p == "/dev/null" else p[2:]
            continue
        if line.startswith("Binary files"):
            current["isBinary"] = True
            continue
        m = re.match(r"^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@(.*)$", line)
        if m:
            old_no, new_no = int(m.group(1)), int(m.group(2))
            hunk = {"header": line, "lines": []}
            current["hunks"].append(hunk)
            continue
        if hunk is None:
            continue
        if not line:
            line = " "
        marker = line[0]
        text = line[1:]
        if marker == "+":
            score, reasons = score_line(text, is_removed=False)
            hunk["lines"].append({
                "type": "add", "oldNo": None, "newNo": new_no,
                "text": text, "riskScore": score, "riskReasons": reasons,
            })
            new_no += 1
        elif marker == "-":
            score, reasons = score_line(text, is_removed=True)
            hunk["lines"].append({
                "type": "del", "oldNo": old_no, "newNo": None,
                "text": text, "riskScore": score, "riskReasons": reasons,
            })
            old_no += 1
        else:
            hunk["lines"].append({
                "type": "ctx", "oldNo": old_no, "newNo": new_no,
                "text": text, "riskScore": 0, "riskReasons": [],
            })
            old_no += 1
            new_no += 1

    if current is not None:
        files.append(current)
    return [f for f in files if f["path"]]


def mark_reformat_noise(hunk: dict) -> None:
    """Flag a hunk's changed lines as reformat-only if every removed line's
    normalized (whitespace-stripped) text matches some added line's — i.e.
    the only difference in the whole hunk is whitespace/indentation."""
    removed = [norm(l["text"]) for l in hunk["lines"] if l["type"] == "del"]
    added = [norm(l["text"]) for l in hunk["lines"] if l["type"] == "add"]
    if not removed or not added:
        return
    if sorted(removed) == sorted(added):
        for l in hunk["lines"]:
            if l["type"] in ("add", "del"):
                l["isReformatNoise"] = True
                return
    for l in hunk["lines"]:
        l.setdefault("isReformatNoise", False)


def synthesize_untracked_file(repo: str, rel_path: str) -> dict:
    """`git diff` never shows untracked files at all. For WORKING mode, treat
    each untracked file as one giant "all lines added" hunk so it shows up in
    the walkthrough like any other new file — this is exactly the case for a
    freshly-written file that hasn't been `git add`ed yet."""
    text = (Path(repo) / rel_path).read_text(errors="replace")
    lines = text.splitlines()
    hunk_lines = []
    for i, text_line in enumerate(lines, start=1):
        score, reasons = score_line(text_line, is_removed=False)
        hunk_lines.append({
            "type": "add", "oldNo": None, "newNo": i,
            "text": text_line, "riskScore": score, "riskReasons": reasons,
            "isReformatNoise": False,
        })
    return {
        "path": rel_path, "oldPath": None, "isBinary": False,
        "hunks": [{"header": f"@@ -0,0 +1,{len(lines)} @@ (new file)", "lines": hunk_lines}],
    }


def list_untracked(repo: str) -> list[str]:
    out = run(["git", "status", "--porcelain", "--untracked-files=all"], repo)
    return [line[3:] for line in out.splitlines() if line.startswith("??")]


def file_risk_score(f: dict) -> int:
    return sum(l["riskScore"] for h in f["hunks"] for l in h["lines"])


def build_graph_edges(files: list[dict], repo: str) -> list[dict]:
    """Cheap 'changed together' signal: does file A's new content reference
    file B's basename (import/require/module path)? No AST — just a
    substring heuristic, good enough to suggest relatedness, not proof.
    Reads straight off the working tree (not `git show HEAD:`) so this also
    works for uncommitted changes, which is the common case when reviewing
    your own in-progress edits before committing."""
    edges = []
    stems = {f["path"]: Path(f["path"]).stem for f in files}
    contents = {}
    for f in files:
        p = Path(repo) / f["path"]
        contents[f["path"]] = p.read_text(errors="replace") if p.is_file() else ""
    paths = list(stems.keys())
    for i, a in enumerate(paths):
        for b in paths[i + 1:]:
            stem_b = stems[b]
            stem_a = stems[a]
            if len(stem_b) > 2 and stem_b in contents.get(a, ""):
                edges.append({"from": a, "to": b, "reason": f"references '{stem_b}'"})
            elif len(stem_a) > 2 and stem_a in contents.get(b, ""):
                edges.append({"from": b, "to": a, "reason": f"references '{stem_a}'"})
    return edges


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", default=".")
    ap.add_argument("--base", default=None)
    ap.add_argument(
        "--head", default="WORKING",
        help="a ref, or the default 'WORKING' to diff the base against the "
             "current working tree (staged + unstaged, uncommitted included) "
             "— use this for reviewing your own in-progress changes.",
    )
    ap.add_argument("--out", default=None)
    args = ap.parse_args()

    repo = str(Path(args.repo).resolve())
    base = args.base or default_base(repo)

    if args.head == "WORKING":
        # Two-dot: base's tree vs. the actual working tree, uncommitted changes included.
        raw = run(["git", "diff", base, "--", "."], repo)
    else:
        # Three-dot: diff at the merge-base, the usual "what does this branch/PR add" view.
        raw = run(["git", "diff", f"{base}...{args.head}", "--", "."], repo)
    files = parse_unified_diff(raw)

    if args.head == "WORKING":
        for rel_path in list_untracked(repo):
            files.append(synthesize_untracked_file(repo, rel_path))

    for f in files:
        for h in f["hunks"]:
            mark_reformat_noise(h)
        f["riskScore"] = file_risk_score(f)

    files.sort(key=lambda f: -f["riskScore"])

    numstat_ref = base if args.head == "WORKING" else f"{base}...{args.head}"
    numstat = run(["git", "diff", "--numstat", numstat_ref, "--", "."], repo)
    counts = {}
    for line in numstat.splitlines():
        parts = line.split("\t")
        if len(parts) == 3:
            add, dele, path = parts
            counts[path] = {
                "additions": 0 if add == "-" else int(add),
                "deletions": 0 if dele == "-" else int(dele),
            }
    for f in files:
        if f["path"] in counts:
            f["additions"] = counts[f["path"]]["additions"]
            f["deletions"] = counts[f["path"]]["deletions"]
        else:
            # Untracked files never appear in `git diff --numstat` — count
            # directly from the synthesized all-additions hunk instead.
            f["additions"] = sum(len(h["lines"]) for h in f["hunks"])
            f["deletions"] = 0

    graph_edges = build_graph_edges(files, repo)

    out = {
        "meta": {"repo": repo, "base": base, "head": args.head},
        "files": files,
        "graphEdges": graph_edges,
    }

    text = json.dumps(out, indent=2)
    if args.out:
        Path(args.out).write_text(text)
        print(f"wrote {args.out} ({len(files)} files, {len(graph_edges)} graph edges)")
    else:
        print(text)
    return 0


if __name__ == "__main__":
    sys.exit(main())
