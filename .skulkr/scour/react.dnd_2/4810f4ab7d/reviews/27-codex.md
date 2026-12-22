## A scrolled grid can insert under a sticky heading instead of beside it
- where: src/react/dnd/useDropIntentTarget.ts:929 (useDropIntentTarget)
- scenario: In a row-flow scrolling grid using insertion drops, scroll a sticky top row over a later row and aim at the leading half of a sticky heading. The hit-test detects the sticky pane, but the grid insertion fallback still takes the first inferred track intersecting the pointer. A partially scrolled row whose top lies above the sticky heading can win that scan and supply its seam instead of the heading's seam.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: grid insertion ignores the sticky hit
- confidence: sure

## A spanning CSS grid item can make nearer insertion seams unreachable
- where: src/react/dnd/useDropIntentTarget.ts:595 (flowDropResolver)
- scenario: In a two-column flow grid, explicitly place the first child in column two spanning two rows and let the next two children fill column one. Both inferred rows include the spanning child first in store order. Dropping just after the midpoint of the lower left item still returns the seam before the spanning child because its midpoint is farther right and is scanned first. The resolver should map the seam beside the lower left item to that item's order position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: midpoint scan uses store order within spatial tracks
- confidence: sure

## Stack activation silently refuses a tab on another assigned page
- where: src/react/dnd/useStack.ts:145 (activate)
- scenario: Use the tab model for a stack wrapped by an assigned pager. Call its public activate callback with a visible child assigned to another page, for example from an external page-and-tab navigator. The callback returns at stack.includes, which filters by the current page. setActiveChild already checks includesTab and changes page state with the selection when given the same child directly.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: current-page membership used as selection eligibility
- confidence: sure

## A stationary drop keeps a stale seam when its target gains a DOM child
- where: src/react/dnd/useDropTarget.ts:109 (useDropRegistration)
- scenario: Register a target with a stable getInsertionIndex callback that reads its current DOM rows. While dragging over it, reveal another row through local state in a descendant so the registration owner does not render. The observer sees the direct child insertion, but the target and its ancestry are unchanged and the record is childList, so it skips resampling. The stationary offer retains the old seam even when the new row changes which seam lies under the pointer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: child-list refresh gated on target ancestry changes
- confidence: sure

## A pending reorder can start after its handle has been hidden
- where: src/react/dnd/useReorderSources.ts:438 (useReorderSources)
- scenario: Press a marked reorder handle and hide it with CSS while a touch hold is pending, for example when the row switches to its loading presentation. Leave both the handle and the node mounted. The original path is still connected, marked, editable status and locks are unchanged, and the timer can pick up the node from the now-hidden handle. A pending press should lose its grip when that grip stops rendering.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pending press validates ancestry without checking visibility
- confidence: likely

## A nested split can relayout despite the resolving container requesting a shade only
- where: src/react/dnd/useDropPreview.ts:95 (useDropPreview)
- scenario: Configure an outer container with splitPreview="element" and a custom dropIntent that resolves a split onto a grandchild, leaving the descendant container in its default layout mode. The outer container draws no layout preview, but the descendant receives the split trial and lays out both halves because it computes the mode from its own props. The shade-only request promises the pane stays put.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts, src/dnd/dropIntent.ts
- size: design
- cause: only full suppression travels with the resolved split
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 6 findings, files read: 5 -->
