## A drop over the lower part of a spanning grid item cannot stack or split it
- where: src/react/dnd/useDropIntentTarget.ts:416 (flowDropIntent)
- scenario: In a two-column CSS grid, let a pane span the first two rows and leave the rest of the second row empty. With stack-on-drop enabled, hover inside the center band of the spanning pane on the second row. cssGridTracks assigns the pane only to its starting row, so the empty-row branch returns an insertion before the global painted-pane hit test can run. The cursor is still over the pane and should offer the stack, as it does over the same pane on its starting row.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: empty-track return precedes the spanning-pane hit test
- confidence: sure

## Changing the built-in drop options leaves a stationary offer stale
- where: src/react/dnd/useDropIntentTarget.ts:710 (useDropIntentTarget)
- scenario: While hovering over the center of a pane in a Container, turn on its stackOnDrop prop with a keyboard shortcut. The new prop reaches the committed option ref, but the registration update watches only target identity, element identity, and the three callback identities. The current offer and preview still show an insertion until another sample, although the resolver now computes a stack at the same point.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropTarget.ts
- size: function
- cause: stationary invalidation omits resolver inputs
- confidence: sure

## An axis-aligned drop resolver misreads the seams of a quarter-turned strip
- where: src/react/dnd/useDropIntentTarget.ts:651 (useDropIntentTarget)
- scenario: Rotate a horizontal strip by 90 degrees using CSS and drag a pane from another container over it. The existing panes vary along screen y, but sorting and midpoint comparison still use screen x because the declared axis is x. Moving from the top pane to the bottom pane therefore leaves the same offer. The logical x insertion seams should follow the rotated panes.
- evidence: read
- severity: low
- fix: src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: the resolver applies axis signs to screen coordinates without mapping rotated axes
- confidence: sure

## The selected tab outside layout scope ignores configuration owned by a wrapper
- where: src/react/dnd/useStack.ts:74 (useStack)
- scenario: Register floatingStrategy(stackStrategy) under a strategy ID and configure it with inner.activeId set to the second tiled child. Render a sibling tab strip using useStack, as shown for a stack in the README. The body shows the second child and activate writes through to inner.activeId, but the sibling tab strip keeps reporting the first child because the fallback feeds the outer configuration to the bare stack strategy.
- evidence: read
- severity: medium
- fix: src/react/dnd/useStack.ts
- size: function
- cause: fallback bypasses wrapped strategy resolution
- confidence: sure

## A floating pane can be reported as the active tab of a wrapped stack
- where: src/react/dnd/useStack.ts:70 (useStack)
- scenario: In floatingStrategy(stackStrategy), put a floating child first in childOrder and configure a tiled child as active. Render useStack inside the layout overlay. Both panes have placements, so the hook reports the floating child as selected even though the inner stack is showing the tiled child. The model should identify the pane occupying the stack body.
- evidence: read
- severity: medium
- fix: src/react/dnd/useStack.ts
- size: function
- cause: every placement in the wrapper is treated as a tab-body placement
- confidence: sure

## Locking a hold-to-reorder pane leaves native text selection disabled
- where: src/react/dnd/useReorderSources.ts:290 (useReorderSources)
- scenario: Use reorder: true with touchScroll: 'hold' for a pane containing selectable prose. Lock the pane on move, or lock its parent on dragOut. Pointer handling refuses the drag and the hold guard is no longer bound, but the wrapper still matches the stylesheet rule that sets user-select and touch callout to none. Native selection and callouts should be available while there is no hold gesture.
- evidence: read
- severity: low
- fix: src/react/dnd/useReorderSources.ts
- size: line
- cause: the hold-policy attribute bypasses the same lock check that gates the hold guard
- confidence: sure

## Moving a drop element in a descendant commit leaves its stationary offer at the old location
- where: src/react/dnd/useDropTarget.ts:71 (useDropRegistration)
- scenario: Call useDropTarget in a parent and pass its element ref to a stateful child that conditionally replaces the element. During an accepted hover, make the child replace it with a box elsewhere on screen without rerendering the parent. The registration's lazy getter will find the replacement on the next hit test, but the refresh effect never runs in this commit, so the current hover still highlights the target at the old pointer position.
- evidence: read
- severity: low
- fix: src/react/dnd/useDropTarget.ts
- size: design
- cause: element identity is checked only during commits of the hook owner
- confidence: sure

## Dragging to select text inside a web component can reorder the pane
- where: src/react/dnd/useReorderSources.ts:154 (isReorderGrip)
- scenario: Under reorder: true, render a web component with an input in its open shadow root. Press inside the input and drag to select text. React sees the retargeted event on the custom element, and the selector checks never inspect the input, so a press that travels the threshold starts a pane drag. The same input in light DOM is exempt.
- evidence: read
- severity: low
- fix: src/react/dnd/useReorderSources.ts
- size: function
- cause: the editor exclusion checks the retargeted element instead of the composed event path
- confidence: likely

## A wrapped stack loses its tab-band geometry when a floating pane comes first
- where: src/react/dnd/useStack.ts:64 (useStack)
- scenario: Render useStack in the overlay of floatingStrategy(stackStrategy), with a floating pane first in childOrder and two tiled tabs behind it. The inner stack supplies band channels on the tiled children but not the floating pane. During ordinary rendering the hook checks only tabs[0], so it reports no band despite a reserved band around the tiled body.
- evidence: read
- severity: low
- fix: src/react/dnd/useStack.ts
- size: line
- cause: only the first child is checked for a band channel
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 9 findings, files read: 5 -->
