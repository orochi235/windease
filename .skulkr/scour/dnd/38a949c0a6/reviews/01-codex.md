## Child rectangle measurement runs from a core module
- where: src/dnd/insertionIndex.ts:38 (childRectsForContainer)
- scenario: React's default drop target calls the rectangle collector, which queries and measures DOM elements from a non-adapter module. Move the collector to a DOM adapter so the core module only consumes measured rectangles.
- evidence: read
- severity: low
- fix: src/index.ts, src/react/index.ts, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts, src/react/presets.dropIntent.test.tsx
- size: function
- cause: measurement mixed with insertion arithmetic
- confidence: sure

## Removing layered drop targets out of order restores an unregistered element
- where: src/dnd/DragController.ts:158 (registerDropTarget)
- scenario: Register elements A and B for the same container, then remove A before B. Removing B restores A from its closed-over predecessor even though the engine has removed both. A stays referenced by the controller after teardown. If an earlier registration still survives beneath A, the engine hit-tests that registration while the controller paints A.
- evidence: read
- severity: medium
- size: function
- cause: captured predecessor instead of live registration stack
- confidence: sure

## Replacing a hovered registration leaves the old element painted
- where: src/dnd/DragController.ts:235 (reflectHover)
- scenario: Hover element A, then register element B for the same node ID while A stays mounted. Subsequent samples can stamp B, but clearing the hover looks up the ID and clears only B. A stays marked until its registration is removed.
- evidence: read
- severity: low
- size: function
- cause: hover stamp tracks a node ID instead of its element
- confidence: sure

## A missing or cyclic destination can be reported as accepted
- where: src/dnd/DragEngine.ts:515 (checkAccept)
- scenario: Drag a group over a registered container inside that group, with no structural intent. The check only compares the target ID with the source ID, so the target paints as accepted. The store then refuses the move with a cycle error. A controlled source can even receive a commit callback for the impossible move. A registered target whose node has been removed similarly passes without a container capability.
- evidence: read
- severity: medium
- size: function
- cause: missing source and destination validation before acceptance
- confidence: sure

## Drop revalidation omits locks acquired by the source during a drag
- where: src/dnd/DragEngine.ts:515 (checkAccept)
- scenario: Begin dragging a panel, then set its move lock or its current parent's dragOut lock before releasing. The hover and release still pass acceptance. An uncontrolled insert is refused late by moveNode, a controlled insert calls the host anyway, and a same-parent cell drop directly patches the placement and moves the locked panel.
- evidence: read
- severity: medium
- size: function
- cause: source locks checked only when the gesture begins
- confidence: sure

## Structural hover accepts drops that require moving a pane out of a protected parent
- where: src/dnd/DragEngine.ts:708 (checkIntent)
- scenario: Drag from an unlocked source container onto a child of another container with lock.dragOut and split enabled. The split paints as accepted, but splitInto refuses to remove the onto-child. A stack that creates a group has the same problem. A split onto a resize-locked pane with placement.size or placement.share also paints as accepted before splitInto refuses to clear its sizing.
- evidence: read
- severity: medium
- size: function
- cause: hover preflight omits structural operation guards
- confidence: sure

## An existing stack refuses drops onto a move-locked tab even though the tab stays put
- where: src/dnd/DragEngine.ts:721 (checkIntent)
- scenario: Drop a panel over the center of an existing stack's active tab with lock.move set on that tab and stacking enabled. The engine refuses, although the existing-stack branch of stackNodes only moves the incoming panel and changes the active tab.
- evidence: read
- severity: low
- size: function
- cause: wrap lock applied to an existing-stack insertion
- confidence: sure

## Specialized drops bypass the source parent's order control
- where: src/dnd/DragEngine.ts:840 (commitDrop)
- scenario: Drag out of a container with onChildOrderChange into an uncontrolled grid's free cell, onto another container's split or stack band, or from a controlled stack onto its floating ancestor. These branches mutate the store before reaching commitControlled, silently removing the child from the source the host owns. The analogous structural, tear, and cell drops already refuse a controlled destination.
- evidence: read
- severity: medium
- size: function
- cause: specialized branches only guard destination control
- confidence: sure

