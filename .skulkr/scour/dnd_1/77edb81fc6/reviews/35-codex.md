## An older order control does not resume when its replacement unmounts
- where: src/dnd/DragEngine/engine.ts:169 (registerOrderControl)
- scenario: Two mounted hosts register order controls for the same parent, then the newer host unmounts while the first stays mounted. The disposer deletes the map entry, so the next drag mutates the store without calling the remaining host's control.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: overwriting a live registration loses its lifetime
- confidence: sure

## Tear sizing can use the geometry of a different tab
- where: src/dnd/DragEngine/commit/tear.ts:156 (tearSizeReader)
- scenario: A stack's registered layout withholds the dragged tab and returns geometry only for the selected tab. A host can begin a drag from the withheld tab's header. Its tear uses the first returned rectangle even when that rectangle belongs to another tab and the dragged tab has its own measured size.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/tear.ts
- size: function
- cause: unrelated placement wins before the source-specific measurement fallback
- confidence: sure

## Overflow clip margins are excluded from drop hit testing
- where: src/dnd/DragController.ts:153 (targetBounds)
- scenario: A target extends 8px outside a wrapper with overflow: clip and overflow-clip-margin: 12px. The extension is visibly painted and can be pointed at, but the engine clips its hit bounds at the wrapper's client edge and rejects that part of the target.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts
- size: function
- cause: every overflow clip is treated as a client-box clip
- confidence: sure

## A saved collapse callback can answer for the next drag's source
- where: src/dnd/DragEngine/engine.ts:266 (tryBegin)
- scenario: Save the collapse object while dragging a panel, then end that drag and drag a tool over a target accepting only panels. The saved object's ids still name the panel, but its accepts call for the hovered target enters checkAccept through the active tool and returns false. The saved callback contract in DragEngine.collapse.test.ts expects the panel's answer.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: a previous drag's callback reads the current drag's candidate and source
- confidence: sure

## A drop can commit a stale intent after its target layer loses its element
- where: src/dnd/DragEngine/engine.ts:222 (tryBegin)
- scenario: A drop target with a live element getter overlays a base registration for the same ID and offers a cell intent. A subscriber to the release sample switches the overlay's getter to null while the registration remains installed, and the base would offer a plain insert. The merged target object retains its identity when present changes, so release checks accept the old intent and commit its cell against the remaining base.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts, src/dnd/DragEngine/targets.ts
- size: design
- cause: merged registration identity does not identify the layer that supplied the resolved offer
- confidence: sure

## An invisible DOM target can intercept a visible target's drop
- where: src/dnd/DragController.ts:361 (registerDropTarget)
- scenario: A host keeps a nested target mounted and uses visibility: hidden while it is temporarily unavailable. The connected element still returns a nonempty rectangle, so it wins on depth and intercepts the visible parent's drop. A target hidden through inherited visibility has the same result.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: element availability checks attachment and document only
- confidence: sure

## A drag canceled by its initial subscriber still reports a successful start
- where: src/dnd/DragEngine/engine.ts:281 (tryBegin)
- scenario: A subscriber cancels synchronously on the initial non-null state, for example when a host revokes its drag mode during startup. A headless host that uses the boolean to claim the gesture receives true after the drag has already ended and the engine state is null.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts
- size: line
- cause: start returns a constant after a reentrant notification
- confidence: sure

## Cross-parent admission exposes the pre-drop parent to collapse policies
- where: src/dnd/DragEngine/accept/prospective.ts:68 (prospectiveItems)
- scenario: A strip uses a collapse policy that takes its empty drawer to zero only while the drawer is the strip's sole child, using the documented getNode(parentId) lookup. When another pane is dragged into that strip, the projected acceptance list contains both items, but the collapse policy still sees only the drawer in the target's childOrder. A size-based canAccept can approve an insertion that does not fit once the drawer expands.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts, src/collapse.ts
- size: function
- cause: the projected destination record is supplied only for same-parent moves
- confidence: sure

## Detached shadow roots keep their scroll listeners until the drag ends
- where: src/dnd/DragController.ts:605 (bindWindowScroll)
- scenario: A virtualized board replaces shadow-hosted drop targets while the pointer stays down during edge scrolling. Each visited shadow root is added to roots and receives a listener, but unregistering a target never removes its root from the set. The controller retains detached shadow trees and listeners as the user scrolls through more rows.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts
- size: design
- cause: shadow listeners are owned by the whole drag instead of live registrations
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

<!-- done: 9 findings, files read: 8 -->
