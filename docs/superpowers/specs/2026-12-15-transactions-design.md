# Store transactions that commit whole

**Status: built** and merged into 3.0.0, unreleased (2026-12-16). Approved by Mike on 2026-12-15.

For whoever plans and builds this in windease's store. Answers: what a transaction promises, when
listeners run, how a failed one is undone, which existing guards go away, and in what order to build it.

## The problem

A store operation emits its events while it is still running. A listener can move, hide or destroy the node
being worked on, so every operation rechecks its assumptions after every emit. In skulkr's registry, 159 of the
312 undismissed defects whose first file is in `src/store` are categorized as reentrancy (2026-12-15; a model
assigned the categories). Their fixes added guards rather than removing the cause:

- `runStructuralChange` and `assertStructuralChange`, which refuse some listener mutations (`structural-reentrancy`)
- `holdPublication` and `pendingStructuralFlush`
- the focus notification queue (`focusNotifications`, `drainingFocusNotifications`)
- `ADMIT_MOVE`, checks repeated after `transaction.begin`, and wrappers checked for surviving their own registration

Separately, `transact` does not roll back. A callback that throws leaves what it already wrote, so callers must
validate everything first, and `guide/09-06` warns of "a corrupted tree".

## Goals

- **All or nothing.** An operation or transaction that throws leaves the store as it was, and nobody is told.
- **Isolated.** No listener or subscriber runs while the store is half-changed.
- **In order.** Every listener sees events in the order the changes were made, including changes listeners make.
- The guards above are deleted, not kept alongside.

## Non-goals

- **Dry runs.** Previews, accept checks and focus succession keep their own projections. "Later" covers what
  this leaves open.
- One answer for which panes are showing.
- Asynchronous transactions. `transact` still refuses a callback that returns a promise.
- Undoing effects outside the store: DOM writes, network calls, or a host's own state.
- Any change to what an operation produces when no listener interferes and nothing throws.

## What a transaction promises

**Everything is in one.** Every public mutation runs in a transaction: the open one, or one it opens itself.
Sending an event straight to a registered node's machine (`node.lifecycle.send('hide')`) counts as a mutation.
A `send` the machine does not allow still returns `false`. If the store's own follow-up fails (choosing a new tab or a
new focus), the state goes back and `send` throws; today that error is only traced and the half-done change stays.

**Inside,** code sees its own writes in truth, as now. On a throttled store, published reads stay at the last
publication. `flushNow` inside a transaction takes effect at commit.

**On commit,** in this order:

1. The writes become final.
2. The publisher is told what changed. A machine starts a dwell only if its state differs from when the transaction
   began, so a hide and a show in one transaction start none. A deferred `flushNow` happens here.
3. Queued events are delivered, oldest first: the mutations, then any `throttle.pending` and `throttle.published` they
   caused, then `transaction.end`. Subscribers a `flushNow` would notify are notified after that.
4. The outermost call returns. Callers outside a listener can still rely on their events having been delivered
   when a store method returns.

`store.subscribe` still notifies on a microtask, once per burst.

**On a throw,** every write is undone, the queued events are dropped, and the error propagates. No
`transaction.begin` or `transaction.end` is delivered, so the `threw` field goes away.

**Nested calls are savepoints.** If an operation inside a transaction throws and the caller catches it, only that
operation's writes and events are undone. `coalesceParent` relies on this when a lock refuses an `unsplit`. The
same holds for a nested `transact`.

**`transaction.begin` and `transaction.end`** are emitted where they are today, so a lone `setMeta` still emits no pair.
`begin` leads the queue. `end` is delivered last, once the queue is otherwise empty, so changes listeners make in
response fall inside the pair and share its undo step, as they do now; they emit no pair of their own. A change made by
an `end` listener starts a new pair. A `begin` listener can no longer read the state from before the transaction.
`HistoryController` does not need it to: `beginTransaction` records nothing, and `endTransaction` takes the snapshot.
Calling `undo` or `redo` from a store listener needs the `equals` option, since the restore's events arrive after it
returns; `history.ts` already asks for it with deferred subscribers.

## When a listener changes the store