## Release can commit a stale intent after the target changes
- where: src/dnd/DragEngine.ts:812 (drop)
- scenario: Hover a free grid cell, then let another child claim it before releasing without moving the pointer. With no queued sample, drop re-offers the stored cell and patches it onto the dragged child without resolving the point again. The grid now has two children claiming the same cell. Likewise, a custom registration removed while its base registration survives leaves its old intent armed at release.
- evidence: read
- severity: medium
- size: function
- cause: release rechecks a cached candidate rather than resolving current geometry
- confidence: sure

## Canceling from the final hover notification makes drop throw
- where: src/dnd/DragEngine.ts:819 (drop)
- scenario: With a deferred frame scheduler, queue a pointer sample and release before the frame runs. A state subscriber cancels when notified of that final hover, for example because its host modal closed. flushPending runs the subscriber synchronously, cancel clears active, and drop then destructures null.
- evidence: read
- severity: medium
- size: line
- cause: active state assumed to survive synchronous notification
- confidence: sure

## Mounted children consume visible drop capacity
- where: src/dnd/DragEngine.ts:627 (prospectiveItems)
- scenario: Register a child without showing it in a container with accepts.max set to 1. Drag a visible panel into that otherwise empty container. The prospective count is two because the mounted child passes the filter. The documented limit counts visible children after the drop, which would be one.
- evidence: read
- severity: medium
- size: line
- cause: exclusion filter admits mounted children
- confidence: sure

## Collapse policies and hover disagree on tear-only acceptance
- where: src/dnd/DragEngine.ts:373 (tryBegin)
- scenario: Configure a floating ancestor with accepts set to 'tear' and a collapse policy using drag.accepts. While a tab from a tear-enabled stack is dragged, the collapse policy gets false because its query omits the tear flag. The hover path sets that flag and accepts the same drop. If the policy opens the target only for an accepted drag, the target can stay shut and be skipped by hit-testing.
- evidence: read
- severity: medium
- size: function
- cause: collapse acceptance omits the tear candidate
- confidence: sure

## Tearing a tab into a scaled view uses screen pixels as layout pixels
- where: src/dnd/DragEngine.ts:914 (dropTear)
- scenario: Drop a tab 100 screen pixels from the left edge of its floating ancestor at scale 2. The engine writes x=100 in layout units, drawing the corner 200 screen pixels from the edge. Without tearSize, tornSize also feeds the scaled screen bounds into the stack strategy as layout dimensions, producing the wrong body size.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: design
- cause: target geometry lacks a screen-to-layout conversion
- confidence: sure

## Edge scrolling keeps scheduling frames after a scroller stops moving
- where: src/dnd/DragEngine.ts:482 (autoScroll)
- scenario: Keep the pointer at the bottom of a scroller after reaching its last row. The requested delta stays positive, and the browser clamps scrollTop each time. The engine still measures, hit-tests and requeues every frame until the pointer leaves or the drag ends.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts
- size: design
- cause: rescheduling depends on requested delta instead of actual movement
- confidence: sure

## Inline scheduling scrolls twice per pointer sample
- where: src/dnd/DragEngine.ts:489 (autoScroll)
- scenario: Use the default headless scheduler and move once to the edge of a target with a scroll callback. The first sample schedules another sample inline. The nested sample calls scroll.by again before testing autoScrolling, so a requested 16-pixel step produces 32 pixels.
- evidence: read
- severity: low
- size: line
- cause: reentrancy guard runs after the scroll side effect
- confidence: sure

## A wrapping split can fail after the split has already committed
- where: src/dnd/structuralDrop.ts:65 (dropSplit)
- scenario: Supply a makeStackId callback returning a wrapper ID the store already holds, and make a split with drop.wrap enabled. splitInto moves both panes and creates the strip before wrapInPlace tries to register that ID and throws. The transaction keeps the split and the dragged pane lands bare. Validate the wrapper ID before mutating.
- evidence: read
- severity: medium
- size: function
- cause: wrapper identity validated after the first mutation
- confidence: sure

## An armed touch hold blocks independent touches from scrolling
- where: src/dnd/touchHold-dom.ts:4 (onTouchMove)
- scenario: Hold a drag handle with one finger, then try to scroll a separate region with a second finger. The window guard prevents the second finger's cancelable touchmove even though the drag tracker accepts only the initiating pointer.
- evidence: read
- severity: low
- fix: src/react/dnd/pointerDrag.ts
- size: design
- cause: global claim has no touch identity
- confidence: sure

