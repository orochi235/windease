## A sized float discards the destination strategy's own size patch
- where: src/tear.ts:476 (evaluateFloatPlacement)
- scenario: A custom strategy uses `float.keys: ['size']` and returns a pixel `size` from `float.place` to set or constrain the floated pane's extent. Call `floatNode` with the normal `size` input from the stack body. The merge writes `size: undefined` after spreading the hook's patch, so the strategy loses the field it uses to size the pane. Clearing the old fixed size should leave the new size the destination hook explicitly returned.
- evidence: read
- severity: medium
- fix: src/layout/float-size-record.ts
- size: design
- cause: inherited and hook-owned sizes share one unconditional deletion
- confidence: sure

## A headless float misses the viewport already supplied to the layout
- where: src/tear.ts:125 (floatViewport)
- scenario: Draw a desktop composed with a Warp pass using `runStrategyForContainer`, then call the documented imperative `floatNode` with a point and size for the first time. The headless renderer recorded the viewport, but the float only looks for a mounted host or a previous float. Warp receives no container, skips its inverse projection, and the pane draws away from the requested point.
- evidence: read
- severity: medium
- size: function
- cause: headless layout viewport omitted from float lookup
- confidence: sure

## A headless stack or split leaves the child carrying its old float metadata
- where: src/tear.ts:135 (floatContext)
- scenario: Create two headless desktop windows with placement x/y, draw them with `runStrategyForContainer`, and stack one onto the other with `store.stackNodes`. The renderer has recorded the desktop strategy, but with no attached host or previous `floatNode` call, `floatContext` returns undefined. The original panes retain their desktop coordinates inside the stack, although the wrapper takes over the destination slot and the panes have docked into it.
- evidence: read
- severity: medium
- size: function
- cause: recorded headless strategy omitted from wrap docking
- confidence: sure

## A headless resident's measured size disappears from the float hook's destination row
- where: src/tear.ts:373 (projectFloatDestination)
- scenario: Draw a destination with `runStrategyForContainer` and pass the measured size of a resident that uses content sizing. With no mounted host, call `floatNode` with a strategy whose float hook positions the arrival beside that resident using `items[].natural`. The adapter retrieves the headless layout context, then replaces its natural-size input with a callback that only consults explicit float inputs and mounted hosts. The hook places against a missing measurement even though the resident was drawn at the measured extent.
- evidence: read
- severity: medium
- size: function
- cause: natural-size callback drops headless layout measurements
- confidence: sure

## The incoming pane loses the drag context supplied for float placement
- where: src/tear.ts:409 (evaluateFloatPlacement)
- scenario: In a headless drag engine, tear an empty nested container out of a stack. A collapse policy holds it at a small extent at rest and opens it during the drag. A destination float hook that uses the incoming item's collapse extent to position it still sees the at-rest answer. The resident projection forwards the active drag from the tear input, but the incoming projection reads only the destination's host context, which has no drag in this setup.
- evidence: read
- severity: medium
- size: line
- cause: active drag omitted from the incoming item projection
- confidence: sure

## A tear lays out surviving containers before their nested pruning is reflected
- where: src/tear.ts:369 (projectFloatDestination)
- scenario: A floating root contains group G, whose only child is an auto-pruning stack S with one tab. Tear the tab to the root. With a policy that collapses empty groups to 24px, a float hook that positions the tab next to G sees G as open. The departure projection predicts S's removal but applies it only to the root's direct child list. When the hook runs, the live tree still shows S inside G. The move then prunes S and the rendered group collapses to 24px, leaving the tab positioned against the wrong extent.
- evidence: read
- severity: medium
- size: function
- cause: projected child list uses unprojected collapse queries
- confidence: sure

## An unsized headless float loses the incoming pane's measured size
- where: src/tear.ts:414 (evaluateFloatPlacement)
- scenario: Draw a source stack with `runStrategyForContainer` and supply a measurement for a tab with content sizing. Use `floatNode` to float that tab without a size override and give the destination float hook a viewport. The incoming item contains no natural size because the lookup only consults live hosts. A hook such as Warp's then computes the coordinate conversion without the tab's available measured extent.
- evidence: read
- severity: medium
- size: function
- cause: source measure lookup ignores the recorded headless layout
- confidence: sure

## Files read
src/tear.ts

<!-- done: 7 findings, files read: 1 -->
