## Initial-focus validation accepts a pane beyond a strip's pixel capacity
- where: src/nuts/preset-initial.ts:215 (initialPresetStrip)
- scenario: Load a preset with a 300px-wide root strip, `overflowMode: 'unplaced'`, two 200px-wide panes declared through `placement.size.w`, and `initialFocus` on the second pane. Both panes pass the count check because there is no `maxItems`. The strip's actual size admission retains only the first pane, but the loader focuses the second. The preset should reject focus on the withheld pane.
- evidence: read
- severity: medium
- fix: src/layout/strip/placed.ts
- size: function
- cause: count-only strip admission
- confidence: sure

## Initial-focus validation skips layouts identified outside the literal stack and strip IDs
- where: src/nuts/preset-initial.ts:244 (assertPresetInitialFocus)
- scenario: Give a root grid `cols: 1, maxItems: 1` and two visible panes, then set initial focus to the second. The loader accepts and focuses it even though the grid reports it unplaced. Likewise, registering the built-in stack under `tabs` and using that ID lets the loader focus an inactive tab. Both cases should validate against the strategy that actually lays out the parent.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: design
- cause: visibility inferred from literal strategy IDs
- confidence: sure

## Collapse policy preflight sees the original stack config after tab fallback
- where: src/nuts/preset-initial.ts:181 (createCollapseCheck)
- scenario: Load a stack with children in order `intro` (hidden), `editor`, and `tools` (an empty group). Set `activeId: 'intro', fallback: 'next', zoom: 'tools'` and request initial focus on `editor`. A collapse policy that closes empty tools while the parent's active tab is `intro` receives that original config both before and after the projected fallback to `editor`. Validation accepts the editor. In the live store the fallback updates `activeId`, the policy leaves tools open, and zoom withholds the editor. The final visibility check should pass the post-fallback parent config to the policy.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collapse projection reconstructs authored config
- confidence: sure

## Adding initial focus to a mounted preset checks its original tab selection
- where: src/nuts/preset-initial.ts:245 (assertPresetInitialFocus)
- scenario: Render a preset stack with declared `activeId: 'a'` and no initial focus. Switch to tab `b` through the store, then rerender the same preset with only `data.initialFocus: 'b'` added. The mounted stack retains its live selection, but validation reconstructs the original selection and throws even though `b` is the displayed tab. It should validate against the live selection when the existing stack stays mounted.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.tsx
- size: design
- cause: preflight ignores live config on rerender
- confidence: sure

## Files read

src/nuts/index.ts
src/nuts/invariants.ts
src/nuts/preset-initial.ts

<!-- done: 4 findings, files read: 3 -->