## Mutating a zero edge-scroll result changes future calls
- where: src/dnd/edgeScroll.ts:20 (ZERO)
- scenario: A custom host uses the public edgeScrollDelta helper and accumulates a second scroll contribution into the returned mutable Point. When the pointer is in the middle, the host writes into the shared zero object. Later calls at the center or with scrolling disabled return the modified delta.
- evidence: read
- severity: low
- size: line
- cause: shared mutable return value
- confidence: sure

## Pin-adjusted hover seams lose the requested slot around hidden siblings
- where: src/dnd/DragEngine.ts:662 (landingIndex)
- scenario: A target has order [A, P, H, B], with P pinned at index 1 and H hidden. Insert an external child at the visible seam before P. Pin resolution moves the requested order index from 1 to 2, immediately before H, and hover reports the visible seam before B. The release translates that adjusted seam to index 3 and inserts after H. Showing H later exposes the difference. Keep the original commit index alongside the visible preview seam.
- evidence: read
- severity: low
- size: function
- cause: lossy conversion from resolved order index to visible seam and back
- confidence: sure

## Structural drops can bypass the actual destination's acceptance rules
- where: src/dnd/DragEngine.ts:729 (checkIntent)
- scenario: A documented custom getDropIntent on an outer target returns a stack intent onto a tab inside another container. The inner stack has accepts: false or a controlled child order. The engine checks those rules on the outer target ID, but stackNodes inserts the panel into the inner stack, bypassing the refusal or order callback.
- evidence: read
- severity: medium
- size: function
- cause: hover registration ID used in place of structural destination ID
- confidence: sure

## Stacking a floating pane into an existing tear-enabled stack skips docking
- where: src/dnd/DragEngine.ts:846 (commitDrop)
- scenario: Drop a previously torn-out pane back into the stack's tab band and the insert path calls dockNode. Drop it on the shown pane's center with stacking enabled and the stack path moves it into the same stack through stackNodes. The second path leaves its floating placement keys and sizeRecord intact, retains the floating parent's position entry, and keeps the temporary preferred size.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts
- size: function
- cause: docking cleanup exists only on the insert path
- confidence: sure

## Fresh cell intents keep notifying subscribers at the same point
- where: src/dnd/DragEngine.ts:170 (sameIntent)
- scenario: Sample the same grid cell and pointer coordinates twice. The standard resolver allocates a fresh cell intent each time. Unlike insert, stack and split, cell falls through to false even if its coordinates match, so the engine republishes identical state and the React preview updates again.
- evidence: read
- severity: low
- size: line
- cause: missing cell equality branch
- confidence: sure

## A public child rectangle helper returns grandchildren for ordinary markup
- where: src/dnd/insertionIndex.ts:42 (childRectsForContainer)
- scenario: Pass a plain container with a direct data-node child containing another data-node element. Neither parent has a data-node-container attribute, so the attribute comparison treats both as direct children. The exported helper's direct-child contract is broken and nested panes can become extra drop seams.
- evidence: read
- severity: low
- size: function
- cause: missing container markers compare equal
- confidence: sure

## Controlled cross-parent proposals depend on the first host callback's mutations
- where: src/dnd/controlledOrder.ts:58 (commitControlled)
- scenario: Both zones are controlled. The destination callback synchronously updates the host store, whose reconciliation removes an empty group or changes the source zone's order. The source callback then gets a list computed from that updated state rather than the source order the gesture would have produced at release. Capture both lists before invoking either callback.
- evidence: read
- severity: low
- size: function
- cause: second proposal reads the store after external code has run
- confidence: likely

## A stack can cede a split drop to an unrelated overlapping container
- where: src/dnd/DragEngine.ts:431 (sample)
- scenario: An app renders a stack in a deep overlay above a different split-enabled container. A pointer over the stack body is also within the background container's bounds. When the stack cedes, the engine considers any shallower hit a candidate and applies the background split. The ceded drop should go only to an enclosing split target.
- evidence: read
- severity: medium
- size: function
- cause: depth comparison substitutes for an enclosure check
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine.ts
src/dnd/acceptsConfig.ts
src/dnd/controlledOrder.ts
src/dnd/dropIntent.ts
src/dnd/edgeScroll.ts
src/dnd/insertionIndex.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts

<!-- done: 25 findings, files read: 11 -->