The change is its own transaction. It commits at once, so the listener can read its result, and its events join
the end of the queue (ahead of a waiting `transaction.end`). No mutation is refused for being made from a listener.

Two consequences to document:

- **An event describes a change, not the current state.** By the time a later listener hears `node.moved`, an
  earlier one may have moved the node again. Payloads carry `from` and `to`; everything else is read from the store.
- A node registered and removed in one transaction gets both events, and no longer exists when either arrives.

**Loops.** Two listeners that keep answering each other overflow the stack today. With a queue they would hang. Each
event carries how many listener responses led to it. Past 1,000, delivery stops, the rest of the queue is dropped, and
the outermost call throws `InvariantViolationError` (`event-loop`) naming the last few events. The store keeps what was
committed. Bulk work does not count: hydrating 10,000 nodes is one response at most.

**Locks.** `withLocksSuspended` covers its callback only. Events delivered while it is open run with locks in force.

## What still runs inside a transaction

| Code | Runs | Rule |
| --- | --- | --- |
| Policies (`successorPolicy`, `collapsePolicy`, `acceptPolicy`, `navigationPolicy`), `includeChild` and a turn's `ease` | wherever they are asked | They answer a question and may not change the store, in a transaction or out. A mutation from one is refused with `policy-mutation` before it writes; the error is logged with `console.error` and the built-in answer is used |
| A strategy's `land` and `depart`, and the raise step | inside | They may write, and their writes share the move's undo step. One that throws has its own writes undone and is logged; the move stands, as now |
| Controlled placement and order callbacks | where they are called today | They emit no new pairs. Called in an open transaction, a store write they make joins it. A host's own state is not undone on a throw |
| Event listeners, `machine.subscribe` subscribers, a registered machine's `onEnter` | after commit | |
| A `ContainerHost` clearing its cached layout | at each write | See below |

**Vetoes.** A listener can no longer stop a change midway. Use `node.lock` or `acceptPolicy`, which are checked
before anything is written.

## Library code that listens today

`ContainerHost` clears its layout cache from public events. If it waited for commit, code that writes and then
measures in one transaction would read a stale layout. So the store gets an **internal change channel**: a
synchronous call per write saying which node changed and how. It is not exported, and its handlers only mark caches
stale. The host notifies its own subscribers after commit.

Two kinds of listener need more than that:

- **Follow-up writes that belong to the change.** A strategy's `land` and `depart` store container state (and `land` a
  placement), and `holdRaisedPlacement` writes positions so windows do not jump on a raise. `docs/concepts.md` promises
  a landing joins the move's undo step, and `dockNode` and `floatNode` read what `depart` wrote. So a host registers as
  a **participant**: the store calls it at fixed points in a move or raise, inside the transaction.
- **Listeners that ask what things were like before.** The announcer reads the previous order through a `WeakMap`
  that is emptied when the emit returns. That context travels with the queued event instead. The announcer and the
  host's departure handling also read records that are gone by commit; those get what they need as
  participants or from context on the event. Public payloads change only if a consumer needs it.

## How it is undone

Node records are replaced, never edited, so the store does not have to be copied. A transaction keeps a **journal**:
the first time it overwrites something, it notes the old value. Undoing writes those values back, and a savepoint is a
position in the journal. The cost follows what a transaction touches, not the size of the tree.

The journal covers:

- `nodes` entries, including their order in the map when a removed node comes back
- `rootIds` and `focusedId`
- each machine's state, put back without notifying anyone
- `turning`, `populating` and `lifecycleSubscriptions`
- scoped flags such as `coalescing` and `focusDepartures`, which their `finally` blocks already restore

The publisher and the change channel need no journal: the publisher hears only about commits, and an undo marks the
touched nodes' caches stale again.

Writes to `nodes` happen directly in several modules today. They all go through one function, and `StoreCore.nodes`
becomes a `ReadonlyMap`, so the compiler finds any that were missed.

## Approaches considered

| Approach | Trade-off |
| --- | --- |
| Queue the events, no rollback | Smallest. Ends most of the reentrancy defects, but a throw would deliver events for a half-done change or drop events for writes that stayed |
| **Queue, with a journal** (this design) | Full rollback, with reads and writes staying where they are. Every write has to be journaled, and a missed one is a subtle bug |
| Write to a draft copy, swap it in on commit | The same promises. Every read inside an operation has to go through the draft, which touches far more code |
| Rewrite each operation as a pure function | The cleanest result, and nothing pays off until all of them are rewritten |

