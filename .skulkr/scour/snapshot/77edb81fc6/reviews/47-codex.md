## Repeated in-place restores retain every intermediate lifecycle for a mounted React preset
- where: src/snapshot/deserialize.ts:83 (hydrate)
- scenario: Keep a JSX-owned panel mounted and repeatedly restore snapshots that contain its ID and ownership metadata, as with repeated undo and redo. useNodeBinding keeps the original lifecycle in mountedLifecycle.current. Each WeakMap entry holds the next lifecycle strongly while the previous one is reachable, so that original reference keeps every intermediate lifecycle alive, even after history entries are evicted. Ownership checks also walk the full chain. The mounted preset should recognize its current replacement without retaining every discarded machine.
- evidence: read
- severity: medium
- size: design
- cause: forward-linked lifecycle identities anchored by the mounted preset
- confidence: sure

## Version 2 saves can keep split strategy IDs that the current library no longer provides
- where: src/snapshot/migrate/v5.ts:228 (migrateToV5)
- scenario: Load a version 2 save from the code before e92876a6e. That revision's snapshot test serializes a zone with strategyId 'binarySplit' and ratio state, and its RecursiveSplit story creates 'recursiveSplit' with a saved tree. The v2 serializer writes those IDs verbatim. Hydrate accepts the save but leaves either obsolete ID untouched, so a current registry cannot lay out its children. Both historical split IDs need migration to a supported strategy.
- evidence: read
- severity: medium
- size: function
- cause: split migration recognizes only the final legacy strategy ID
- confidence: sure

## A strict legacy split can restore a single pane at its fixed size instead of filling the container
- where: src/snapshot/migrate/v5.ts:119 (resolveSplitTree)
- scenario: Save a v4 horizontal split configured with recursive: false and one shown pane whose placement.size.w is 180, before any gutter drag has persisted state. The old host calls initialState even with strict admission, and its one-leaf layout fills a 600px viewport. Migration skips lazy tree construction for strict splits, so the lone-leaf size cleanup never runs and the restored strip draws a 180px pane. Strict drop admission should remain while the pane fills the viewport.
- evidence: read
- severity: medium
- size: line
- cause: strict admission disables one-leaf layout reconstruction
- confidence: sure

## A recursive split saved before its panes are shown loses first-pane size precedence
- where: src/snapshot/migrate/v5.ts:155 (preserveFirstExplicitSize)
- scenario: Save a state-less v4 horizontal recursive split after registering two mounted panes with fixed widths of 240px and 180px. Restore and show both before the first layout. The v4 host would construct a split from the two now-visible panes and draw widths of 240px and 556px in an 800px viewport with a 4px gutter. Migration reconstructs the pair from the mounted panes but leaves both widths in place, so the strip draws 240px and 180px. This is the pair's first layout, before any hide or reveal of an already laid-out pane.
- evidence: read
- severity: medium
- size: function
- cause: fallback tree includes mounted panes but size precedence requires visible panes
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

<!-- done: 4 findings, files read: 12 -->
