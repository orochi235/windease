## A full-width grid heading makes subsequent horizontal drop seams unreachable
- where: src/react/dnd/useDropIntentTarget.ts:134 (flowAxis)
- scenario: Use a flow Zone with a two-column CSS grid and a heading child spanning both columns, followed by cards B and C side by side. The first two measured children overlap horizontally and sit on different rows, so the resolver chooses y. It groups the cards by horizontal rather than vertical overlap and scans their vertical midpoints. A horizontal move from the right side of B to the left side of C cannot select the seam between them at their shared mid-height. The grid fills rows and should resolve that seam horizontally.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first-pair inference overrides CSS grid track direction
- confidence: sure

## A split preview can switch to a pane painted underneath the original target
- where: src/react/dnd/useDropIntentTarget.ts:102 (unshiftedChildren)
- scenario: A custom strategy lays out overlapping children A and B in that order, with depths 0.4 and 0.1. Container rounds both CSS depths to 0, so B paints over A. A hover on a shared split band first picks B using the measured CSS depths. Once the split preview displaces the DOM, the next hit-test uses the base placements' unrounded depths and picks A at the same point. A release can split the obscured child.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/shell/SplitPreview.tsx
- size: design
- cause: base-layout hit-testing discards the renderer's paint order
- confidence: sure

## A split shade can paint over a sibling that covers the target pane
- where: src/react/dnd/useDropPreview.ts:141 (splitPreviewStyle)
- scenario: A Container custom strategy overlaps panes A and B at CSS depth 0, with B painted later. Hover over an exposed part of A's split band with splitPreview="element". Where the shaded half overlaps B, the shade paints over B because the shade is appended after both panes at depth 0. The part of the prospective split covered by B should remain covered.
- evidence: read
- severity: low
- fix: src/react/Container.tsx
- size: design
- cause: a later sibling at the same CSS depth cannot share the target's paint position
- confidence: sure

## An out-of-scope stack model reports a collapsed zoom target as active
- where: src/react/dnd/useStack.ts:75 (useStack)
- scenario: Draw a stack's tab strip beside its Container using the documented useStack hook. Set activeId to panel A and zoom to empty child container B in a store using the built-in collapse policy. The stack strategy rejects the zoom because B is collapsed and shows A. The tab strip's fallback selects B from its lifecycle-visible tabs and marks B active.
- evidence: read
- severity: medium
- fix: src/layout/stack.ts
- size: function
- cause: the fallback reimplements zoom selection without the collapse check
- confidence: sure

## A responsive reorder grip keeps stale display and touch behavior after resizing
- where: src/react/dnd/useReorderSources.ts:102 (bindHandlePolicy)
- scenario: In reorder="handle" mode use a span grip whose CSS changes from inline at desktop width to flex at mobile width. Mount on desktop and resize without changing the DOM. The hook leaves its inline-grip attribute set and the shipped important inline-block rule overrides the mobile flex rule. In the opposite direction, a grip first measured as flex can become an ordinary inline box without the attribute, so touch-action does not claim the gesture and a finger swipe scrolls instead of dragging.
- evidence: read
- severity: medium
- fix: src/react/styles.css
- size: design
- cause: a DOM mutation observer cannot see responsive computed-display changes
- confidence: sure

## Replacing a drop policy leaves a stationary hover showing the old decision
- where: src/react/dnd/useDropTarget.ts:53 (useDropRegistration)
- scenario: Register a target with an acceptPolicy that returns true. Hover over the center of it, then use a keyboard shortcut to change React state and replace the callback with one that returns false while keeping the pointer still. The callback ref is current, but the memoized registration options are unchanged and the hook never asks the controller to resample. The accepted marker and live preview persist until the pointer moves or drops, even though a release at that point is refused.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the registration update compares wrapper identity and misses committed policy changes
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 6 findings, files read: 5 -->