Mike picked transactions with rollback, dry runs to follow only if they prove fast enough (2026-12-15). The
conversation described rollback as a draft copy; the journal is this document's call, because it gives the same
promises with less change.

## Build order

Each step lands with the suite green.

1. **Move library listeners off public events.** Add the change channel, switch `ContainerHost` to it, make it a
   participant for `land`, `depart` and raises, and attach context to events. No public behavior changes, so this can land on `main`.
2. **One write path.** Route every truth write through the journaling function. Nothing is undone yet.
3. **The switch.** Queue events, commit, undo, savepoints, the loop limit. This is the breaking step.
4. **Delete the guards** listed under "The problem", and the rechecks in `move`, `wrap`, `split`, `tear`, `lifecycle`,
   `focus` and the drop commit that only protected against listeners.
5. **Docs and release.** Rewrite `guide/09-06` and the `transact` section of `09-01`, `docs/concepts.md`, the
   `transact` line in `CLAUDE.md`, and the README's breaking-changes section.

Steps 3 to 5 stay on a branch until they are ready together. They ship as **3.0.0**; 2.6.0 goes out without them.

**Other work in the same files.** skulkr's delves and fix rounds change `src/store`, `src/split.ts`, `src/tear.ts` and
`src/dnd` daily. Those areas need to be off (`skulkr tier <area> off`) and their open rounds landed before step 2.

## Testing

- **Keep the outcome tests.** Most of the suite checks what an operation produces and should pass unchanged. A failure
  there is a bug in this work until shown otherwise.
- **Sort the observer tests.** `store.structural-observers.test.ts` (1,790 lines) and `store.container-observers.test.ts`
  assert what a listener can do midway. For each test, keep the scenario and assert the new promise: the operation
  completes, then the listener's change applies. Delete one only when its scenario can no longer happen, and say so in
  the commit. `store.transact.test.ts` has the test that asserts no rollback; it inverts.
- **Rollback, generated.** Run random sequences of operations on random trees, fail at a random write, and check that
  `serialize`, map order, focus, machine states, turns and every read match the state before. This is the main guard
  against a write the journal misses.
- **Order, generated.** With listeners that mutate at random, every listener records the same sequence of events.
- **Speed.** Benchmark `setMeta`, `moveNode`, a turn `tick` and a seam drag on a 1,000-node store before step 2 and
  after step 4. A slowdown over 20% on any of them stops the work for a decision.

## Migrating

| You relied on | Now |
| --- | --- |
| A listener running midway through an operation | It runs after the operation commits |
| Changing the store from a listener to stop or redirect an operation | Lock the node, or use `acceptPolicy` |
| Partial writes surviving a throw | Nothing survives. Catch inside the transaction to keep the rest |
| `threw` on `transaction.end` | Removed. Catch the error |
| Reading state from before in a `transaction.begin` listener | Take it before calling, or keep the last snapshot |
| Catching `structural-reentrancy` | No longer thrown |
| A policy that changes the store | Refused. Return an answer, and make the change from a listener |
| `machine.send` never throwing | It throws if the store's follow-up fails |
| `coalesced` counting every write | It counts a transaction once per node |

`@weasel-js/labkit` depends on windease 2.x. Its three store listeners all hear `node.placementChanged` and work from
current state, so they read as safe. One (`primitives/Split.tsx`) also writes: it unpins the content's width. That write
becomes a transaction of its own, after the resize that caused it. Run labkit's tests against 3.0 before it moves.

## Later: dry runs

A journal makes a dry run possible: run the real operation, read the result, undo it, and deliver nothing. Previews and
accept checks could then agree with the commit by construction. Accept checks run on every pointer move, so that needs
a benchmark of a dry-run `moveNode` first, and a separate design. Nothing here depends on it.

## Left to the builder

- The names and shapes of the journal, the change channel and the participant hook
- Whether events are queued as payloads or as closures
- How the observer tests are grouped once they are sorted
