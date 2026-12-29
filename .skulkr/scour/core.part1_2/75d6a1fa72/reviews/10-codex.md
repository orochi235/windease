## A top-layer dialog can be clipped by an ancestor it visually escapes
- where: src/element-frame.ts:246 (holdingAncestors)
- scenario: Open a modal dialog containing a drop zone from inside a small overflow-hidden wrapper with a transform. The dialog renders in the browser's top layer, but the walk still treats the transformed wrapper as a containing block. pointInVisibleBox then rejects drops on the visible part of the zone outside that wrapper.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: DOM ancestry is used across a top-layer boundary
- confidence: sure

## A standalone machine loop is mistaken for a committed gesture
- where: src/errors.ts:88 (changeStands)
- scenario: A host's Gesture commit updates a standalone Machine before writing the selected value. Two machine subscribers keep toggling the machine, so send throws its own event-loop error before the selected value is written. Gesture.release reports onEnd('commit') even though the requested action failed. The error code alone cannot tell whether the action's store wrote anything.
- evidence: read
- severity: low
- fix: src/store/transaction.ts
- size: function
- cause: error code substitutes for evidence of a committed store operation
- confidence: sure

## A machine keeps unsubscribed listeners alive through its last transition
- where: src/fsm.ts:176 (Machine.accept)
- scenario: A component subscribes to a long-lived node's lifecycle, receives a transition and unsubscribes when it unmounts. The machine retains the transition's subscriber snapshot through latest, keeping the callback and anything it closes over reachable until another transition. A pane that stays visible may never transition again.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transition identity retains delivery payload
- confidence: sure

## Standalone entry callbacks can recurse past the machine's response limit
- where: src/fsm.ts:202 (Machine.deliver)
- scenario: On a standalone machine, an entry callback sends a compensating transition and the other state's entry callback sends one back. Both are valid synchronous callbacks. Each entry runs immediately, before drain establishes current or checks the response count. Calls recurse to stack exhaustion, which enter catches as an ordinary callback failure, instead of stopping through the event-loop path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: entry callback runs outside the response guard
- confidence: sure

## A pen session that omits the pointer ID misses a chord release
- where: src/gesture-dom.ts:291 (startPointerSession.onMove)
- scenario: A host follows a pen tip with the supported type-only press descriptor `{ pointerType: 'pen' }`. The user holds the barrel button and lifts the tip. Pointer Events reports that chord change as a pointermove with button 0 and the barrel bit still set. The session forwards it as movement because the descriptor omitted the ID, then cancels when the barrel button finally sends pointerup. The tip's release should reach the host when it happens.
- evidence: read
- severity: low
- fix:
- size: line
- cause: button tracking depends on an optional pointer identity
- confidence: sure

## Files read

src/element-frame.ts
src/errors.ts
src/events.ts
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts

<!-- done: 5 findings, files read: 6 -->
