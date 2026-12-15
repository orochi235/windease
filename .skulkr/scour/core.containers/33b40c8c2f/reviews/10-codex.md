## The constructor documentation says capabilities cannot change after creation
- where: src/constructors.ts:9 (CreateNodeInput)
- scenario: Create a leaf with `createNode`, register it, then call `store.ensureContainer(id, 'stack', {})`. This adds the container capability to the existing node, as the Playground story does, so the constructor's lifetime guarantee gives callers incorrect guidance about caching capability checks.
- evidence: read
- severity: low
- fix:
- size: line
- cause: initial capabilities documented as immutable
- confidence: sure

## A placement with a pin index typechecks but cannot register
- where: src/constructors.ts:37 (CreateNodeInput)
- scenario: To start a pane at a fixed index, call `store.registerNode(createNode({ id, parentId, placement: { pinned: 0 } }))` with an existing parent. The public input accepts the documented pin value, but the store throws `pinned-reserved` before registering the pane. The constructor input should reject a `pinned` field and direct callers to register first and use `setPinned`.
- evidence: read
- severity: low
- fix:
- size: design
- cause: reserved pin key allowed in constructor placement
- confidence: sure

## A thrown symbol escapes collapse policy fallback
- where: src/collapse.ts:114 (resolveCollapseFor)
- scenario: A custom collapse policy signals failure with a symbol sentinel while the parent is laying out an empty container. The catch interpolates the thrown symbol into a template string, which throws a TypeError even with tracing disabled. Layout should keep the container open under the documented fallback for a throwing policy.
- evidence: read
- severity: low
- fix:
- size: line
- cause: implicit coercion of a thrown value
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts

`src/container-host.ts` is absent from the frozen commit. Commit `90cc5eed` split it into modules under `src/container-host/`. Those successors were consulted as context.

<!-- done: 3 findings, files read: 5 -->
