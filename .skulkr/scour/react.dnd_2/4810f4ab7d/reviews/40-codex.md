## Changing an existing stylesheet's text leaves reorder touch behavior stale
- where: src/react/dnd/useReorderSources.ts:402 (bindGripDisplay)
- scenario: Render a grip as an ordinary inline span, then update a React-rendered stylesheet in the document head so the grip is flex. The initial inline mark still forces inline-block, overriding the new display until an unrelated refresh such as a window resize. The head is observed without subtree, the shared tree observer only observes attributes, and updating a style element's text does not reload it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stylesheet text changes are unobserved
- confidence: sure

## Removed undefined custom elements keep subscriptions on a mounted reorder source
- where: src/react/dnd/useReorderSources.ts:481 (bindHandlePolicy)
- scenario: An editor or dashboard keeps the same reorder wrapper mounted while it swaps out plugin custom-element tags that have yet to be defined. Each removed tag retains the wrapper's watcher until definition or wrapper teardown, and defining any removed tag still scans the current wrapper. Unlike the ruled empty-map entries, these entries keep live callbacks and the wrapper keeps a growing set of obsolete subscriptions. Refreshing the tree should drop the subscriptions for tags it no longer walks.
- evidence: read
- severity: low
- fix:
- size: function
- cause: upgrade subscriptions only removed at definition or teardown
- confidence: sure

## A strategy switch can pair the old drop resolver with the new strategy's options
- where: src/react/dnd/useDropIntentTarget.ts:1068 (useDropIntentTarget)
- scenario: A mounted registered strip uses its implicit horizontal axis. While dragging, switch its strategy and set `axis: 'y'` in one store transaction. While the old strip is still drawn and its registered options are still committed, a hover resample can resolve against the old strip implementation with the new node's config and answer vertical seams on horizontal geometry. The guard meant to keep another strategy's config out instead lets it through whenever the old strategy was found in the React registry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resolved implementation bypasses strategy ID match
- confidence: sure

## Floating panes contribute fictional insertion seams to an inner grid
- where: src/react/dnd/useDropIntentTarget.ts:1357 (useDropIntentTarget)
- scenario: Wrap a two-column grid in `floatingStrategy`. With a 24px gap, let A and B cover x=0–100 and x=124–224 respectively, both at y=0–100. Put a floating pane at x=105–145, y=0–85 and drop at (130, 90), in B below the float. With child order A, B, float and cell drops off, the float enters the computed grid row and its midpoint and edge make the resolver choose the seam after the float. The seam at the pointer should be the one before B. A free pane can still be hit for structural drops.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outer placements drive inner grid track inference
- confidence: sure

## Explicitly visible content inside a visibility-hidden boxless pane is ignored
- where: src/react/dnd/useDropIntentTarget.ts:449 (drawnNodes)
- scenario: A CSS flow pane uses `display: contents; visibility: hidden` while a rendered child sets `visibility: visible` to show its toolbar. Hover over the visible toolbar to stack or split. The boxless pane is rejected before its rendered children are walked, so the visible toolbar has no hit rectangle and the drop resolves to insertion instead.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inherited visibility treated as subtree suppression
- confidence: sure

## Keyboard policy priority changes when an older view temporarily clears its policy
- where: src/react/dnd/useDropIntentTarget.ts:1421 (useDropIntentTarget)
- scenario: Mount two views of the same container. The newer view refuses a move and the older one accepts it. Clear and restore the older view's policy. With no drag controller, the keyboard now uses the older view's policy because its controls were appended again. Pointer registrations preserve the two views' original priority when the same props change, so the newer view would still refuse the drop.
- evidence: read
- severity: low
- fix: src/react/container-controls.ts
- size: function
- cause: policy presence changes keyboard registration order
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 6 findings, files read: 5 -->
