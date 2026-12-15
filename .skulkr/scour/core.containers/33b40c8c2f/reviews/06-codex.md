## A published empty pane expands before its removal publishes
- where: src/collapse.ts:99 (resolveCollapseFor)
- scenario: Use a store with a nonzero `throttle.notifyMs` and `collapse({ to: 24 })`. Publish a visible, empty strip child, then unregister it and run its parent's layout before the next publication, such as from a `node.unregistered` listener. The published tree still contains the visible empty pane, but the truth membership lookup now fails, so the pane loses its 24px collapse extent even though its published record has yet to change.
- evidence: read
- severity: medium
- fix: none outside src/collapse.ts
- size: line
- cause: truth membership mixed with published emptiness
- confidence: sure

## The container config type rejects the value that turns off inherited reordering
- where: src/container-config.ts:94 (ContainerConfigKeys)
- scenario: A host merge-patches `{ reorder: false }` to turn off a container's previous `reorder: true` setting, a value also used in `src/nuts/grid-scenarios/presets/windows.ts`. `readReorderConfig` correctly disables reordering for `false`, but a patch checked against `ContainerConfigKeys` fails to typecheck. Omitting the property from a merge patch leaves reordering on.
- evidence: read
- severity: low
- fix: none outside src/container-config.ts
- size: design
- cause: disabled value missing from the config type
- confidence: sure

## Strict cell fit can be configured without enabling cell drops
- where: src/container-config.ts:40 (DropConfig)
- scenario: A React grid host sets `drop: { fit: 'refuse' }` to refuse drops without a valid cell. The declared config accepts it, and grid's direct `cellAt` applies the span check, but both React drop registrations leave out `cellAt` and `requireCell` unless `drop.cell` is `true` or `'displace'`. The drag can still land by child index. The config should require an enabled cell mode when `fit` is set.
- evidence: read
- severity: low
- fix: none outside src/container-config.ts
- size: design
- cause: independent fields for a dependent option
- confidence: sure

The listed `src/container-host.ts` is absent from commit `9a788eedaf92073994b336efa7374e795af0a06a`. Its directory-based implementation is outside the listed review scope.

## Files read
src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts

<!-- done: 3 findings, files read: 5 -->
