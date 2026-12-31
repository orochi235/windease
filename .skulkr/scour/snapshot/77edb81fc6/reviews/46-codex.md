## A mounted JSX binding retains every lifecycle replaced by repeated restores
- where: src/snapshot/deserialize.ts:83 (hydrate)
- scenario: Mount a Panel once and repeatedly load its saved workspace in place, keeping the same binding mounted. The binding retains the original lifecycle for ownership checks. Each WeakMap value strongly retains the next lifecycle, which is itself a key, so the original lifecycle keeps the entire chain alive and each ownership check walks it. Memory and lookup time should stay bounded as the same panel is restored.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: forward links between lifecycle identities
- confidence: sure

## A JSX binding loses ownership when a snapshot temporarily omits its node
- where: src/snapshot/deserialize.ts:61 (hydrate)
- scenario: Keep a JSX Panel mounted while switching between saved layouts. Save the layout with the panel, load a layout that omits it, then load the first layout again. The second restore finds no current record to link to the returning lifecycle. The panel's still-mounted binding no longer recognizes its own restored node, so unmounting the Panel leaves the node in the store.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: design
- cause: ownership transfer requires a live predecessor
- confidence: sure

## A strict split with no saved tree shrinks its only visible pane
- where: src/snapshot/migrate/v5.ts:119 (resolveSplitTree)
- scenario: Save a v4 horizontal split configured with `recursive: false`, with a visible 180px pane, its sibling hidden, and no `container.state` because no gutter has been dragged. The old host lazily builds a one-leaf tree from the visible pane and the leaf fills the viewport. Migration skips lazy tree construction for strict mode, so its single-leaf sizing correction never runs and the resulting strip leaves the pane at 180px in a 600px viewport.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: strict admission flag also suppresses lazy layout
- confidence: sure

## Files read

src/snapshot/build-node.ts
src/snapshot/deserialize.ts
src/snapshot/graft.ts
src/snapshot/index.ts
src/snapshot/migrate/renames.ts
src/snapshot/migrate/v4.ts
src/snapshot/migrate/v5.ts
src/snapshot/migrate/v6.ts
src/snapshot/parse.ts
src/snapshot/serialize.ts
src/snapshot/types.ts
src/snapshot/validate.ts

<!-- done: 3 findings, files read: 12 -->
