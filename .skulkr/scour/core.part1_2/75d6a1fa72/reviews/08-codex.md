## A machine retains unsubscribed callbacks after its last transition
- where: src/fsm.ts:176 (Machine.accept)
- scenario: A component subscribes to a node's lifecycle machine, the node transitions to visible, and the component then unmounts and unsubscribes while the node stays visible. The machine's latest transition still holds the entire subscriber snapshot, retaining the component's captured data for as long as that node stays in the same state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the stale-entry guard retains transition delivery data
- confidence: sure

## Entry callbacks can recurse past the standalone machine's response limit
- where: src/fsm.ts:208 (Machine.deliver)
- scenario: A standalone machine's two entry callbacks each send the event that enters the other state. Each nested delivery runs its entry callback synchronously before draining, and no subscriber is current to increment the response count. The recursion hits the JavaScript stack limit, which the entry handler catches, instead of stopping with event-loop after the configured response limit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: entry callbacks recurse outside response accounting
- confidence: sure

## An SVG viewBox moves the reported border-box origin
- where: src/element-frame.ts:141 (elementFrame)
- scenario: Measure an SVG with a 100 by 100 CSS viewport and viewBox="50 50 100 100". The visible top-left corner maps to (50, 50) in SVG user coordinates, which is useful for toLayout. But origin is reported 50 pixels above and left of that corner, and within returns (50, 50) at the corner. Both members promise border-box-relative geometry, which callers use to align frames.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: border-box geometry uses the SVG user-space transform
- confidence: sure

## A pen chord loses the release when the caller omits the pointer ID
- where: src/gesture-dom.ts:294 (startPointerSession)
- scenario: A host starts a DragController drag with pointerType set to pen and omits the optional pointerId. With the tip dragging, the user presses the barrel button and then lifts the tip first. The tip release arrives as a pointermove with the tip button cleared, which the session ignores for lack of an ID. The subsequent barrel pointerup cancels the drag instead of dropping at the tip release.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the pressed-button check requires an ID even when the event matches
- confidence: sure

## Two feedback subscribers can exhaust memory before the machine loop guard runs
- where: src/fsm.ts:214 (Machine.drain)
- scenario: Two independent subscribers each respond to every visibility transition by toggling a standalone machine. Each delivered transition queues two more. The guard only checks the length of each response chain, so the queue reaches millions of entries long before any chain reaches 1,000. The UI can hang or run out of memory before event-loop is raised. A single subscriber issuing a finite batch, which the existing test permits, does not require this multiplying feedback to run unchecked.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: breadth-first delivery caps response depth but leaves expanding queues unbounded
- confidence: sure

## Files read
src/element-frame.ts
src/errors.ts
src/events.ts
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts

<!-- done: 5 findings, files read: 6 -->

