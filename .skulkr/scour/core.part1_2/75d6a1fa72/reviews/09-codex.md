## Standalone machine entry callbacks can recurse to a stack overflow
- where: src/fsm.ts:202 (Machine.deliver)
- scenario: A standalone machine has two states whose entry callbacks send events to each other, for example a retry state that restarts work and a working state that immediately retries when it cannot start. Each send executes the next entry callback directly through `before()`, before the queue drains. These transitions all get a response count of zero because `current` is still unset. The runtime eventually hits its call stack limit and the callback error handler can swallow it. The machine should stop the response loop with `event-loop` at the documented limit.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: entry callbacks run recursively outside the bounded delivery loop
- confidence: sure

## A scrolling document root counts the page scroll twice
- where: src/element-frame.ts:121 (elementFrame)
- scenario: In a standards-mode page scrolled down 200px, measure `document.documentElement` with the exported helper. Its border box already moved from viewport y=0 to y=-200, and its scrollTop is 200. A point at viewport y=10 maps to roughly y=410 in `toLayout` instead of y=210. The inverse mapping draws a document placement one scroll offset too high. The root's scroll is viewport scroll and has already moved the measured root box.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: viewport scroll treated as an independent element scroll
- confidence: likely

## A loop in an unrelated machine is mistaken for a committed store write
- where: src/errors.ts:88 (changeStands)
- scenario: A host's gesture commit callback calls a standalone Machine as part of its checks, before its intended Store mutation. The machine's subscribers bounce between states, as in the standalone loop test in src/fsm.test.ts, and `send` throws `event-loop`. No store rolled anything back, so the unmarked error makes `Gesture.release` report `onEnd('commit')` even though the write was never reached. A loop error should carry positive evidence that the associated store operation committed.
- evidence: read
- severity: medium
- fix: src/store/transaction.ts
- size: design
- cause: error code and absence of rollback used as proof of commit
- confidence: sure

## The latest transition retains unsubscribed listeners
- where: src/fsm.ts:177 (Machine.accept)
- scenario: A long-lived visible node transitions while a mounted view is subscribed to its lifecycle. The view unmounts and unsubscribes while the node stays visible. The machine still holds that transition in `latest`, including the subscriber snapshot and the view state captured by its closures, until another transition or reset. After delivery the machine needs only the transition's identity for stale-entry checks.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: stale-entry identity retains the delivery payload
- confidence: sure

## An ID-less pointer session keeps moving after a missed release
- where: src/gesture-dom.ts:291 (startPointerSession.onMove)
- scenario: Start a mouse drag through `DragController.tryBegin` with a cursor and pointer type but without the optional pointer ID. Release outside the browser without a release or blur event reaching the window, then move the mouse back over it with buttons=0. The matching move bypasses the lost-button check solely because the press lacks an ID. The next press also bypasses the missed-release check, so the old drag can survive a new press and drop on its release. The ID-less session should recover using the mouse events it already matches.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: missed-release checks disabled for wildcard pointer IDs
- confidence: sure

## An interruptible release can admit a target that has been disarmed
- where: src/gesture.ts:231 (Gesture.release)
- scenario: Release an armed target A. During the interruptible commit's final checks, a synchronous host callback invalidates the preview with `offer(null)`, or offers B. Both calls are allowed and publish their result. The commit then calls `admit()`, which answers true because the generation is still active. A is written even though the current state says no target or B would be acted on. Admission must verify the offer being committed or prevent replacement once that offer is selected.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: admission checks the generation but ignores the selected offer
- confidence: sure

## Files read

src/element-frame.ts
src/errors.ts
src/events.ts
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts

<!-- done: 6 findings, files read: 6 -->
