## A capacity-withheld nested pane can disable an outer strip's resize handles
- where: src/layout-node-adapter.ts:252 (hasLockedStripDescendant)
- scenario: Mount a strip with maxItems: 1 inside another strip. Give the inner strip two visible, unpinned children, with lock.resize on the second. The inner strip places only its first child. The outer strip's lock projection still marks the entire inner strip resize-locked, disabling the outer seam even though the locked child has no drawn box to resize.
- evidence: read
- severity: medium
- size: design
- cause: Descendant lock projection stops at arrangement membership and omits strip capacity admission.
- confidence: sure

## A secondary-button release can satisfy a canceled gesture's primary-release callback
- where: src/gesture-dom.ts:273 (startPointerSession.onUp)
- scenario: Start a mouse drag, hold the secondary button as well, then press Escape. The drag's cancel handler can use end(afterRelease) to suppress the click from the old primary press. Releasing the primary button ends its mouse chord, but if that mouseup was missed outside the window, a later secondary pointerup inside the window calls afterRelease with the secondary event. The active path recognizes that event as evidence of a missed primary release. The late path should likewise discard it.
- evidence: read
- severity: low
- size: line
- cause: Primary-button validation is limited to active sessions.
- confidence: sure

## Two nodes can share a focus machine and both become focused
- where: src/fsm.ts:213 (Machine assertion of ownership)
- scenario: Create two visible focus-capable panels, reuse the first panel's focus machine on the second through a node record spread, and register both with one store. This typechecks. Ownership rejects reuse across stores but accepts both bindings here. Calling focusNode on either panel transitions the one shared machine, so both records read focused and both observers run. The store retains only one focusedId, which can identify the other panel. Registration should refuse a machine already bound to a different node.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts, src/store/write.ts
- size: design
- cause: Machine ownership tracks stores without distinguishing node bindings.
- confidence: sure

## The gesture commit type accepts an action that executes after cancellation
- where: src/gesture.ts:21 (GestureOptions.commit)
- scenario: A host supplies an async commit that awaits a confirmation dialog and then moves the pane. The callback type accepts it. release invokes it, detects its promise, throws, and reports cancellation. When the dialog resolves, the callback still moves the pane after the gesture and its undo scope have ended. The synchronous commit contract should reject the callback at type-check time.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts
- size: design
- cause: An unknown return type accepts promises for a synchronous action.
- confidence: sure

## A replaced pointer press can receive the next press's release
- where: src/gesture-dom.ts:322 (startPointerSession.end)
- scenario: A host uses end(afterRelease) inside cancel to consume the old press's click, as the session API allows. The session missed a mouse release and cancels on the next pointerdown from that mouse. The cancel handler arms afterRelease because released is still false. That new press's pointerup then runs the old press's callback, which can suppress the user's next click. The new pointerdown already established that the old release cannot arrive.
- evidence: read
- severity: low
- size: function
- cause: Late-release eligibility ignores the cancellation reason.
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
<!-- done: 5 findings, files read: 13 -->
