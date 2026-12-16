# Store transactions implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every store mutation runs in a transaction that commits whole or not at all, with listeners told only after commit.

**Architecture:** Library code that must act during a change moves off public events, onto an internal change channel and a participant hook. Every truth write then goes through one journaling module. Last, events queue until commit and a throw plays the journal back, which lets the reentrancy guards go.

**Tech Stack:** TypeScript, vitest, biome, Playwright over Ladle; gates on the onto fleet.

**Spec:** [`2026-12-15-transactions-design.md`](../specs/2026-12-15-transactions-design.md), approved 2026-12-15.

## Global Constraints

- Tasks 1–3 change no public behavior or type and may land on `main`. Tasks 4–11 stay on one branch, `transactions`, and ship together as **3.0.0**. 2.6.0 goes out without them.
- **Stop before Task 4.** It needs Mike's word to turn the store, split, tear and dnd scour areas off (`skulkr tier <area> off`) and their open rounds landed.
- The core stays free of DOM. Diagnostics go through `trace(category, …)`.
- Nothing new is exported from `src/index.ts`, except the error codes named below.
- Loop limit: 1,000 listener responses. Error codes: `event-loop`, `policy-mutation`.
- A slowdown over 20% on any Task 4 benchmark stops the work for a decision.
- Every step lands with the suite green: one test file with `npx vitest run <file>` here; more than one, or the whole suite, on the fleet (`onto test`) after committing.
- skulkr lands fixes in these files hourly. Find code by the symbol named here, and merge `main` before each task.

## Review Focus

1. A strategy's `depart` or `land` throws with two hosts on one parent: the next host with a different strategy answers, and the move stands. (Task 2)
2. A host destroyed by a listener while an event is being delivered: it hears nothing more. (Task 1)
3. Code that writes and then measures through a host in the same `transact`: it sees the new layout. (Tasks 1 and 7)
4. An operation caught inside a transaction after removing a node from the middle of the tree: map order, focus and later events come out as if it was never called. (Tasks 5 and 8)
5. A React preset unmounting inside someone else's transaction that then throws: its node comes back, and no listener hears it left. (Task 8)

## Files

| File | Holds |
| --- | --- |
| `src/store/events.ts` | `StoreEvents`, the emitter, context carried by events |
| `src/store/changes.ts` (new) | The change channel |
| `src/store/participants.ts` (new) | Hosts that write during a move or raise |
| `src/store/write.ts` (new, Task 5) | The only writers of truth, and the journal |
| `src/store/transaction.ts` (new, Task 7) | Open, commit, undo, savepoints, the delivery queue |
| `src/container-host/wire.ts` | The host's one change handler, and its participant |

---

## Build step 1: library listeners off public events

### Task 1: The change channel, and `ContainerHost` on it

**Files:** create `src/store/changes.ts`, `src/store.changes.test.ts`; modify `src/store/events.ts`, `src/container-host/wire.ts`, `src/container-host/state.ts`; test `src/container-host.test.ts`.

**Interfaces — produces:**

```ts
// changes.ts
export type StoreChange = {
  [K in keyof StoreEvents]: { name: K; payload: StoreEvents[K] };
}[keyof StoreEvents];
export interface ChangeHandler {
  /** Synchronous, before any public listener. May only mark caches stale. */
  changed(change: StoreChange): void;
  /** After the public listeners have heard it. Once queued: after commit. */
  settled?(): void;
}
export function watchStoreChanges(store: Store, handler: ChangeHandler): () => void;
// state.ts
export function holdNotices(s: HostState, mark: () => void): void; // `invalidate` inside owes its notice
export function payNotice(s: HostState): void;
```

A change carries the event's name and payload rather than a second vocabulary: every write a host reacts to already has an event. Writes with no event (`autoUnsplit`, `lastFocusedId`) still reach the host through `store.subscribe`.

