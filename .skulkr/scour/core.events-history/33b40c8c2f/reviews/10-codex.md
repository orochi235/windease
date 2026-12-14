## An idle subscriber can start a new gesture before the old gesture clears its arm

- where: src/gesture.ts:182 (Gesture.end)
- scenario: Subscribe to idle state to start and arm the next queued gesture. After the first armed gesture ends, the subscriber starts the second and onArm receives its target, then the first gesture calls onArm(null). The host clears the second target's indicator even though release would still commit it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: idle published before arm cleanup
- confidence: sure

## Refreshing an equivalent offer during notification can hide the first arm from onArm

- where: src/gesture.ts:117 (Gesture.offer)
- scenario: Use same to compare targets by id. A state subscriber receiving the first armed target refreshes its coordinates through offer. The nested offer treats it as the same arm and omits onArm, while the original offer sees the replacement state and also omits onArm. The gesture has an armed target without the promised arm-change notification.
- evidence: read
- severity: low
- fix:
- size: function
- cause: state identity used to detect arm changes
- confidence: sure

## A gesture canceled by a start subscriber still reports a successful begin

- where: src/gesture.ts:97 (Gesture.begin)
- scenario: A pointer adapter attaches capture and release handlers only when begin returns true. A subscriber synchronously cancels on seeing the active state because the source was removed. onEnd runs before the adapter gets control back, then begin returns true and the adapter installs handlers for an idle gesture. A subsequent release does not run onEnd to remove them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: start result ignores reentrant cancellation
- confidence: sure

## Async gesture commits report success before the target action runs

- where: src/gesture.ts:18 (GestureOptions.commit)
- scenario: Pass an async commit that waits for a confirmation before closing the armed pane. The void callback type accepts it. release returns true, clears the arm and reports commit as soon as the promise is returned. A labeled transaction closes before the pane mutation, and a rejection escapes the synchronous error handling. The callback type should enforce the synchronous contract.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts
- size: design
- cause: void callback accepts promises
- confidence: sure

## The default release watcher misses pointer events stopped by application handlers

- where: src/gesture-dom.ts:41 (watchRelease)
- scenario: Use the custom seam story's pattern where only watchRelease finishes the pointer gesture. Mount the seam inside a workspace whose bubbling pointerup handler stops propagation to isolate it from an outer workspace. Pointerup reaches that handler but never the window watcher, so the seam retains its pointer state and refuses the next press. Capture is needed by default for the documented safety net.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: release safety net listens in bubble phase
- confidence: sure

## Typechecked writes can change a published machine without a transition

- where: src/fsm.ts:27 (Machine.state)
- scenario: In a throttled store the published machine is documented as frozen. A consumer can assign getNode(id)!.lifecycle.state = 'hidden' with no cast. Layout reads the modified published object and omits the pane, while truth and subsequent Machine.can calls still see the live state. The assignment emits no state-change notification. Expose state as read-only.
- evidence: read
- severity: low
- fix:
- size: design
- cause: published machine inherits writable state
- confidence: sure

## The history snapshot safety guarantee overlooks shared container config and state

- where: src/history.ts:26 (HistoryController documentation)
- scenario: Push serialize(store) to history, then serialize again to prepare a separately redacted export. Editing a nested container config in the export also changes that earlier undo entry and the live store, since serializeNode passes the same config object through. The documentation promises serialize is safe to pair with history on the basis that it returns a fresh object.
- evidence: read
- severity: medium
- fix: src/snapshot/serialize.ts
- size: function
- cause: nested snapshot objects alias live records
- confidence: sure

## An unpinned grid pane can jump from its split preview cell on drop

- where: src/layout-node-adapter.ts:166 (runStrategyForContainer)
- scenario: In a multi-column grid place the first child explicitly at column 2 and leave it unpinned. Give the grid a second child and split a pane from another container onto the first child. The preview preserves the target cell on the stand-in group. The commit appends the group and reorders it to index 0, clearing its cell through reorderInParent, so the group flows into column 0 instead.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: split commit clears inherited grid cell
- confidence: sure

## A split preview ignores supplied layout data for an incoming item

- where: src/layout-node-adapter.ts:203 (runStrategyForContainer)
- scenario: A headless host previews a panel from another store using insertItem with a minimum width of 120px. With a 180px slot and a horizontal strip split, the incoming pane is laid out as a bare id at 90px instead of honoring its minimum. The split path looks up both children in the destination store and never reads the supplied item.
- evidence: read
- severity: low
- fix:
- size: function
- cause: split projection omits insertItem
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
src/layout-node-adapter.ts
<!-- done: 9 findings, files read: 12 -->
