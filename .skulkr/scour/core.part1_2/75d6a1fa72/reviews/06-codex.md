## Element geometry adapters read the DOM from a core module
- where: src/element-frame.ts:111 (elementFrame)
- scenario: The drop preview and affordance hosts measure a browser element via elementFrame, which directly calls getBoundingClientRect and reads scroll offsets in a module outside the allowed adapter boundary. A headless core path cannot perform that measurement. Keep those reads in a DOM adapter.
- evidence: read
- severity: medium
- fix: src/view-dom.ts, src/index.ts, src/clip-box.ts, src/container-host/dom.ts, src/dnd/DragController.ts, src/react/AffordanceHandle.tsx, src/react/RevealHandle.tsx, src/react/container/flow.tsx, src/react/dnd/overlayMount.ts, src/react/dnd/useDropIntentTarget.ts, src/react/dnd/useDropPreview.ts, src/react/focus/placement-scroll.ts, src/react/focus/useFlowGeometry.ts, src/react/focus/usePublishGeometry.ts, src/react/workspace-measure.ts, src/react/element-frame.test.ts, src/react/view-dom.test.ts, src/react/stories/ExoticBoard.stories.tsx, src/react/stories/Grid.stories.tsx, src/react/stories/map-insets.tsx
- size: design
- cause: DOM measurement lives outside the adapter boundary
- confidence: sure

## A standalone machine can recurse through entry hooks until the stack overflows
- where: src/fsm.ts:202 (Machine.deliver)
- scenario: Give a standalone machine an entry hook that automatically advances to the next state, as in the nested entry-hook test, and give two states hooks that advance back to each other. Each hook immediately nests another delivery before drain runs. The stack overflow is caught as an entry-hook failure and the original send can return true instead of stopping the response chain with event-loop.
- evidence: read
- severity: medium
- fix: src/fsm.ts
- size: design
- cause: entry hooks run recursively outside the response limit
- confidence: sure

## A machine retains unsubscribed listeners after its last transition
- where: src/fsm.ts:173 (Machine.accept)
- scenario: A component subscribes to a long-lived node's lifecycle machine, the node transitions to visible, and the component unsubscribes on unmount. If the node remains visible, latest still holds the transition's snapshot of subscriber closures indefinitely, keeping their captured component data reachable.
- evidence: read
- severity: medium
- fix: src/fsm.ts
- size: function
- cause: the stale-hook marker retains the full delivery snapshot
- confidence: sure

## A failed gesture or history restore can be mistaken for a committed store write
- where: src/errors.ts:88 (changeStands)
- scenario: A public Gesture commit or a HistoryController undo restore first sends an event to a standalone Machine, then intends to write to the store. If that machine's subscribers loop, send throws event-loop before the store write. changeStands accepts the standalone machine's error as proof of a committed store write, so the gesture reports commit or history advances its cursor despite the write never running.
- evidence: read
- severity: medium
- fix: src/store/transaction.ts
- size: design
- cause: event-loop code substitutes for proof of store commit
- confidence: sure

## SVG viewBox alignment shifts the reported border-box origin
- where: src/element-frame.ts:125 (elementFrame.within)
- scenario: A 200×100 SVG with viewBox="0 0 100 100" centers its drawing with 50px of space on either side. At the physical left border, within returns x = -50 and origin points 50px into the SVG. Callers such as nearOwnEdge use within to find the outer band of the actual box, so that band shifts to the right. The viewBox transform belongs in the content conversion, while within and origin describe the border.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: the SVG content transform is reused for the border box
- confidence: sure

## An ID-only drag session can miss the mouse button release in a chord
- where: src/gesture-dom.ts:341 (startPointerSession)
- scenario: Start a custom drag with DragController.tryBegin(sourceId, { pointerId: e.pointerId }), as the controller's comment recommends. While holding the primary button, press the secondary button and release primary without moving. On the mouseup-only chord path covered by the session tests, no handler sees that release because the press omitted pointerType. Releasing the secondary button later cancels the drag instead of dropping on primary release.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: mouseup fallback requires optional pointer type metadata
- confidence: sure

## Reparenting a captured element can hide genuine pointer capture loss
- where: src/gesture-dom.ts:308 (startPointerSession.onLostCapture)
- scenario: Capture to a grip and move it to another parent with appendChild during the drag. If the browser reports the removed grip's capture loss on the document after the grip is connected again, hasPointerCapture is false but the target check rejects the document because the grip is connected. The session continues under the default cancel-on-loss option.
- evidence: read
- severity: low
- fix: src/gesture-dom.ts
- size: line
- cause: current connectivity is used to infer the previous capture target
- confidence: likely

## Files read

src/element-frame.ts
src/errors.ts
src/events.ts
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts

<!-- done: 7 findings, files read: 6 -->
