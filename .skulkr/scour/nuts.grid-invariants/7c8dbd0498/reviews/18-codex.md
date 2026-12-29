## Strip overflow can withhold the requested initial focus
- where: src/nuts/preset-initial.ts:216 (initialPresetStrip)
- scenario: Load a preset with a 300 × 200 root strip, `overflowMode: 'unplaced'`, two children each with `placement.size: 200`, and initial focus on the second. Preflight admits both because there is no count cap. The strip's `placedOf` admits only the first against the 300px viewport, but the loader focuses the second anyway. Initial focus should be rejected before the tree is registered.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: count-only visibility projection
- confidence: sure

## Initial focus can land on a child withheld by grid capacity
- where: src/nuts/preset-initial.ts:244 (assertPresetInitialFocus)
- scenario: In a root grid with `cols: 2, maxItems: 1`, give it two unpinned leaves and request initial focus on the second. Both loaders accept the target and can focus it, although grid lays out only the first leaf. The preflight should reject the target as it does for the same count cap on a strip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: grid visibility omitted from preflight
- confidence: sure

## Collapse preflight reads a stack's config before its hidden-tab fallback
- where: src/nuts/preset-initial.ts:179 (createCollapseCheck)
- scenario: Give a root strip a zoomed child stack and an ordinary editor leaf. The child stack has one hidden tab, declared as `activeId`, and `fallback: 'first'`. Use a collapse policy that returns zero extent for empty stacks still naming an active tab, reading that stack via `getNode(id)`. With initial focus on the editor, preflight sees the stale active ID and treats the zoomed stack as collapsed. Loading hides its tab and clears `activeId`, so the policy keeps the empty stack open and the strip zoom withholds the editor. Preflight should evaluate the policy against the settled config and reject that focus.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: collapse projection uses authored config
- confidence: sure

## Initial-focus preflight assumes the name “stack” always selects the built-in strategy
- where: src/nuts/preset-initial.ts:244 (assertPresetInitialFocus)
- scenario: Register `stripStrategy` as `stack` in a Store's strategy registry. Load a preset with a root using that ID, two ordinary visible leaves, and initial focus on the second. The installed strip displays both leaves, but preflight runs the built-in stack selection and rejects the second as being behind the first tab. Preflight should resolve the strategy the way the store does.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: strategy identity inferred from registry key
- confidence: sure

## Files read

src/nuts/index.ts
src/nuts/invariants.ts
src/nuts/preset-initial.ts

<!-- done: 4 findings, files read: 3 -->
