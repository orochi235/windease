## The documented drop trial benchmark command cannot run the samples
- where: src/store/trial.bench.ts:5 (benchmark invocation)
- scenario: Run the command from the file header to collect the six cases. Bench mode expects benchmark registrations, but the file registers a test. The configured project is also named `node`. The documented invocation does not run the sample loop or produce its JSON output.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: invocation selects benchmark mode for a test
- confidence: sure

## A direct flush lets subscribers inherit suspended locks
- where: src/store/transaction.ts:402 (flushNow)
- scenario: On an unthrottled store, lock a visible pane against hiding and subscribe with a callback that calls `hideNode` on that pane. Call `store.withLocksSuspended(() => store.flushNow())`. The direct flush invokes the subscriber with the caller's lock suspension still active, so the pane is hidden. The same flush deferred through `transact` delivers the subscriber with locks in force.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: direct flush skips the delivery scope that restores listener lock checks
- confidence: sure

## Metadata and activity getters expose writable truth records
- where: src/store/store.ts:383 (getMeta), src/store/store.ts:397 (getActivity)
- scenario: Set a pane's title through `setMeta`, then assign `store.getMeta(id).title = 'Draft'` inside a transaction that throws. The assignment typechecks, modifies the live metadata bag, survives rollback, and sends no notification. Mutating a bag from `getActivity` takes the same path. Callers should be directed through the journaled setters.
- evidence: read
- severity: medium
- fix: src/store/view.ts, src/node.ts
- size: design
- cause: mutable return types expose live record aliases
- confidence: sure

## The raise API describes only order changes and gives the wrong expectation for a pinned flow pane
- where: src/store/store.ts:541 (raise)
- scenario: Raise a pinned pane that is covered by a sibling in a flow container. The API comment says a raise moves the child last and describes the pin as keeping its slot. The operation instead keeps every child in order and raises the pinned pane's paint rank through placement, producing a placement event. A caller following the API comment can watch child order or use a pin to try to hold paint depth and get the wrong result.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: API documentation predates flow ranks
- confidence: sure

## Active-child selection accepts a force option that cannot affect the operation
- where: src/store/store.ts:413 (setActiveChild)
- scenario: A caller can pass `{ force: false }` to request the guarded form of the operation, or retry with `{ force: true }` when selecting a tab. Both take the same path. The store deliberately permits tab switching under an arrangement lock, and the implementation overwrites the supplied `force` in either case. The public signature should express that this operation has no lock override.
- evidence: read
- severity: low
- fix: src/store/container.ts and callers supplying the option
- size: design
- cause: generic lock options on an unconditional selection
- confidence: sure

## Files read

src/store/pins.ts
src/store/reads.ts
src/store/store.ts
src/store/transaction.ts
src/store/trial.bench.ts

<!-- done: 5 findings, files read: 5 -->
