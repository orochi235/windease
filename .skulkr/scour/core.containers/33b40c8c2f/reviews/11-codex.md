## A thrown collapse-policy sentinel can abort layout
- where: src/collapse.ts:114 (resolveCollapseFor)
- scenario: A custom collapse policy uses a Symbol sentinel to signal a failed lookup by throwing it. The resolver catches the sentinel, then interpolates it into the trace message, which throws a TypeError even with tracing disabled. The documented fallback is to leave the container open and continue layout.
- evidence: read
- severity: low
- fix: src/collapse.test.ts
- size: line
- cause: implicit string coercion of a caught value
- confidence: sure

## DropConfig accepts strict cell fit with cell targeting disabled
- where: src/container-config.ts:43 (DropConfig)
- scenario: A grid host sets `drop: { cell: false, fit: 'refuse' }` after turning off its cell preview and leaves strict fit in the config. Both React registrations silently omit `requireCell` when cell targeting is disabled, so a drop can fall back to an ordinary insertion. The typed configuration should reject strict cell fit without an enabled cell mode.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: independent fields allow an inactive fit rule
- confidence: sure

## Live collapse checks can combine current children with stale policy inputs
- where: src/collapse.ts:89 (resolveLiveCollapse), src/collapse.ts:112 (resolveCollapseFor)
- scenario: An app enables `notifyMs` and uses a custom collapse policy that reads the pane's `meta.keepRail` through `input.store.getNode(id)`, returning 24px when true and zero otherwise. The app clears the flag and immediately runs a strict split beside the empty pane in the same strip, before publication catches up. The live check uses current child records to decide whether to consult the policy, but the policy still reads the old flag and charges 24px to the split. A split that fits the current state can fail with `NoSpaceError`. The policy input needs to expose the record view used for the calculation.
- evidence: read
- severity: medium
- fix: src/split.ts, src/focus/strategy-visibility.ts
- size: design
- cause: policy receives the same store interface for published and truth projections
- confidence: likely

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts

<!-- done: 3 findings, files read: 5 -->
