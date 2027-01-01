## Canceling an affordance leaves its own `__proto__` placement key in the store
- where: src/drag-log.ts:556 (restorePane)
- scenario: A custom affordance writes an own placement field named `__proto__`, the same metadata key exercised by the placement-control test. Escape builds the undo patch with an assignment into `{}`. That assignment invokes the inherited prototype setter, so the patch has no own key to restore or delete and the gesture's value stays in the store. The log also reads the inherited value as the prior value when the field was originally absent.
- evidence: read
- severity: low
- fix: src/drag-log.ts
- size: function
- cause: inherited property reads and writes in the placement log
- confidence: sure

## Canceling a drag replaces an opaque config instance with a plain object
- where: src/drag-log.ts:625 (restoreDrag)
- scenario: A custom strategy starts with a class instance as its config and adjusts a numeric field by passing a new instance to `updateContainerConfig` during a drag. The store accepts config as `unknown` and replaces opaque configs whole. Escape finds the original instance but diffs its enumerable fields into a plain patch. The store replaces the current instance with that plain patch, dropping its prototype and any unchanged fields.
- evidence: read
- severity: medium
- fix: src/drag-log.ts
- size: line
- cause: undo checks for records instead of plain mergeable records
- confidence: sure

## Auto-unsplit preview gives the survivor a fixed size that commit clears
- where: src/drop-departure.ts:148 (projectPromotion)
- scenario: Wrap a turned pane whose preferred size controls its extent in a non-filling strip. The split records a temporary fixed extent on the wrapper to hold the slot. Drag the original pane away so the wrapper auto-unsplits and a sibling with a different preferred size survives. The departure projection copies the fixed extent onto the survivor, while the committed `captureSlot` clears the recorded extent if it still matches. The survivor and its neighbors can land at different positions from the preview.
- evidence: read
- severity: medium
- fix: src/store/replace-slot.ts, src/drop-departure.ts
- size: function
- cause: projected promotion skips temporary split size cleanup
- confidence: sure

## Canceling a grid resize can overflow the stack after cyclic options are redeclared
- where: src/drag-log.ts:219 (rebase)
- scenario: A grid seam writes track sizes, then the host redeclares a cyclic option graph with a changed value during the drag. The cyclic inner options accepted by the reconcile tests can reproduce this with the self-link enumerated before the changed value. On Escape, comparing the current nested option with the one the gesture last saw repeatedly visits the same pair until it throws. The resize remains instead of being undone while preserving the host's newer config.
- evidence: read
- severity: low
- fix: src/drag-log.ts, src/same-config.ts
- size: function
- cause: config cancel uses a tree comparison and merge on option graphs
- confidence: sure

## A controlled resize can lose its completion event when metadata is stored first
- where: src/drag-log.ts:122 (watchAnswers)
- scenario: A custom resize affordance proposes a size and a custom placement field for a controlled pane. The owner stores the custom field first after release and the size on a later update. The metadata write clears the pending watch and the resize reporter sees no size change. The later size write goes unreported, even though the documented event covers controlled sizes that reach the store after completion.
- evidence: read
- severity: medium
- fix: src/drag-log.ts, src/react/AffordanceHandle.tsx
- size: function
- cause: any proposed key can settle the size watch
- confidence: sure

## A zero-width scrollport falls back to a positive layout viewport
- where: src/element-frame.ts:67 (scrollClip)
- scenario: A host observes a scroll frame with a fixed positive layout viewport. Collapse the CSS frame's inline size to zero while it retains height and laid-out overflowing contents. The DOM still reports a scrollport, but the helper returns null, causing `visibleRect` to substitute the positive layout viewport. Layout visibility and pane geometry still report visible width when the scrollport exposes none.
- evidence: read
- severity: low
- fix: src/element-frame.ts
- size: function
- cause: zero extent is treated as missing measurement
- confidence: sure

## Files read

src/drag-log.ts
src/drop-departure.ts
src/element-frame.ts
src/errors.ts
src/events.ts
<!-- done: 6 findings, files read: 5 -->
