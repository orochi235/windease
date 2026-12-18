## Strict split checks an emptied stack with its departing tab still selected
- where: src/collapse.ts:200 (projectCollapseNodes)
- scenario: Split a visible active tab beside its own stack with splitInto, leaving the stack empty. The stack has fallback: 'first' and no auto-prune. A collapse policy reads the stack through getNode(id) and returns a narrow extent only when there is no explicit activeId. Strict admission removes the tab from the projected childOrder but keeps activeId, so it measures the expanded stack and can reject a split that would fit. The move clears activeId via stack fallback, so the committed stack is narrow.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: departure projection skips stack fallback
- confidence: sure

## Collapse policies see stale pin indices after projected removals
- where: src/collapse.ts:193 (projectCollapseNodes)
- scenario: In the source strip, put an auto-pruning group at index 0 and pin a sibling at the final index. Move the group's only child to a different root. A collapse policy for an empty tray at the destination reads the source strip and its pinned child through getNode, as in the source-strip projection test. The projected childOrder shrinks but the surviving child still reports its old pin. After the move, clampPins writes the new index, so the policy can give the tray a different extent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pin clamping updates projected order only
- confidence: sure

## Departure projection omits floating size inherited by an auto-unsplit survivor
- where: src/drop-departure.ts:56 (projectPromotion)
- scenario: Take one child out of a two-child auto-unsplit strip that was floated from a stack into a desktop, leaving an empty container as the survivor. With the desktop strategy attached and the group's float size record intact, unsplit gives the survivor the group's floating extent through hints.preferredSize and rewrites the float size record for that survivor. A collapse policy reading the projected survivor sees its old preferredSize and a record belonging to the group, so a policy that sizes the collapsed container from that preferred size yields a different extent before and after departure.
- evidence: read
- severity: medium
- fix: src/split.ts, src/tear.ts
- size: function
- cause: projection copies only the group's placement
- confidence: sure

## DropConfig permits strict cell fitting with cell selection disabled
- where: src/container-config.ts:43 (DropConfig)
- scenario: Set drop: { cell: false, fit: 'refuse' } or supply fit on its own on a grid. Both satisfy DropConfig, but Container and PresetShell only wire the cell finder and requireCell when cell is true or 'displace'. An ordinary insert can proceed where a valid cell and fitting span were requested. The type should require enabled cell selection with strict fitting.
- evidence: read
- severity: low
- fix:
- size: design
- cause: strict fit and cell selection are independently optional
- confidence: sure

## Strict split can project away the container it is about to wrap
- where: src/drop-departure.ts:45 (projectDeparture)
- scenario: Under a root, make an autoUnsplit container T whose only child is an autoPrune group G containing pane P. Call strict splitInto(P, T, ...) to put P beside T, using collapse({ to: 0 }). The projection treats T as the destination of P, predicts that G prunes and T unsplits into P, then hides T from the collapse policy. The actual split moves P into the new wrapper, keeps T while G prunes, and then moves the still-visible empty T into the wrapper. Admission can therefore reject a split that fits once T collapses.
- evidence: read
- severity: medium
- fix: src/split.ts, src/store/wrap.ts
- size: function
- cause: wrapper target and direct arrival destination share one projection argument
- confidence: sure

## A collapse policy cannot read the prospective parent during a strict wrapping split
- where: src/collapse.ts:238 (resolveCollapseFor)
- scenario: Split an empty visible tray in a grid using store.split and strict sizing, so split wraps the tray in a new strip. A policy uses the documented getNode(parentId) to see whether the parent is a strip and collapses the tray only in strips. The strict check passes the new strip's id and summary but getNode(newParentId) returns undefined because the wrapper has not been created. After the split the same read returns the strip, so strict admission can reject a layout whose collapsed tray would fit.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: prospective membership is projected without a parent record
- confidence: sure

## Reusing a constructor input can change a registered pane without a store write
- where: src/constructors.ts:77 (createNode)
- scenario: An imperative caller reuses a mutable placement object to initialize two panes. It registers the first with placement.size set to 240 pixels, then replaces placement.size with 120 pixels before creating the second. The first pane's stored placement also becomes 120 without a record replacement or placement event. The same alias exists on supplied config, meta, and hints.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: constructor retains caller-owned mutable input
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts

<!-- done: 7 findings, files read: 6 -->
