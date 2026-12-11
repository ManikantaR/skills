# Atlas project JSON — write ONE valid JSON file (UTF-8) at the path you are given.

Top-level keys (all required unless marked optional):
- project: string
- one_liner: string (one sentence, plain English)
- big_problem: string (2-4 sentences)
- principles: string[] (6-10 design rules, one sentence each)
- architecture: { layers: [{id, label}],   // 4-6 horizontal bands, top->bottom, e.g. "You / screens", "API & jobs", "Data", "AI", "Outside world"
                  nodes: [{id, label (<=40 chars), detail (<=140 chars), kind: ui|api|job|llm|data|external, layer: <layer id>}],   // 10-18 nodes
                  edges: [{from, to, label (<=60 chars)}] }   // 12-24 edges
- flows: [ { name, steps: [{actor (node id), text (<=90 chars)}] } ]   // 3-5 key end-to-end flows (sequence style), 4-8 steps each
- features: [ { id, name, area (short group name, e.g. "Receipts", "Advisor"), status: shipped|in_review|queued|planned,
                pr (string like "#480" or "#480, #482" or null), shipped_date (YYYY-MM-DD or null),
                problem, solution, how_it_works: string[] (3-6), user_sees,
                how_to_use: string[] (2-6 concrete steps: where to click, what to type), screen (id of a screens[] entry or null) } ]
   // Include ALL features from the old atlas that still matter (update statuses) PLUS everything merged since <SINCE_DATE> PLUS open PRs and queued/planned issues. Aim 20-40 features. Group related tiny PRs into one feature.
- screens: [ { id, title, path (URL path like "/receipts/123"), purpose (one sentence),
               regions: [ { type: header|nav|tabs|card|table|chart|list|form|button-row|banner|badge-row|image|sheet|stat-row,
                            label (<=40 chars), items: string[] (0-8 short strings: FICTIONAL sample content, column names, button labels) } ],
               how_to: string[] (3-6 steps) } ]   // 6-10 main screens, wireframe-level, described from the code (page.tsx components). Desktop layout order.
- how_to: [ { task ("How do I ..."), steps: string[] } ]   // 8-14 everyday tasks for the owner
- timeline: [{date, event}]   // keep important old entries, add everything since <SINCE_DATE> up to <TODAY>
- pipeline_next: [{name, why, blocked_by}]   // what is open / queued / planned, in order
- risks_and_open_questions: string[] (5-10)
- grill_questions: [{q, choices: string[4], answer_index, why}]   // 10-12; VARY answer_index (not always 0)
- stats: { shipped_since_nov25 (key name kept for app.js; means shipped since <SINCE_DATE>): int, open_prs: int, queued_issues: int }

HARD RULES
- Plain, simple English (owner prefers it). No jargon without a short explanation.
- PRIVACY: no real names, no account numbers / last-4 digits, no real amounts, no real merchants tied to the household,
  no home hostnames or IPs, no emails. Use fictional sample data in screens (e.g. "Corner Market", "$12.40", "Student A").
- Do NOT read .env files, secrets, credentials, receipts/documents content, databases, or the NAS. Code, specs, git history and GitHub issues/PRs only.
- Read-only: do not edit, commit, push, comment, label, or open anything. Use `gh` read commands and local git/grep only.
- Output only the JSON file; validate it with `python3 -c "import json;json.load(open(PATH))"` before finishing. Reply with a 5-line summary.
