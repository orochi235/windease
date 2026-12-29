## A frozen pane can receive the insertion seam while a pane underneath receives the split
- where: src/react/dnd/useDropIntentTarget.ts:1377 (useDropIntentTarget)
- scenario: A custom placed renderer paints a sticky header after the scrolling cards in DOM order, gives both the same z-index, and keeps the header first in store order. Scroll a card under the header and aim at the center or split band of both. `paneLayerAt` picks the visible header, but the structural branch rescans all of `mapped` and breaks the depth tie in favor of the later store sibling. The drop can stack or split the covered card.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: structural resolution discards the resolved paint order
- confidence: sure

## A stylesheet edit can leave an inline drag grip with stale touch handling
- where: src/react/dnd/useReorderSources.ts:403 (bindGripDisplay)
- scenario: Start with a block reorder grip and update an existing style element's text node in place to make the grip an ordinary inline span. The observer on the head watches its direct children and attributes, and the tree observer only watches attributes. No display refresh runs, so the grip remains unboxed and its touch-action no longer claims a swipe. A later resize can make the same grip work again.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stylesheet text mutations are outside the observed set
- confidence: sure

## A live grip keeps watching custom elements that have left its tree
- where: src/react/dnd/useReorderSources.ts:211 (watchUpgrades)
- scenario: A long-lived reorder source shows different lazy custom-element content as views switch. Each scan joins the waiting sets for the current tree, but removal never leaves the earlier sets. The still-mounted source accumulates subscriptions for obsolete tags, and defining one later reruns a full scan of a tree that no longer contains it. This concerns populated sets for an active source during replacement, independent of the empty per-name entries retained after unmount.
- evidence: read
- severity: low
- fix:
- size: function
- cause: upgrade subscriptions only reconcile on definition or disposal
- confidence: sure

## Native modal drags can land on a drop target in the inert background
- where: src/react/dnd/useDropTarget.ts:24 (eligibleElement)
- scenario: Start a drag inside a native dialog opened with `showModal()` and release over a registered pane outside the dialog. The browser makes the background inert without adding an `inert` attribute. The hook still exposes that background pane, and the engine can accept its bounds when no eligible modal target covers the pointer. A background pane should be unavailable while the modal blocks interaction with it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: eligibility checks explicit inert ancestors but misses modal-imposed inertness
- confidence: sure

## Empty space between a boxless pane's children can trigger a stack or split
- where: src/react/dnd/useDropIntentTarget.ts:495 (frontmostChild)
- scenario: In a flow zone, give a `display: contents` pane two rendered boxes separated by a wide CSS gap. With stack-on-drop enabled, aim at the center of the gap, inside the union of the two boxes but over neither box. The resolver treats the union as a pane hit and stacks onto it. The gap should offer an insertion seam.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a union rectangle stands in for structural hit coverage
- confidence: sure

## A descendant class change can leave a grip's inline box stale
- where: src/react/dnd/useReorderSources.ts:299 (watchTreeDisplay)
- scenario: Style a marked grip as block while its surrounding toolbar matches `:has(.controls .expanded)`, and inline otherwise. Toggle `.expanded` on an element already mounted inside the controls. The shared observer receives the attribute mutation but discards it because neither that element nor its immediate parent is watched. The formerly block grip stays unboxed after it becomes inline, and a touch swipe scrolls instead of dragging.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: external attribute invalidation only checks one parent
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 6 findings, files read: 5 -->
