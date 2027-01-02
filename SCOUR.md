# What scour's agents should know about windease

## Reviewers

Read the repo's CLAUDE.md and docs/concepts.md first. The core (everything outside `src/react/` and the `*-dom.ts`
adapters) must run with no DOM; a DOM read or write there is a defect. `canAccept` runs on every pointermove and must
stay O(items). Every store operation commits whole or is undone whole, and event listeners run only after it commits
(docs/concepts.md, "Transactions"), so a listener cannot act midway through one; a write to store state that bypasses
`src/store/write.ts` is a defect, since an undo would miss it.

## Fixers

Do not list a bug fix in CHANGELOG.md. Add a line under `## Unreleased` only when the fix breaks existing code, adds
public API, or changes documented behavior an app may have to react to; a break also needs a README note. Diagnostics go
through `trace(category, …)`, never `console.log`.
