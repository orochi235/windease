## Drag-aware collapse is omitted from admission layout items
- where: src/dnd/DragEngine/accept/prospective.ts:87 (prospectiveItems) and src/dnd/DragEngine/accept/prospective.ts:185 (projectedWrapItems)
- scenario: A strip contains an empty child container using the built-in collapse policy with a nonzero dragTo extent. While a compatible panel is dragged over the strip, the host lays out the child at its open extent. The strip's drop policy receives a child collapsed to its idle extent because the projection supplies no drag, so a policy checking room can admit a drop that cannot fit in the displayed strip.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: missing collapse drag context
- confidence: sure

## Tear admission supplies pre-departure neighbors to the float hook
- where: src/dnd/DragEngine/accept/check.ts:114 (checkAccept)
- scenario: Tear the last tab out of an auto-pruning stack inside a floating destination. A float strategy that chooses placement or state based on the remaining neighbors gets the soon-to-be-pruned stack from floatPlacementFor. The destination strategy and acceptPolicy then evaluate the resulting placement against a list that already excludes that stack. floatNode recomputes the float hook against the surviving neighbors after coalescing, so it can commit a placement that was never admitted.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: design
- cause: float hook and admission use different departure projections
- confidence: sure

## A split can commit a tear-enabled stack without docking the floating source
- where: src/dnd/DragEngine/commit/drop.ts:100 (commitDrop)
- scenario: Split a floating panel onto a child of a container whose drop.wrap is a stack with tearing disabled. The host's makeStackId callback enables tear on that wrap while allocating its ID. dropSplit re-reads the wrap configuration and admission sees the new tear-enabled stack, but the commit still uses the floating-source strategy computed before the callback, which was undefined. The panel is inserted as a tab without restoring its pre-float metadata or releasing the old float state through the dock path.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts
- size: function
- cause: docking source captured before a wrapper ID callback that can change the wrap
- confidence: sure

## A cancelled drag's wrapper ID reservation can carry into the next drag
- where: src/dnd/DragEngine/engine.ts:92 (DragEngine constructor, readWrapperId)
- scenario: A host supplying source-specific stack IDs cancels the current drag and starts another during the ID callback. clear empties the reservation map, then the first callback returns and writes its old ID into that map. The new drag's first stack offer reuses the old drag's ID without consulting the host for its own.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts
- size: line
- cause: wrapper reservation written after a re-entrant callback without checking the drag
- confidence: sure

## Disposed shadow targets leave scroll listeners attached during the drag
- where: src/dnd/DragController.ts:665 (bindWindowScroll) and src/dnd/DragController.ts:513 (registerDropTarget)
- scenario: While a drag remains active, a host disposes a drop registration inside a shadow root and leaves the shadow host mounted. The drag continues to hold the root and react to scrolls in it. Repeating this with short-lived registrations in mounted shadow roots grows the set of listeners until the drag ends. Detached roots also remain retained until a previously unseen root is watched or the drag ends.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts
- size: design
- cause: shadow scroll listeners tracked by drag lifetime only
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/prospective.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 5 findings, files read: 8 -->
