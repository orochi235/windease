## A grid cell drop cannot leave a controlled source
- where: src/dnd/DragEngine/accept/check.ts:48 (checkAccept)
- scenario: Drag a pane from a controlled list to another grid and aim at a cell. An insertion seam can notify the source order owner, and the cell drop can notify a destination order owner, but the cell drop is refused when the source owns its order. The existing order callback can carry both the destination order and the cell, so the source owner should receive the same proposal.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: cell drops are grouped with wrapper creation and only check destination control at commit
- confidence: sure

## Admission projects collapsed children without the active drag
- where: src/dnd/DragEngine/accept/prospective.ts:87 (prospectiveItems)
- scenario: An empty destination child has a collapse policy that reserves 150px during a drag and 20px at rest, as in the drag-sensitive policy in DragEngine.tear.test.ts. An accept policy or strategy that uses that child's extent sees 20px, while the live layout and tear placement see 150px, so a condition such as refusing when less than 100px remains can admit a drop that exceeds the available space. The wrapper path also leaves the drag out at line 185.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: prospective collapse queries omit the drag context
- confidence: sure

## Tear sizing lays out the source stack as though no drag were active
- where: src/dnd/DragEngine/commit/tear.ts:131 (tearSizeReader)
- scenario: A registered stack strategy sizes the body of a tab that is an empty container using its collapse extent, as exercised by DragEngine.tear.test.ts. If that extent changes from 42px to 68px whenever the tab is dragged, the displayed body uses 68px but the floating pane records the 42px resting size.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the source layout omits the active collapse drag
- confidence: sure

## An absent target can still receive a controlled insert or a same-parent cell drop
- where: src/dnd/DragEngine/commit/drop.ts:111 (commitDrop)
- scenario: A headless target reports its mount through present(), and its admission callback synchronously closes the target UI during the last release check while the registration remains installed. Gesture permission checks registration identity only. The two commit branches at lines 111 and 133 skip the live check, so they patch a cell or call the order owner even though the same target now reports present() as false. An ordinary cross-parent insert refuses in this situation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: two commit branches bypass final liveness validation
- confidence: sure

## Keyboard and pointer reorders apply different strategy admission rules
- where: src/dnd/DragEngine/accept/check.ts:260 (checkTargetPolicy)
- scenario: A grid's custom strategy permits a pane in a fixed cell but refuses a resulting list where that pane has entered automatic flow. A pointer insert within that grid projects the cleared cell and asks the strategy. A keyboard reorder projects the same cleared cell but skips the strategy and commits it through applyMove. Both paths should ask about the same resulting placement.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the same-parent strategy guard distinguishes pointer candidates from keyboard candidates
- confidence: sure

## An earlier removal event can cancel a drag of the replacement node
- where: src/dnd/DragEngine/engine.ts:277 (tryBegin)
- scenario: In one store transaction, unregister a pane and register and show its replacement under the same ID. A transaction.begin listener starts a drag on the now-live replacement. Delivery of the old pane's queued node.unregistered event then cancels the replacement's drag. The commit path already recognizes node identity by lifecycle, and the removal listener needs that distinction too.
- evidence: read
- severity: low
- fix:
- size: line
- cause: historical removal is matched by ID alone
- confidence: sure

## Page-edge scrolling uses a viewport that moves with the document
- where: src/dnd/DragController.ts:77 (clientViewport)
- scenario: A DOM host uses document.documentElement as its scrollEl in a standards-mode page. As the document scrolls down, the root's bounding rect moves upward while its clientHeight remains the viewport height. A zone in the lower part of the visible browser viewport can be clipped out of the hit test, and the edge-scroll ramp starts above the browser's actual bottom edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the page scroller's client viewport is anchored to its scrolled element rect
- confidence: sure

## Detached shadow roots retain drag scroll listeners until the gesture ends
- where: src/dnd/DragController.ts:665 (bindWindowScroll)
- scenario: During a drag in a scrolling view that mounts targets inside per-item shadow roots, removing a target and detaching its host leaves the root in the controller's set. A pass over already-known roots does not prune it, and removing the registration leaves its listener attached. Detached roots and their subtrees accumulate until a new root is discovered or the drag ends.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shadow listener cleanup is tied to discovery or whole-gesture teardown
- confidence: sure

## The drag controller's DOM code sits outside the audit's adapter boundary
- where: src/dnd/DragController.ts:72 (rectOf)
- scenario: The review boundary allows DOM access in src/react and *-dom.ts adapters. This controller measures elements directly and also writes attributes, scroll offsets and window listeners in the same non-adapter-named module. CLAUDE.md identifies the controller as the DOM host, so the implementation needs to meet the file boundary while preserving that role and its public entry point.
- evidence: read
- severity: low
- fix: src/dnd/DragController-dom.ts
- size: design
- cause: DOM host implementation lives in a module outside the specified adapter paths
- confidence: sure

## A drop policy can mutate live configuration without a store write
- where: src/dnd/DragEngine/accept/check.ts:247 (checkTargetPolicy)
- scenario: A destination config holds a nested array such as accepts.kinds. A policy uses an ordinary object guard and Array.isArray to narrow the values and sorts the array in place for comparison. The array belongs to the live store even though the policy's options argument is typed readonly at the top level. The sort bypasses the policy mutation guard, store notifications and rollback. Redirected policies receive the live config too.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: policy arguments expose live nested objects through shallow readonly types
- confidence: sure

## Tear admission runs the source strategy's full layout on a hover cache miss
- where: src/dnd/DragEngine/commit/tear.ts:154 (tearSizeReader)
- scenario: Hover a tab from a stack with no fixed tearSize over a floating ancestor. Even when the ancestor has one child and no accept policy, the hover runs the source stack's full layout over all its tabs on first entry and whenever a tab record or the measured viewport changes. Metadata-only updates such as live tab titles invalidate that cache too. The admission step therefore has no linear bound in the number of destination items and can repeatedly invoke an arbitrarily expensive registered layout during pointer movement.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/DragEngine/engine.ts
- size: design
- cause: hover admission computes full source geometry instead of reading a reusable layout result
- confidence: sure

## Subpixel scroll carries over after the cursor leaves the edge
- where: src/dnd/DragController.ts:498 (registerDropTarget)
- scenario: On a scroller with integer scroll offsets, one sample just inside the edge adds 0.3px and retains it because the offset rounds down. Move the cursor to the middle, then briefly return to the same edge. The clear sample never calls scroll.by, so the second 0.3px sample uses the old remainder and moves the viewport by one pixel. Each separate visit should begin with a fresh accumulator.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts, src/dnd/DragEngine/types.ts
- size: function
- cause: scroll remainder is cleared on zero deltas only when the scroll callback runs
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

<!-- done: 12 findings, files read: 8 -->