- [x] **Step 1: Write the failing tests.** In `store.changes.test.ts`:
  - `hears a change before a public listener registered first`: register `store.events.on('node.metaChanged')`, then watch; `setMeta`; order is `['changed', 'listener', 'settled']`.
  - `stops hearing once unwatched, even during delivery`: handler A unwatches B in `changed`; B hears nothing.
  - `one handler throwing does not stop the others or the mutation`.

  In `container-host.test.ts`:
  - `a store listener registered before the host reads the new layout`: register a `node.placementChanged` listener that calls `host.layout()` first, create the host, read it, patch a size; the listener's layout holds the new size. This fails today.
  - `tells its subscribers after store listeners, once per change`: order is `['store', 'host']`.
  - `hears nothing once a listener destroys it`.
- [x] **Step 2: Run both files; expect the new tests to fail.**
- [x] **Step 3: Implement the channel.** `StoreEmitter.emit` runs taps, then `changed`, then public listeners, then `settled`. A handler's throw is logged with `console.error('[windease] change handler threw', error)`.
- [x] **Step 4: Move `wire` onto it.** Replace every `store.events.on` in `wire` with one `watchStoreChanges` whose `changed` is a `switch` on `change.name`, keeping each condition as it is. `changed` runs inside `holdNotices`; `settled` calls `payNotice`. `invalidate` still notifies at once for callers outside the channel. `store.subscribe` stays: it reports publication, not change. `registerStructuralHost` and the raise stay until Task 2.
- [x] **Step 5: Run both files; expect PASS. Commit** `store: an internal change channel, and container hosts on it`.

### Task 2: Hosts take part in moves and raises

**Files:** create `src/store/participants.ts`, `src/store.participants.test.ts`; modify `src/store/events.ts`, `src/store/lifecycle.ts`, `src/store/move/move-node.ts`, `src/store/move/move-nodes.ts`, `src/store/focus/focus.ts`, `src/container-host/wire.ts`.

**Interfaces — produces:**

```ts
// participants.ts
export interface Participant {
  /** The strategy that would answer `hook`, or undefined. Hosts sharing one that threw are skipped. */
  answers(hook: 'depart' | 'land'): object | undefined;
  depart(id: NodeId): void;
  land(ids: NodeId[]): void;
  raised(previousOrder: readonly NodeId[]): void;
}
export function registerParticipant(store: Store, parentId: NodeId, p: Participant): () => void;
export function departFrom(c: StoreCore, parentId: NodeId | undefined, id: NodeId): void;
export function landOn(c: StoreCore, parentId: NodeId, ids: readonly NodeId[]): void;
export function raisedIn(c: StoreCore, parentId: NodeId, previousOrder: readonly NodeId[]): void;
// events.ts
/** Emit, running `inside` once the event has its place in order and before a listener hears it. */
export function emitAround<K extends keyof StoreEvents>(
  events: TypedEmitter<StoreEvents>, inside: () => void, ...args: EventEmission<StoreEvents, K>): void;
```

Fixed points, each matching where the host's listener runs now:

| Call | Where |
| --- | --- |
| `departFrom` | inside `node.moved` between two parents (both move paths); inside `node.transitioned` to `destroyed` |
| `landOn` | where `reportMovesSettled` is now |
| `raisedIn` | inside the `node.reordered` that `raiseIn` emits |

For `depart` and `land`, the first host that answers without throwing is the only one called; every host on the parent hears a raise. All run inside `runStoreCallback`, so today's structural guards still apply to them.

- [x] **Step 1: Write the failing tests.**
  - `a node.moved listener registered before the host reads state with the mover already departed`
  - `node.moved is recorded before the container.stateChanged its departure causes`, through `recordEvents`
  - `depart falls through to a host with another strategy when the first throws, and the move stands`
  - `two hosts sharing a strategy run depart once`
  - `a raw lifecycle destroy departs its parent`
  - `a raise writes held positions before a node.reordered listener registered first hears it`
- [x] **Step 2: Run `store.participants.test.ts`; expect FAIL.**
- [x] **Step 3: Implement.** Move `registerStructuralHost`'s `run` loop into `participants.ts`. Delete `registerStructuralHost`, `onMovesSettled`, `reportMovesSettled`, `arrivals` and `MoveCompletionEvents`. `landOn` keeps the filter to ids still resident.
- [x] **Step 4: Run `store.participants.test.ts`, then commit** `store: hosts take part in moves and raises instead of listening`, **and run the container-host, desktop, floating, tear and store tests on the fleet.**

### Task 3: Events carry their own context

