# /review-spec

Performs a structured AI review of a spec file or PR, posting annotations that appear live in the Vista UI.

Arguments: $ARGUMENTS

## Usage

```
/review-spec <file_path>
/review-spec pr <repo> <number>
```

Parse the arguments:
- If it starts with `pr `, the format is `pr <repo> <number>` — use `get_pr_specs` and scope all annotations with `pr_repo` and `pr_number`.
- Otherwise treat the whole argument as a file path — use `get_spec`.

Examples:
```
/review-spec apps/property/packs/owner_financial_services/docs/implementation_plan.md
/review-spec pr appfolio/apm_bundle 113103
```

## What the agent does

When invoked, the agent will:

1. **Fetch** the spec content via `get_spec` (local) or `get_pr_specs` (PR)
2. **Clear** existing annotations with `clear_annotations` — passing `pr_repo` and `pr_number` if reviewing a PR
3. **Post one doc-level `summary`** (no `section_id`) — a single tight paragraph, 3-5 sentences max, covering: what is being proposed, the key decision or tradeoff, any notable risks or open questions, and a one-line recommendation. This is the primary thing the human reads.
4. **Walk each major section** (h2 headings) and for every section longer than ~2 sentences, post a `summary` annotation distilling what it says in 1-3 sentences. These are collapsed by default in the UI — the human expands them only if they want detail on that section.
5. For any section with a genuine concern, add one additional annotation: `key_decision`, `risk`, `open_question`, or `flag`. Only when truly warranted — don't manufacture findings.
6. **Post a doc-level `flag`** (no `section_id`) only if there is a critical blocker.

**For PR reviews**: every `annotate_spec` call MUST include `pr_repo` and `pr_number` so annotations are scoped to the PR and appear correctly in the UI.

## Agent instructions

**Always call `clear_annotations` before posting any annotations.**

The doc-level summary is the most important output. Write it last, after reading the whole document, so it reflects the full picture. It should be the one thing a busy reviewer reads — complete enough that they can decide whether to dig in or approve without reading further.

Section summaries are compression aids, not reports. 1-3 sentences that capture the substance. Bad: "This section describes the migration approach." Good: "Data is migrated in three nightly batches rather than a single cutover, with a feature flag gating each batch — this means the old and new paths run in parallel for up to three days."

Only add risk/flag/question/decision annotations when they add something the summary doesn't already convey.

Annotation content supports markdown. Keep annotations tight.

For a PR review, review each changed file separately. For added files, focus on what's new. For modified files, focus on what changed and why it matters.

After posting all annotations, write a brief plain-text summary to the terminal (not as an annotation) with your recommendation.
