# Writing a quiz that actually checks understanding

Distilled from learning-science + code-comprehension research (self-explanation effect, Bloom's
taxonomy, mutation-based comprehension testing, Parson's problems, misconception-based
multiple-choice, immediate-feedback studies). Read this before writing `DATA.quiz` — a bad quiz
here is worse than no quiz, because it teaches the user that "answering" and "understanding" are
the same thing.

## Why trivia questions fail

A question like "what does `if (!token)` check for?" only requires *recognizing* code that's
right in front of them — no self-explanation is forced, no gap in their model is exposed. Research
on the self-explanation effect (Chi, Renkl) is specific: learners who *paraphrase* what they read
don't learn more than those who just re-read it. Only explanations that reference the underlying
**principle or rule** produce a learning gain. So the bar for a good question is: *can this be
answered correctly by someone who understood the surface syntax but not why it's there?* If yes,
don't ask it.

## Generation heuristic: mutate a risk line, ask about the consequence

This is the single most useful, most mechanizable idea from the research (mutation-based
consistency testing): pick a genuinely risky line from `gather_diff.py`'s output (a guard, an
error-handling branch, a changed comparison operator, a magic-number/constant, a deleted line) and
frame the question as "what if this were different/removed/changed":

| Risk signal on the line | Mutation to imagine | Question frame |
|---|---|---|
| guard/conditional added | delete it | "What input would this guard normally reject? What happens if it's removed?" |
| error handling / retry logic | change its scope | "Why retry only for X, not for Y? What would happen if it retried for both?" |
| comparison/boundary changed | flip the operator | "Why `>=` here and not `>` — what specific input distinguishes the two?" |
| numeric constant | change the value | "What determines this is 30 seconds and not 5?" |
| line deleted | reinstate it | "What used to happen here, and why was it safe to remove?" |

Pick 3-5 distinct lines, spread across different functions/files where possible — don't cluster
all questions in one hunk.

## Format: mostly free-text, a little multiple-choice

- **2-3 free-text questions.** These force an actual explanation, not recognition. Write a short
  internal rubric when you generate the question (2-4 keywords/phrases that capture the real
  principle — e.g. `idempotent`, `partial refund not income`, `no session to refresh`) so you can
  grade it later without re-deriving the answer from scratch. Grade by *meaning*, not string
  match: does their answer name the actual mechanism, even if worded differently? A confident but
  wrong explanation is a `fail`; a right mechanism in clumsy words is a `pass`; something that's
  half right (names the symptom but not the cause) is `partial`.
- **1-2 multiple-choice questions**, only where the answer space is naturally discrete (e.g.
  "which of these inputs now behaves differently?"). Every wrong option must be a **plausible
  misconception**, not a random decoy — the wrong option a confused-but-not-clueless person would
  actually pick. If you can't think of a genuine misconception for an option, that's a sign this
  question should be free-text instead.
- Never ask about pure syntax, naming, or anything answerable by re-reading the line in front of them.

## Grading and feedback

Grade and show feedback **immediately per question** (the template already does this per-question
UI on the review side, and shows all verdicts + explanations on the results page) — immediate
feedback corrects a wrong mental model before it consolidates, and the explanation itself is a
second self-explanation exposure even for a `fail`. Always include *why* in the explanation, not
just pass/fail — "you said X, but the actual reason is Y, because Z" teaches something whether
they got it right or not.

## Cap and floor

3-5 questions total. Fewer than 3 real risk lines in the diff → ask one broader "why was this
change made at all" question instead of stretching for trivial ones. More risk lines than that →
pick the 5 riskiest, don't ask about everything.
