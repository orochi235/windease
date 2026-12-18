## Ending a pointer session without a callback leaves an existing late-release callback armed
- where: src/gesture-dom.ts:322 (startPointerSession)
- scenario: A host interrupts a drag and calls end(onRelease) to consume its pending click. The host tears down before the release and calls end() to stop following the pointer. Since active is already false, end() leaves the timeout and window listeners armed, and the eventual release still calls into the torn-down host.
- evidence: read
- severity: medium
- size: function
- cause: teardown checks active instead of pending release ownership
- confidence: sure

## A final secondary-button release is passed off as a late primary release
- where: src/gesture-dom.ts:273 (startPointerSession)
- scenario: Hold both mouse buttons, then end a drag with end(afterRelease). If the window misses the primary mouseup and sees the secondary button's final pointerup, the ended session calls afterRelease with button 2. The same pointerup cancels an active session because it proves the primary release already went unseen.
- evidence: read
- severity: low
- size: line
- cause: primary-button validation applies only while active
- confidence: sure

## A nested strip's unplaced pane can disable resizing the whole strip
- where: src/layout-node-adapter.ts:258 (hasLockedStripDescendant)
- scenario: Set an inner strip's maxItems to 1 and show two unpinned children, with lock.resize on the second. Place the inner strip beside a sibling in an outer strip. The inner strip reports its second child unplaced, but the ancestor's scan counts both arrangement members as drawn, so the outer seam refuses to resize the inner strip.
- evidence: read
- severity: medium
- size: function
- cause: arrangement membership is treated as actual placement
- confidence: sure

## Preparing drop admission scans descendants beyond the items being admitted
- where: src/layout-node-adapter.ts:216 (itemIn)
- scenario: Hover a dragged pane over a strip with two direct children, one of which contains a large tree of unlocked nested strips. DragEngine's admission path builds its prospective items through layoutRow for each pointer move. Before canAccept can check the small proposed row, itemIn walks the entire nested strip tree to infer seam resize locks, so the admission cost grows with the descendants even when the number of items is fixed.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: design
- cause: admission shares the recursive resize-lock projection used for rendering
- confidence: sure

## Registering two nodes with one lifecycle machine ties their lifetimes together
- where: src/fsm.ts:213 (Machine owner assertion)
- scenario: Create a root with createNode and register it, then register a second root by spreading the first node with a new ID. Both records typecheck as Node. The same-store owner check accepts their shared lifecycle. Calling showNode on the first root also shows the second, and unregistering the first can leave the second registered with a destroyed lifecycle. Registration should refuse the second live binding.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: design
- cause: machine ownership identifies the store but has no node identity
- confidence: sure

## Gesture commit accepts an async handler that can still make the change after cancellation
- where: src/gesture.ts:21 (GestureOptions)
- scenario: Adapt the documented custom seam to await a host confirmation before calling commitBury. TypeScript accepts the async commit due to its unknown return type. release throws and ends the gesture as canceled when the handler returns its promise, but the continuation can still destroy the pane once confirmation resolves. The synchronous-only commit contract should reject that handler at compile time.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts
- size: design
- cause: unknown callback return type admits promises
- confidence: sure

## Canceling a pointer session can arm a late-release callback for a press that is already over
- where: src/gesture-dom.ts:248 (startPointerSession)
- scenario: A custom seam calls session.end(afterRelease) from cancel to suppress any release click, as the API allows. If the browser canceled the pointer to take over a touch scroll, pointercancel has already ended that pointer. The session still retains the callback, its window listeners, and a 30-second timer because released is only set by the release path.
- evidence: read
- severity: low
- size: function
- cause: cancellation does not distinguish terminal pointer events from interruptions with the pointer still down
- confidence: sure

## Files read

src/errors.ts
src/events.ts
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts
src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css
src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 7 findings, files read: 13 -->
