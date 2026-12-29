## The initial-focus trial runs strategies missing from the React provider
- where: src/nuts/preset-initial.ts:279 (noteLayouts)
- scenario: Render a preset with a two-child `stack` root and initial focus on the second child under a StrategyRegistryProvider that registers only `grid`. ZoneShell renders both children in flow because the provider has no `stack` entry. The trial falls back to the built-in stack, decides only the first child shows, and throws before mounting the visible focus target.
- evidence: read
- severity: medium
- fix: src/nuts/preset-initial.ts
- size: function
- cause: partial registry lookup falls back to strategies the renderer does not use
- confidence: sure

## The declared trial omits the initial state a new Zone receives at construction
- where: src/nuts/preset-initial.ts:42 (createPresetNode)
- scenario: Give a declared nested Zone `state: { docked: true }` and `lock: { arrange: true }`. An outer stack zooms that Zone, but its collapse policy returns a zero extent when it sees `docked`, leaving the editor in front. Zone's factory passes the state to createNode, which stores it before registration even with the lock. The trial creates the Zone without state and its later reconcile skips the write under the lock, so it rejects initial focus on the editor that would actually show.
- evidence: read
- severity: medium
- fix: src/nuts/preset-initial.ts
- size: function
- cause: state applied as a later reconciliation only
- confidence: sure

## A registration listener can change the selected tab after the initial-focus check
- where: src/nuts/preset-initial.ts:376 (assertPresetInitialFocus)
- scenario: Load a stack preset with tabs `a` and `b`, with `activeId: 'a'` and `initialFocus: 'a'`. A store listener restores the user's last tab by setting `activeId: 'b'` when the stack registers. The trial suppresses registration events and accepts `a`. The actual load delivers the event and ends with `b` in front, but the loader checks only that `a` still exists and focuses the unplaced tab. It should check the selection the live load leaves before focusing.
- evidence: read
- severity: medium
- fix: src/nuts/preset.ts
- size: function
- cause: initial focus validated only on a trial that suppresses events
- confidence: sure

## Files read

src/nuts/index.ts
src/nuts/invariants.ts
src/nuts/preset-initial.ts

<!-- done: 3 findings, files read: 3 -->
