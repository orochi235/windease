## Switching to nested grid options can leave track resizing enabled after the declaration clears it
- where: src/reconcile.ts:391 (scopedConfigPatch)
- scenario: A desktop wrapping a grid starts with flat configuration `{ resizable: true, cols: 2 }`. A render switches to `{ resizable: undefined, inner: { cols: 2 } }` to clear resizing while moving the column count into the grid's bag. The outer value is deleted, but the grid keeps `inner.resizable: true` and its track handles. Omitting the outer key clears resizing in both scopes. The carry rule treats the presence of the deletion marker as an instruction to retain the old inner value.
- evidence: read
- severity: medium
- fix: src/reconcile.test.ts
- size: line
- cause: ownership test counts an undefined deletion as a retained declaration
- confidence: sure

## Updating an unrelated desktop option can restore a pager setting the host cleared
- where: src/reconcile.ts:385 (scopedConfigPatch)
- scenario: Use desktop(page(grid)) and start with `{ inner: { pages: 2, inner: { resizable: true } } }`. Resize a grid track, then declare flat `{ pages: 2 }`. As in the pager reconciliation test, the stored bag stays nested to preserve the resized tracks, and the pager has received `pages: 2`. Have the host clear that page limit by updating the nested pager bag to contain only its grid options. On the next render, declare `{ pages: 2, iconFrom: 'top-right' }`. The reconcile restores the two-page limit even though only the desktop icon origin changed. It treats the missing live key as proof the previous declaration never reached the pager.
- evidence: read
- severity: medium
- fix: src/reconcile.test.ts
- size: design
- cause: reconstructing declaration ownership from current live keys
- confidence: sure

## The placement API omits desktop window stacking from the documented meaning of rank
- where: src/node.ts:189 (MembershipCap)
- scenario: A host reads the placement contract to choose a desktop window's stacking order. It lists rank for flow parents and says unlisted free-form keys are ignored by core, but desktop also reads rank and its raise operation writes rank while preserving child order. A host that tries to bring a desktop window to the front by moving it last can leave it below a sibling with a higher rank.
- evidence: read
- severity: low
- fix:
- size: line
- cause: placement documentation covers the flow layer only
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

<!-- done: 3 findings, files read: 8 -->
