## A headless preview fallback leaves navigation and admission using stale layout inputs
- where: src/run-strategy.ts:56 (runStrategyForContainer)
- scenario: Draw a headless pager on page 0, then call the helper on page 1 with a hand-set preview for a pane that was just removed. The preview trial refuses the drop and the helper renders page 1 using the supplied state, but skips recording that state because a preview argument was present. Navigation's visibility check still uses page 0. The same gap leaves admission unaware of a custom destination strategy when its first render falls back from a preview.
- evidence: read
- severity: medium
- size: function
- cause: registration gated on preview presence instead of preview outcome
- confidence: sure

## Moving an unchanged declaration into an already nested live config can drop the option
- where: src/reconcile.ts:298 (scopedConfigPatch)
- scenario: A desktop wrapping grid declares flat `{ cols: 2 }`. An imperative config patch installs `inner: { tracks: { cols: [120, 80] } }`, so grid now reads the nested bag. The host then declares `{ inner: { cols: 2 } }`. Reconciliation treats the old flat declaration as the nested baseline even though live options already switched scopes. It skips writing `cols` and deletes the dormant flat copy. The nested config should contain both the newly declared column count and the live track widths.
- evidence: read
- severity: medium
- size: function
- cause: migrated declaration baseline ignores missing live nested options
- confidence: sure

## Keyboard transfers can overwrite a different container's controlled order through a landing hook
- where: src/move.ts:277 (applyMove)
- scenario: Register an order control for an overview container. A custom destination strategy's `land` hook updates that overview with `store.setChildOrder` when a pane arrives. Move the pane with Shift+Arrow between two uncontrolled containers. Keyboard commit supplies only a per-ID control lookup to `applyDrop`, so the hook's rewrite of the overview commits without its owner's callback. Pointer commit supplies the registered controls, detects the changed overview order, and rolls the drop back.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/apply.ts, src/react/focus/FocusProvider.tsx
- size: design
- cause: keyboard commit omits the controlled-order registry
- confidence: sure

## Files read

src/move.ts
src/node.ts
src/paint-rank.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/preview-outcome.ts
src/reconcile.ts
src/run-strategy.ts

<!-- done: 3 findings, files read: 9 -->
