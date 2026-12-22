## A slot replacement can discard a floating position when the strategy also renames state
- where: src/store/replace-slot.ts:85 (captureSlot.transfer)
- scenario: Use a custom floating strategy that stores window coordinates in placement through float.place and keeps a separate child-ID list in state through renameChild. Split or stack an implicitly positioned window while moving an earlier window into the wrapper, so the wrapper's default cascade index changes. The state rename suppresses float.place and the wrapper jumps to the new default position. The replacement should preserve the window coordinates and rename the separate state.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/store/replace-slot.ts
- size: function
- cause: a state rename is treated as proof that the float position was transferred
- confidence: sure

## A subscriber's synchronous flush recursively re-enters its own notification
- where: src/store/transaction.ts:313 (notifyAfterDelivery)
- scenario: A store subscriber normalizes a newly published setting by writing a corrected value and calling flushNow. The dirty-write guard in the publisher permits that flush and notifyAfterDelivery invokes the subscriber again before its first call returns. If another subscriber or store event listener puts the conflicting value back, this feedback recurses on the JavaScript stack. Each nested notification starts with a fresh event response budget and the cycle ends in a stack overflow rather than the documented event-loop error.
- evidence: read
- severity: medium
- fix: src/store/store.ts, src/store/transaction.ts, src/throttle/publisher/flush.ts
- size: design
- cause: subscriber delivery runs outside the active event delivery session
- confidence: sure

## Files read

src/store/pins.ts
src/store/reads.ts
src/store/replace-slot.ts
src/store/store.ts
src/store/transaction.ts

<!-- done: 2 findings, files read: 5 -->
