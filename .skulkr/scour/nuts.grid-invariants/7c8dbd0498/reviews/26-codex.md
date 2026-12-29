## Declared initial-focus checks omit the state a locked Zone registers with
- where: src/nuts/preset-initial.ts:247 (loadPresetNodes)
- scenario: Mount a preset with a registered assigned pager, saved state selecting page 1, an arrange lock, and initial focus on a pane on page 1. The trial registers the pager without its state, then reconcileContainerState skips the write under the lock, so the trial checks the default page and rejects the visible target. Zone passes the saved state to createNode during registration, so page 1 is the page the JSX would open.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: declared trial seeds state through a lock-gated update instead of construction
- confidence: sure

## Declared initial-focus checks can use a stack that JSX never runs
- where: src/nuts/preset-initial.ts:215 (loadPresetNodes)
- scenario: Render a two-tab stack preset with activeId "a" and initialFocus "b" inside a StrategyRegistryProvider that registers grid only. Zone has no stack implementation in that registry, so it uses flow and both panes can be shown. The trial falls back to the built-in stack and rejects "b" because "a" is active. The later visibility lookup in initialFocusRefusal also treats the supplied registry as a source with fallbacks.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: provider registry treated as a hint instead of the renderer's strategy set
- confidence: sure

## Files read

src/nuts/index.ts
src/nuts/invariants.ts
src/nuts/preset-initial.ts

<!-- done: 2 findings, files read: 3 -->
