## Initial focus can raise its pane out of the preset viewport
- where: src/nuts/preset-initial.ts:377 (assertPresetInitialFocus)
- scenario: Load a 300px-wide horizontal strip with `overflowMode: 'unplaced'`, `raise: 'focus'`, and two 200px-wide panes in order A, B. Set `initialFocus: 'A'`. The trial checks A before the focus operation and rolls back its viewport information with the trial tree. In the real load, raising A checks the reordered strip without a viewport, so the headless strip admits both panes and the raise moves A last. Rendering at 300px puts B on screen and leaves focused A unplaced. The focus check and its raise should use the same viewport so the initially visible pane stays enterable.
- evidence: read
- severity: medium
- fix: src/nuts/preset.ts
- size: design
- cause: trial validates before focus and discards geometry used for admission
- confidence: sure

## Declared focus trials drop saved state that React installs at registration
- where: src/nuts/preset-initial.ts:249 (loadPresetNodes)
- scenario: Render a preset through `presetElement` with a page strategy, saved state `{ page: 1 }`, an arrange lock on the pager, and initial focus on a pane assigned to page 1. Zone passes its state to `createNode`, so the real pager starts on page 1 even though its later state reconcile skips under the lock. The declared trial constructs the pager without state and skips the only write under that same lock. It checks focus against page 0 and rejects a pane the mounted pager would show.
- evidence: read
- severity: medium
- fix: src/nuts/preset.test.ts, src/react/stories/presetCode.test.tsx
- size: function
- cause: trial models declared state only as a post-registration reconcile
- confidence: sure

## Files read

src/nuts/index.ts
src/nuts/invariants.ts
src/nuts/preset-initial.ts

<!-- done: 2 findings, files read: 3 -->
