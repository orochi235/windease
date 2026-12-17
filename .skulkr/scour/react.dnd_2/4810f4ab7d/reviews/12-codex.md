## An empty CSS Grid track suppresses split hits on a spanning pane
- where: src/react/dnd/useDropIntentTarget.ts:416 (flowDropIntent)
- scenario: In a two-column CSS grid, a single pane spans two rows. Drop near its lower edge in the second row with split-on-drop enabled. The pane is assigned only to its starting row, so the second row takes the empty-row insertion path before the full-rectangle split hit-test runs.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: empty-track return precedes spanning-pane hit-test
- confidence: sure

## Changing intent options in place can leave a stationary drop preview stale
- where: src/react/dnd/useDropIntentTarget.ts:709 (useDropIntentTarget)
- scenario: While an accepted insert preview is visible over a pane center, toggle the destination's stackOnDrop prop with the pointer stationary. The resolver will now return stack when sampled, but its registration object and all tracked resolver identities are unchanged, so the old insert preview stays visible until another sample. Pointer-up can resolve a stack from the same point.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropTarget.ts
- size: function
- cause: registration refresh ignores live intent configuration
- confidence: sure

## Wrapped stacks keep drops that should go to the enclosing split
- where: src/react/dnd/useDropIntentTarget.ts:505 (useDropIntentTarget)
- scenario: Register a stack wrapped with `warp(stackStrategy, [swell({})])` inside a split-enabled strip. Hover the visible tab body at the enclosing strip's split edge. The target's resolved strategy name is `warp(stack, swell)`, so the inner target never cedes and the parent split cannot be offered. A plain stack at the same point cedes.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: stack detection ignores strategy wrappers
- confidence: sure

## CSS-hidden children influence insertion seams
- where: src/react/dnd/useDropIntentTarget.ts:581 (useDropIntentTarget)
- scenario: Use CSS to set the last pane of a flow list to `display: none` at a responsive breakpoint while keeping it lifecycle-visible. Dropping after the last drawn pane appends after the CSS-hidden child because its zero rectangle still counts as drawn. A custom resolver also receives that zero rectangle even though the pane has no box.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: DOM measurement checks aria-hidden but ignores missing boxes
- confidence: sure

## A reorder press can start dragging a replacement node
- where: src/react/dnd/useReorderSources.ts:253 (useReorderSources)
- scenario: Press the wrapper of an imperative child, then synchronously unregister it and register and show a replacement with the same ID under the same parent, before crossing the drag threshold. The keyed wrapper can stay connected throughout. The pending press only checks the current node's ID, parent and visibility, so it starts a drag on the replacement. An explicit DragHandle already checks lifecycle identity in this sequence.
- evidence: read
- severity: medium
- fix: src/react/dnd/useReorderSources.ts
- size: function
- cause: pending press has no node-instance check
- confidence: sure

## Reorder starts from text fields inside shadow-root widgets
- where: src/react/dnd/useReorderSources.ts:230 (useReorderSources)
- scenario: Put an ordinary web component with a shadow-root text input inside a `reorder: true` pane. Press inside the input and move to select text. The pointer event is retargeted to the custom element, so the reorder handler sees a non-editor and starts a drag instead of leaving the press to the input.
- evidence: read
- severity: medium
- fix: src/react/dnd/useReorderSources.ts
- size: function
- cause: editor exemption reads a retargeted event target
- confidence: sure

## The stack model outside layout scope ignores nested selection options
- where: src/react/dnd/useStack.ts:76 (useStack)
- scenario: Use the documented outside-layout tab strip with `floatingStrategy(stackStrategy)` and its stack options in `config.inner`. Select the second docked tab. `activate` writes the nested activeId and the actual body switches, but the fallback reads only outer options and keeps reporting the first tab as active.
- evidence: read
- severity: medium
- fix: src/react/dnd/useStack.ts
- size: function
- cause: fallback bypasses wrapper-aware stack resolution
- confidence: sure

## A floating child can mask the active stack tab and its band
- where: src/react/dnd/useStack.ts:64 (useStack)
- scenario: In the overlay of a `floatingStrategy(stackStrategy)` host, put a floating child first in childOrder and a docked active tab second. Both have placements, but only the docked pane has the stack's band channel. The hook reports the floating child as active and returns no band, so a tab strip that uses the band is absent despite the strategy reserving space for it.
- evidence: read
- severity: medium
- fix: src/react/dnd/useStack.ts
- size: function
- cause: first tab and first placement are treated as stack geometry
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 8 findings, files read: 5 -->