**Files:** modify `src/store/events.ts`, `src/store/focus/succession.ts`, `src/focus/announcer.ts`; test `src/focus/announcer.test.ts`, and `src/store.changes.test.ts`.

**Interfaces — produces:** `emitSuccessor(events, event, departedName)` and `departedNameOf(event: StoreEvents['focus.successor']): string | undefined` in `events.ts`. `previousOrderOfReorder`, `previousPlacementsOfReorder` and `reorderWasRaise` keep their signatures and now answer for as long as the event object lives.

- [x] **Step 1: Write the failing tests.**
  - `a reorder's previous order is readable after the emit returns`: keep the payload from a `node.reordered` listener and read it after `setChildOrder`.
  - `focus.successor knows the departed pane's name after it is gone`: keep the payload, `unregisterNode`, then `departedNameOf` returns the title. A second case with no title expects `panel 2`, the ordinal from before the successor was raised.
- [x] **Step 2: Run; expect FAIL.**
- [x] **Step 3: Implement.** `emitReordered` stops deleting its `WeakMap` entry: the key is the event, so the context dies with it. `succeedFocus` takes `announcementName(store, from)` before `store.blurAll()` and attaches it. The announcer reads `departedNameOf(event) ?? announcementName(store, from)`, and `blurredNames` goes.
- [x] **Step 4: Run; expect PASS. Commit** `store: an event keeps its context for as long as it lives`.
- [x] **Step 5: Gate step 1** with `onto test`, then land it on `main`.

---

## Build step 2: one write path (needs Mike's word first)

### Task 4: Benchmarks and the rollback oracle

**Files:** create `src/store.bench.ts`, `src/test-utils/store-state.ts`.

**Interfaces — produces:** `captureStoreState(store: Store): unknown`, a deep-comparable value holding `serialize(store)`, the order of `nodesTruth`'s keys, `rootIdsTruth`, `focusedIdTruth`, each node's lifecycle, focus and transit state, its pending turn, and the published reads.

- [ ] **Step 1:** Benchmark `setMeta`, `moveNode` between two parents, a `tick` with 50 turns running, and a `resize` seam drag through a host, each on a store of 1,000 nodes.
- [ ] **Step 2:** Run `npx vitest bench src/store.bench.ts` three times on one idle fleet node. Record each median, the node and the commit at the top of the bench file.
- [ ] **Step 3:** Test that `captureStoreState` differs after each of: a meta write, a swap of two map entries, a raw `transit` send, and `turnTo`. **Commit.**

### Task 5: The journal and the writers

**Files:** create `src/store/write.ts`, `src/store/write.test.ts`; modify `src/fsm.ts`.

**Interfaces — produces:**

```ts
export interface Journal { mark(): number; undoTo(mark: number): void; readonly size: number }
export function writeNode(c: StoreCore, id: NodeId, node: Node): void;
export function removeNode(c: StoreCore, id: NodeId): void;
export function writeRoots(c: StoreCore, ids: readonly NodeId[]): void;
export function writeFocusedId(c: StoreCore, id: NodeId | null): void;
export function writeTurn(c: StoreCore, id: NodeId, turn: PendingTurn | undefined): void;
export function writePopulating(c: StoreCore, id: NodeId, on: boolean): void;
export function writeSubscription(c: StoreCore, id: NodeId, off: (() => void) | undefined): void;
export function noteMachine(c: StoreCore, machine: Machine<string, string>): void;
// fsm.ts, module-internal like observeTransitions
export function restoreState<S extends string>(machine: Machine<S, string>, state: S): void;
```

- The journal is a list of undo closures. A key already noted since the latest mark is not noted again.
- **Map order** comes from a rank per node, given at insertion and journaled with it. Only an undo that re-adds a node re-sorts the map, so forward writes stay O(1).
- **Beyond the spec's list,** the identity tokens in `container.ts` (`selections`, `activeSelectionWrites`, `containerInstallations`, `strategyInstallations`) are journaled too. Otherwise an undone nested write would still look like a newer selection to the outer move.
- `PendingTurn` becomes readonly; `tick` replaces the entry.

