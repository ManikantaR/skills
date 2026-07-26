---
description: Open an interactive, junior-friendly walkthrough of a diff/PR in the browser, with a comprehension quiz and a feedback bridge back to Claude.
---

Invoke the **diff-walkthrough** skill for the diff described in `$ARGUMENTS` (a PR number/URL, a
branch or ref range like `main..feature-x`, or empty to default to the current branch vs. its
upstream default branch).

Follow the skill exactly (`skills/diff-walkthrough/SKILL.md`):
- Run `bin/gather_diff.py` for the measured facts — never hand-count risk, hunks, or graph edges.
- Read the real code before writing the narrative, callouts, or quiz — never invent a flow or a
  quiz rubric for code you haven't opened.
- Write the generated HTML/JSON to a temp directory only — never into the target repo.
- Run `bin/review_bridge.py collect` in the foreground and wait for it to return; tell the user
  the page is open while you wait.
- Grade the quiz and address every submitted comment (answer it, or make the change if it's
  actionable), then run `bin/review_bridge.py results` in the foreground with the graded page.
- Summarize in chat what changed as a result of their feedback.

Arguments: `$ARGUMENTS` (optional PR/branch/ref-range; defaults to current branch vs. upstream default).
