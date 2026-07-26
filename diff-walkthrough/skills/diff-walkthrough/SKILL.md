---
name: diff-walkthrough
description: Open an interactive, junior-developer-friendly walkthrough of a git diff (a branch vs. its base, or a PR) in the user's actual local Chrome — a clickable changed-file graph, plain-English before/after narrative, risk-highlighted annotated diff with reformat-noise dimmed, and a short comprehension quiz derived from the diff's real risk points. Runs from a plain terminal `claude` session (no Claude Desktop / MCP browser tools required) via a tiny local bridge server. Use when the user asks to "walk me through this diff/PR visually", "review this diff with me", "help me understand this change", or wants a code-review session with comprehension checking, for themselves or someone else (e.g. a junior dev). Always regenerates fresh from the live repo — never caches or commits diff data.
---

# Diff Walkthrough

Generate a **single self-contained HTML page** for one diff (base ref vs. head ref), serve it
through the bundled local bridge server so it opens in the user's real browser at its own
`http://127.0.0.1:<port>/` URL, collect their comments + quiz answers, grade the quiz yourself,
and show a results page — all without needing Claude Desktop, the visualize tool, or any
browser-automation MCP. This must work from a bare `claude` CLI session.

**Never write the generated HTML/JSON into the target repo.** Everything is ephemeral —
write to a temp directory (e.g. `mktemp -d`) and regenerate from scratch every invocation.

The page itself ships a drag-to-resize sidebar (border between the file tree and the diff) and a
Unified/Side-by-side toggle in the header — both persisted to `localStorage` — none of that needs
authoring; it's already in `assets/template.html`.
There is no CREATE/UPDATE distinction like codebase-walkthrough; a diff walkthrough is always fresh.

## Procedure

Use TaskCreate to track this if you expect more than a couple of files changed — it's a
multi-step pipeline and losing your place mid-way wastes the user's time waiting on a browser tab.

### 1. Resolve the diff

Figure out base/head from what the user gave you:
- A PR number/URL → `gh pr diff <n> --patch` isn't quite what we need here (we need base/head
  refs, not just a patch); instead resolve `gh pr view <n> --json baseRefName,headRefName` and
  use those as `--base`/`--head`.
- A branch name or range (`main..feature-x`) → use directly.
- Nothing specified → default to the current branch vs. its upstream default branch; let
  `bin/gather_diff.py` figure out `origin/main`/`origin/master` fallback itself.

### 2. Run the facts collector

```
python3 bin/gather_diff.py --repo /path/to/repo --base <base> --head <head> --out /tmp/diffwalk-XXXX/facts.json
```

This is Python stdlib only — no install step. It parses the unified diff into structured
per-file hunks, flags reformat-only hunks (`isReformatNoise`), computes a heuristic per-line/
per-file risk score (guards, error handling, auth-sensitive paths, deletions, boundary/comparison
changes, magic numbers), and builds a lightweight "changed-together" file graph from literal
cross-references between changed files. **You never hand-count any of this — the script owns
the measurement, you own the judgement below.**

### 3. Read the real code and author the judgement layer

This is the part that must never be fabricated — same discipline as codebase-walkthrough's
"never invent a flow." For each file the script flagged with non-trivial risk, actually open
and read it (and its neighbors from `graphEdges`) before writing anything.

- **`narrativeBody`**: 1-3 short paragraphs, plain English, in the order that best explains the
  change (usually: the core mechanism first, then what depends on it) — NOT alphabetical file
  order. This is the single highest-leverage thing per the UX research: lead with a scannable
  overview, and order matters (comment quality drops for files reviewed later, so put the
  important stuff first).
- **`files[].why`**: one line per file — why THIS file changed, in the context of the whole diff.
- **`files[].callouts`**: plain-language notes anchored to a specific line (`lineIndexInFlatDiff`
  is the 0-based index into that file's hunks' lines, flattened in the order they already appear
  in `hunks[].lines` — count context lines too). Use these for genuinely non-obvious lines only;
  don't caption every line.
- **`quiz`**: see `reference/quiz-guide.md` before writing this — it is NOT optional reading, the
  quiz is worthless if it's trivia. Short version: pick 3-5 of the highest-risk lines, and for
  each, frame the question as "what would break if this changed/were removed" (mutation-style),
  not "what does this line do." Mix 2-3 free-text questions (graded by you afterward against a
  rubric, not string-matched) with 1-2 multiple-choice questions whose wrong options are
  *plausible misconceptions*, not random noise.

Fill these into a copy of `assets/template.html`'s `const DATA = {...}` block — copy the file to
your temp dir first, then edit only that block. The rendering/graph/quiz JS is generic; don't
touch it.

**Escape `</script` before embedding.** DATA gets serialized straight into a `<script>` block, and
diff text is arbitrary source code — a file that itself emits HTML (a dashboard template, a test
fixture, anything with a `<script>` string literal in it) can and does contain the literal text
`</script` in its own lines. Unescaped, that silently truncates the whole page at that point with
no error. When you serialize DATA to JSON, replace `</script` with `<\/script` (escaped forward
slash — valid JSON/JS, renders identically) before writing it into the HTML. Verify this by
grepping the final file for a bare `</script` count higher than 2 (the two real tags) before
calling step 4 done.

### 4. Serve it and wait

```
python3 bin/review_bridge.py collect /tmp/diffwalk-XXXX/review.html
```

Run this as a **foreground** Bash call (not backgrounded) — the script blocks until the user
clicks "Submit review" in the browser, then prints one line of JSON to stdout and exits. That's
your `{comments: [...], quizAnswers: [...]}`. Tell the user in chat that the page is open and
you're waiting, so they're not staring at a silent terminal.

### 5. Grade the quiz and address comments

Grade each quiz answer yourself against the rubric you wrote in step 3 — `pass`/`partial`/`fail`
plus a short explanation of the correct reasoning either way. For multiple-choice, this is a
simple index comparison; for free-text, judge whether they named the actual underlying principle
(see `reference/quiz-guide.md` — a paraphrase of the diff isn't a pass, naming the risk/invariant
is). For each submitted comment, actually do something about it: answer it, or if it's asking for
a code change, make the change (with the user's usual confirm-before-risky-action posture) and
say so in the resolution text.

### 6. Show results

Copy `assets/results_template.html`, fill its `DATA` block with `quizResults` and
`commentResolutions`, then:

```
python3 bin/review_bridge.py results /tmp/diffwalk-XXXX/results.html
```

Again foreground/blocking — it waits for the user to click "Got it" before exiting. Once it
returns, summarize in chat what you changed as a result of their comments, if anything.

## Files in this skill

- `bin/gather_diff.py` — stdlib-only diff parser + risk scorer + changed-together graph builder.
- `bin/review_bridge.py` — the local browser↔CLI bridge (`collect` and `results` modes); binds
  `127.0.0.1` on an OS-assigned ephemeral port, opens the browser, blocks on one POST, exits.
- `assets/template.html` — the review page. Edit only its `DATA` block.
- `assets/results_template.html` — the results page. Edit only its `DATA` block.
- `reference/quiz-guide.md` — why trivia questions don't work and how to generate ones that do.

## Guardrails

- Never fabricate a callout, a "why", or a quiz rubric for code you haven't actually read.
- Never write generated HTML/JSON into the target repo — temp dir only, always regenerated.
- Both bridge invocations are blocking foreground calls — don't background them, and don't try to
  poll a file instead; the whole point is the Bash tool call itself is the synchronization point.
- If `review_bridge.py` prints `{"error": "timeout"}`, tell the user plainly (30 min default) and
  ask if they want it reopened rather than silently retrying.
