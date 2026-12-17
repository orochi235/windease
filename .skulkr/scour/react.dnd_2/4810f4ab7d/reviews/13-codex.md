## A floating pane can make its wrapped stack cede the drop to an enclosing split
- where: src/react/dnd/useDropIntentTarget.ts:518 (useDropIntentTarget)
- scenario: Wrap a stack in floatingStrategy and place a floating pane outside the shown tab body. Hover over that pane with an enclosing split target available → the wrapper is detected as a stack and any direct child rectangle makes it cede, so the enclosing split can take a drop over the floating pane. Ceding should be limited to the shown stack body. The displaced-preview branch also tests every base placement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stack membership ignored in ceding hit-test
- confidence: sure

## CSS grid hit-testing omits physical left and right track alignment
- where: src/react/dnd/useDropIntentTarget.ts:306 (cssGridTracks)
- scenario: Use a column-flow grid with two fixed-width columns and justify-content: right in a wider LTR content box → the computed track positions start at the left padding. Child rectangles miss those reconstructed tracks, forcing the occupied-rectangle fallback and losing the ability to insert within the correct column over its empty aligned area.
- evidence: read
- severity: low
- fix:
- size: function
- cause: omitted CSS alignment keywords
- confidence: sure

## A nested split target suppresses its element preview
- where: src/react/dnd/useDropPreview.ts:104 (useDropPreview)
- scenario: An enclosing target's custom resolver offers an accepted split onto a pane inside a nested placed container configured with splitPreview="element". The pane's parent has role "target". Element mode skips computing the layout outcome, then the missing-outcome guard returns an empty preview state. The enclosing container does not place the onto-pane itself, so the half-pane shade disappears instead of drawing in the pane's parent.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: layout outcome required for an overlay-only preview
- confidence: sure

## A nested target that becomes eligible cannot take over a stationary hover
- where: src/react/dnd/useDropTarget.ts:78 (useDropRegistration)
- scenario: Hover over an outer drop target above a nested registered target whose DOM subtree is inert. Remove inert from the inner subtree while the pointer stays still → only the outer target is watched, and its observer does not watch descendant attributes. With no registration update or pointer motion the offer stays on the outer target even though a fresh hit-test would pick the inner target.
- evidence: read
- severity: low
- fix:
- size: function
- cause: eligibility observer watches only the current winner
- confidence: sure

## Handle-only reorder misses grips inside open shadow roots
- where: src/react/dnd/useReorderSources.ts:56 (ownHandle)
- scenario: Put an open-shadow custom element inside a reorder: 'handle' pane and mark its internal grip with data-windease-handle. The composed pointer path reaches the pane, but wrapper.contains(handle) is false; the policy binder's querySelectorAll also misses the grip. Mouse reorder never arms, and touch never receives the grip's claim or hold behavior.
- evidence: read
- severity: low
- fix:
- size: function
- cause: grip ownership and discovery use light-DOM ancestry
- confidence: sure

## Floating panes appear as selectable tabs in a wrapped stack
- where: src/react/dnd/useStack.ts:120 (useStack)
- scenario: Use floatingStrategy(stackStrategy) with two tiled tabs and one detached floating pane. A strip rendered from model.tabs offers the floating pane as a tab. Clicking it writes its ID into the inner activeId, but the wrapper excludes the pane from the inner layout, so the click cannot select its advertised tab and can send the stack back to its first tiled tab.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: returned tab list bypasses the stack membership filter
- confidence: sure

## A paged stack reports and writes different selections from the one it lays out
- where: src/react/dnd/useStack.ts:52 (useStack)
- scenario: Register pageStrategy(stackStrategy) for an assigned pager, put A on page 0 and B and C on page 1, and display page 1 with inner.activeId set to C. A toolbar outside the layout scope reads useStack.activeId as A because its fallback runs the stack over all children. Clicking B through activate writes top-level activeId through setActiveChild, while the pager reads inner.activeId, so C remains shown even if the toolbar reports B.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/store/container.ts
- size: design
- cause: read path drops the page projection and write path drops the inner option scope
- confidence: sure

## Slot reassignment can leave a hovered drop target active inside an inert subtree
- where: src/react/dnd/useDropTarget.ts:87 (useDropRegistration)
- scenario: Put a registered target in an open shadow host's live slot, with a second same-position slot underneath an inert wrapper. While hovering the target, change its slot attribute to the second slot without moving the pointer → composed eligibility changes, but neither a watched inert attribute nor a child-list removal occurs. The old offer and its preview remain until another sample.
- evidence: read
- severity: low
- fix:
- size: function
- cause: eligibility observer misses composed ancestry changes through slots
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 8 findings, files read: 5 -->
