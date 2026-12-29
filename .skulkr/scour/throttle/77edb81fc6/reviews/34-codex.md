## A structural focus handoff can discard an unrelated lifecycle dwell
- where: src/throttle/publisher/gate.ts:75 (bypassesDwell)
- scenario: Configure lifecycle dwell of 100 ms, focus dwell of 200 ms, and a 10 ms notify window. Publish a root with focused panel A and hidden panel B. Show B, unregister A before the notify window closes, and focus B if succession has not already done so. B's pending show and focus now share an episode whose winning machine is focus. A's unregister opens the focus handoff gate, and B publishes its show at 10 ms even though its separate 100 ms lifecycle dwell is still open. The structural focus exception should remove the focus dwell only.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/mark.ts, src/throttle/publisher/state.ts, src/throttle/publisher/drain.ts
- size: design
- cause: a single winning machine represents all applicable dwells
- confidence: sure

## A throwing publication observer interrupts a standalone forced drain
- where: src/throttle/publisher/flush.ts:283 (publishWave)
- scenario: Use the standalone Publisher with two already-published, independent nodes. Mark both for updates under a 100 ms notify window, and have onPublished throw on the older node. Call flushNow before the window expires. The first record installs, but the observer error leaves the second record dirty and re-arms its ordinary timer. The drain should finish installing its pending records before reporting the observer error, as reset does.
- evidence: read
- severity: low
- fix: none outside where
- size: function
- cause: observer failures escape the wave's per-group loop
- confidence: sure

## A late structural bypass backdates the reported dwell opening
- where: src/throttle/publisher/gate.ts:104 (eligibleAt)
- scenario: With a fake clock, a 100 ms notify window, and 200 ms lifecycle dwell, publish a visible, unfocused root. Hide it at t=0, then unregister it at t=30 before it publishes. The pending deletion still has since=0, and getPending reports eligibleAt=0 even though the gate was closed until the unregister opened it at t=30. PendingPublish documents the time the gate opens.
- evidence: read
- severity: low
- fix: src/throttle/publisher/mark.ts, src/throttle/publisher/state.ts, src/throttle/publisher/payloads.ts
- size: design
- cause: the bypass flag records no activation time
- confidence: sure

## Reset can carry a structural focus exemption into a different handoff
- where: src/throttle/publisher/drain.ts:50 (reset)
- scenario: In a standalone Publisher, stage an independent edit before removing focused A and handing focus to existing B under focus dwell. During reset, have the independent edit's publication callback hand focus from B to existing C, marking both focus records. Reset has already installed B as focused, so the new B-to-C handoff has no structural bypass. When reset drains the linked B and C entries before dwell expires, its saved exemption still suppresses forced for B because B coalesced into the same entry. B and C should both report forced for the new handoff.
- evidence: read
- severity: low
- fix: src/throttle/publisher/flush.ts
- size: function
- cause: reset caches a handoff-specific exemption by mutable dirty-entry identity
- confidence: sure

## Files read

src/throttle/clock.ts
src/throttle/index.ts
src/throttle/payloads.ts
src/throttle/policy.ts
src/throttle/publisher/Publisher.ts
src/throttle/publisher/drain.ts
src/throttle/publisher/flush.ts
src/throttle/publisher/gate.ts
src/throttle/publisher/globals.ts
src/throttle/publisher/mark.ts
src/throttle/publisher/state.ts

<!-- done: 4 findings, files read: 11 -->