- [ ] **Step 1: Write the failing tests.** Each writes, calls `undoTo`, and compares `captureStoreState`: a node in the middle removed and restored; the same node written twice across two marks, then undone to each; `restoreState` notifying neither observers nor subscribers; a re-registered id after an undone removal.
- [ ] **Step 2: Run; expect FAIL. Step 3: Implement. Step 4: Run; expect PASS. Commit.**

### Task 6: Every write through it

**Files:** modify `src/store/core.ts` and every module under `src/store/` that writes `c.nodes`, `c.rootIds`, `c.focusedId`, `c.turning`, `c.populating` or `c.lifecycleSubscriptions`.

- [ ] **Step 1:** Make `StoreCore.nodes` a `ReadonlyMap`, `rootIds` and `focusedId` readonly, and `turning`, `populating` and `lifecycleSubscriptions` readonly collections. Only `write.ts` holds the mutable ones.
- [ ] **Step 2:** Fix every compile error by calling the matching writer. No operation changes order. Until Task 7 the journal is cleared when the outermost operation returns.
- [ ] **Step 3:** `npm run typecheck`, then `onto test`; nothing but types changed, so every test passes unedited. **Commit.**

---

## Build step 3: the switch

### Task 7: Commit, queue, deliver

**Files:** create `src/store/transaction.ts`, `src/store/transaction.test.ts`; modify `src/store/core.ts`, `src/store/events.ts`, `src/store/store.ts`, `src/fsm.ts`, `src/throttle/publisher/mark.ts`, `src/throttle/publisher/Publisher.ts`.

**Interfaces — produces:**

```ts
/** Run `fn` in the open transaction as a savepoint, or in one of its own. */
export function mutate<T>(c: StoreCore, fn: () => T, pair?: { label?: string }): T;
/** Queue delivery for commit; runs at once when nothing is open. */
export function afterCommit(c: StoreCore, deliver: () => void): void;
// fsm.ts: the store owns a registered machine's send, so a raw one is a mutation
export function ownMachine<S extends string, E extends string>(
  machine: Machine<S, E>,
  owner: { around(send: () => boolean): boolean; defer(deliver: () => void): void },
): () => void;
// Publisher
commitChanges(changes: readonly { id: NodeId; bypass: boolean; machines: readonly MachineName[] }[],
  joined: readonly (readonly NodeId[])[]): void;
```

Decisions the spec leaves to the builder:

- The queue holds closures, each with its event's name for the loop error. The emitter's `changed` handlers run when the event is queued; listeners and `settled` run at delivery.
- `mutate` is what every public `Store` mutator calls. `pair` is passed only where `transact` is called today, so a lone `setMeta` emits no pair. The outermost `pair` in a transaction gives the label.
- `tick` runs each turn in its own transaction, so each still gets its own `turn` pair.
- `machines` names only the machines whose state differs from when the transaction began.
- The response count is the delivering event's count plus one. The limit is checked before delivery.
- Operations return after delivery when they are outermost, and before it when called from a listener.

- [ ] **Step 1: Write the failing tests,** one for each of:
  - the commit order: final writes, publisher, mutation events, throttle events, `transaction.end`, then subscribers of a deferred `flushNow`
  - `begin` leading the queue and `end` coming last, with a listener's change inside the pair and no pair of its own; an `end` listener's change opening a new one
  - a listener reading the result of its own change at once, and every listener seeing events in the order of the changes
  - a hide and a show in one transaction starting no dwell
  - events reaching listeners before a top-level call returns
  - two listeners answering each other throwing `event-loop` past 1,000 responses, with the commits kept and the next mutation delivering normally; hydrating 10,000 nodes not throwing
  - `withLocksSuspended` not covering listeners
  - a host read inside `transact` after a write returning the new layout
- [ ] **Step 2: Run; expect FAIL. Step 3: Implement. Step 4: Run; expect PASS. Commit.**

### Task 8: Undo

**Files:** modify `src/store/transaction.ts`, `src/store/store.ts`, `src/store/participants.ts`, `src/fsm.ts`; create `src/store.rollback.test.ts`.

