# One lookup for a container's strategy

**Status: built, 2026-12-22**, under Mike's go-ahead to build without a plan review. It ends the `docs/TODO.md` entry
"Each caller looks up a container's strategy in its own order" (scour cause `strategy-resolved-from-many-registries`,
33 defects), and settles core.tear-testkit D76.

## The problem

A container names its strategy by id. What the id means is held in five places: the registry of each mounted host
(`registerFocusStrategies`, `registerFloatHost`), a headless layout's note (`noteHeadlessStrategy`, keyed by the
container's lifecycle), the last float into the container (`lastFloat`, also lifecycle-keyed), the caller's own registry
(a `DragProvider`'s, `MoveAcceptance.strategies`), and the built-ins. Each caller walked them in its own order:

| Caller | Order |
| --- | --- |
| `focusLayoutInputs` | host, drawn note, supplied, note, built-in; **reads a flow container's strategy** |
| `layoutStrategyFor` | the same, skipping flow, with a host registry the caller may substitute |
| `policyWorld` (`move.ts`) | **supplied first**, then the target's host for *any* container, then the target's own lookup; its commit passed no lookup at all |
| `splitDockingFrom` | host, else supplied, else built-in: **no note** |
| `floatContext` | host, drawn note, **`lastFloat`**, note, built-in |
| `store/wrap.ts` source wrapper | **host only** |
| `useDropIntentTarget`, `useStack`, preset reconcile, `press-binding` | the provider's registry only |

Of the 33 defects, 31 were fixed one caller at a time. The two left were the ones no caller could fix: a keyboard move
with no registry of its own (d-a8091e2b5c), and D76. After `deserialize`, every lifecycle is new, so the notes and
`lastFloat` are gone, and before a host mounts nothing in the store knows that `floats` means `floatingStrategy(grid)`.
`stackNodes` or `splitInto` on a floated pane then sees no float hook: it leaves the slot's position in container state
under the old child's id and the pane's `floating` flag on the pane, and the wrapper is drawn at a default position.

## The change

### 1. One lookup, in `src/focus/strategy-visibility.ts`, where the registries live

```ts
containerStrategy(store, node, { drawnBy?, supplied?, includeBuiltIn? })   // a container in the store
strategyNamed(store, strategyId, within, { drawnBy?, supplied?, includeBuiltIn? })  // a wrapper not yet created
```

In order: a flow-rendered container has none; a mounted host's registry (`drawnBy`, else the newest attached host's) is
the whole answer; a headless layout that drew the container; the caller's `supplied` registry; a strategy-only note; the
store's own registry; the built-ins. The options narrow or add a source and never reorder them. `strategyNamed` is the
same chain without the notes, which belong to a container that exists, with `within`'s host in the host's place.

`layoutStrategyFor` and `builtInStrategy` are gone, and `focusLayoutInputs` reads its strategy through the lookup.

### 2. A store-level registry

`new Store({ strategies })` takes a registry or a plain record. It answers after the notes and the caller's registry and
before the built-ins, and it is not part of a snapshot, so a restore keeps it. It is the one source that exists before
any host mounts and survives `deserialize`, so it is what settles D76. An app that renders gives it the same record as
its `StrategyRegistryProvider`.

### 3. `lastFloat` holds a viewport, not a strategy

`floatNode` notes the strategy it floated into with `noteHeadlessStrategy`, so every caller sees it, not only the next
float. `lastFloat` keeps the viewport the float was placed in, for a headless float with no host to measure.

### 4. What keeps it from coming back

`scripts/one-strategy-lookup.grit` refuses a `registry.get(…strategyId…)` or `strategies.get(…strategyId…)` call
outside `strategy-visibility.ts` and `src/container-host/`, whose host is the drawing registry itself.

## States

- **Mid-drag, in a transaction:** the notes are journaled, so a refused drop or a rollback takes a float's note back; the
  store registry is not truth and nothing writes it.
- **Nested, wrapped:** a nested provider's host outranks every other source for the container it draws; a wrapper's
  strategy is the one registered under its id, and `arrangementOf` reads through it as before.
- **Hidden, unplaced, flow:** a flow container has no strategy from any caller now, where `focusLayoutInputs` used to
  return one.
- **Snapshot restore:** the store registry answers; the notes are gone, as they were.
- **Keyboard:** `applyMove` hands its commit the same caller registry its accept check reads.
