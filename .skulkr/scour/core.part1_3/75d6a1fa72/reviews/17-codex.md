## A mouse chord can end a drag following a different pointer
- where: src/gesture-dom.ts:361 (startPointerSession)
- scenario: Start a pen drag with the documented ID-only press and hold the pen still before any move identifies its type. Holding the right mouse button and releasing the left produces a mouseup with buttons still pressed. The fallback calls release for the pen drag even though the watched pen is still down, so the host can commit at the mouse location. Release must belong to the watched pointer.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: design
- cause: identity-free mouseup fallback treats an unknown pointer type as mouse
- confidence: sure

## A hidden document does not itself cancel a pointer session
- where: src/gesture-dom.ts:373 (startPointerSession)
- scenario: A host starts a session in an already-unfocused document, then the browser hides the tab without unloading it or issuing another blur. The document becomes hidden without pagehide, so the session stays active and never reports page hidden. A hidden page should end the session even when the window was already unfocused.
- evidence: read
- severity: low
- size: function
- cause: pagehide observes navigation rather than visibility changes
- confidence: likely

## A feedback loop across standalone machines exceeds the response limit
- where: src/fsm.ts:205 (Machine.deliver)
- scenario: Two standalone machines each accept a toggle. A subscriber of the first toggles the second, and a subscriber of the second toggles the first. Every delivery on the second machine starts a fresh response count because its preceding delivery finished before the next delivery on the first machine. Only the first machine's half of the responses counts toward the cutoff, so nearly twice the documented limit of callbacks run before event-loop is thrown.
- evidence: read
- severity: low
- size: design
- cause: response depth is local to each machine instead of following the synchronous callback chain
- confidence: sure

## An equivalent offer can change the undo label during an interruptible commit
- where: src/gesture.ts:233 (Gesture.release)
- scenario: An editor arms a move with a pane ID and destination, compares offers by pane ID, and derives the undo label from the destination. While commit runs its final preflight, a host callback offers a new destination for the same pane. The gesture publishes that destination, then admit approves the original destination and its original undo label. Release should either use the refreshed destination and label or reject that release, as it does when the same refresh arrives while opening the undo step.
- evidence: read
- severity: low
- size: design
- cause: admission checks target equivalence without tying admission to the labeled payload
- confidence: sure

## Files read

src/fsm.ts
src/gesture-dom.ts
src/gesture.ts
src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css

<!-- done: 4 findings, files read: 7 -->