- [ ] **Step 1: Write the failing tests.**
  - `a throw leaves the store as it was and tells nobody`, for a nested `transact`, a throwing callback, and a `lifecycle.send` whose follow-up fails; `send` throws, and a disallowed `send` still returns `false`
  - `a caught inner failure undoes only itself`, with a node removed from the middle and the later events checked
  - `a throwing depart, land or raise loses its own writes, and the move stands`
  - `a preset's unmount inside a transaction that throws comes back`
  - **Generated:** 500 seeds, each a random tree and 1–12 random operations, with a write chosen at random to throw. `captureStoreState` before equals after, and no event was delivered. A failure prints its seed.
  - **Generated:** 200 seeds with three listeners that mutate at random; all three record the same events in the same order.
- [ ] **Step 2: Run; expect FAIL. Step 3: Implement.** `mutate` takes a mark and the queue's length, and on a throw undoes to both. After an undo, each touched node is reported to the change channel again, so a layout read mid-transaction is dropped. The throwing write comes from a test hook in `write.ts`, set by symbol. **Step 4: Run; expect PASS. Commit.**

### Task 9: Policies may not write

**Files:** modify `src/store/transaction.ts` and the callers of `successorPolicy`, `collapsePolicy`, `acceptPolicy`, `navigationPolicy`, `includeChild` and a turn's `ease`; test `src/store.policies.test.ts`.

**Interfaces — produces:** `askPolicy<T>(store: Store, ask: () => T, builtIn: () => T): T`.

- [ ] **Step 1:** Test each of the six: its mutation throws `policy-mutation` before writing, `console.error` is called once, and the built-in answer is used, both in a transaction and out.
- [ ] **Step 2: Run; expect FAIL. Step 3: Implement. Step 4: Run; expect PASS. Commit.**

---

## Build step 4: delete the guards

### Task 10: Guards, rechecks and their tests

Three commits, each green. Work out which rechecks go by asking what could have run between the check and the write: a listener means delete; a policy, participant or strategy means keep.

- [ ] **Step 1: Core, lifecycle and focus.** Delete `runStructuralChange`, `assertStructuralChange`, `ASSERT_STRUCTURAL_CHANGE`, `structuralCallbackDepth`, `callbackDepth`, `holdPublication`, `pendingStructuralFlush`, `focusNotifications`, `drainingFocusNotifications`, `stageStrategyReset`, and the checks in `registerVisibleWrapper` that a wrapper survived.
- [ ] **Step 2: Moves, wraps, split and tear.** Delete the repeats after `releaseForMove`, the `sameOrder` and `stillHere` checks, the pre-validation that existed because `transact` kept partial writes, and the same in `split.ts`, `tear.ts` and `wrap.ts`. A staged `report` that only delayed an event becomes a plain emit.
- [ ] **Step 3: The drop commit.** Delete `ADMIT_MOVE` and the repeats in `dnd/DragEngine/commit/`.
- [ ] **Step 4: Sort the observer tests** (`store.structural-observers.test.ts`, `store.container-observers.test.ts`, and the `structural-reentrancy` cases in the split, tear and dnd tests). Keep each scenario and assert that the operation completes, then the listener's change applies. Name every deleted test in the commit body with why it cannot happen. Invert the no-rollback test in `store.transact.test.ts`.
- [ ] **Step 5:** `grep -rn "structural-reentrancy\|ADMIT_MOVE\|holdPublication" src` prints nothing. Run Task 4's benchmarks on the same node and compare. `onto test`.

---

## Build step 5: docs and release

### Task 11: Docs, migration and labkit

- [ ] **Step 1:** Rewrite `guide/09-06` and the `transact` section of `09-01`; update `docs/concepts.md`, the `transact` line in `CLAUDE.md`, the reviewer rule in `.skulkr/config.mjs` that says `transact` never rolls back, and the doc comments in `StoreEvents`.
- [ ] **Step 2:** Put the spec's "Migrating" table in the README's breaking changes, with a CHANGELOG entry under `## Unreleased`. Remove `threw` from `transaction.end`'s type.
- [ ] **Step 3:** Extend a Ladle story with a transaction that fails partway and leaves the board unchanged, with a Playwright test that drives it.
- [ ] **Step 4:** Run labkit's tests against a packed build of the branch.
- [ ] **Step 5:** Turn the scour areas back on. Ask Mike before cutting 3.0.0.

## Not in this plan

Dry runs, and one answer to whether a pane is showing: the other two patterns from the same defect read. Each needs its own design once this ships.
