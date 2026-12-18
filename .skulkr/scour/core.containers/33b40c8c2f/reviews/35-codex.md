## A retained constructor input can change registered placement without a store write
- where: src/constructors.ts:77 (createNode)
- scenario: Create and register a pane with a caller-owned `const placement = { x: 20, y: 30 }`, then reuse that bag to create another pane at `x = 80`. The first pane's stored placement also changes to 80 without a new node record or a store event. If the assignment happens inside a transaction that throws, the changed placement survives rollback. Config, meta and hints are likewise retained by reference.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts if ownership is established at registration
- size: function
- cause: caller-owned bags shared with registered records
- confidence: sure

## A grid drop rule can require a cell while leaving normal insert drops enabled
- where: src/container-config.ts:43 (DropConfig)
- scenario: Configure a grid with `drop: { fit: 'refuse' }` to require a valid cell and enough room for the incoming span, as the field's contract states. Both React drop registrations only read `fit` inside the branch enabled by `cell: true` or `cell: 'displace'`. The configuration type accepts a rule whose sole setting is ignored, so the grid still takes index drops.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/shell/PresetShell.tsx if the option is meant to imply cell mode
- size: design
- cause: fit is independently configurable but conditionally read
- confidence: sure

## Collapse projection leaves the promoted implicit active tab out of the stack config
- where: src/collapse.ts:206 (projectCollapseNodes)
- scenario: In a stack with no `activeId`, its first visible tab is an auto-unsplit group containing a dragged pane and an empty tray. A collapse policy gives the tray 24px when its parent's config names it as active. After the pane leaves, unsplit transfers the implicitly active group's slot and writes `activeId: tray`. The departure projection replaces the group in the order but leaves `activeId` absent, so the same policy returns a different extent before the move.
- evidence: read
- severity: medium
- fix: src/split.ts, src/focus/strategy-visibility.ts
- size: function
- cause: projection checks explicit selection only
- confidence: sure

## Projected child order and projected pin indices disagree after a removal
- where: src/collapse.ts:192 (projectCollapseNodes)
- scenario: A source row contains an ordinary pane followed by a pane pinned at index 1. Move the ordinary pane to another root and evaluate a collapse policy that reads the source row and its remaining pane. Projected `childOrder` puts the pinned pane at index 0, but `getNode(pinned).membership.placement.pinned` still reads 1. The committed order and held index are both 0 after `clampPins`.
- evidence: read
- severity: low
- size: function
- cause: projected pin order without projected pin writes
- confidence: sure

## Strict split policies see old records for the prospective parent
- where: src/collapse.ts:240 (resolveCollapseFor)
- scenario: Strictly split a root grid containing an empty sidebar into a strip. A collapse policy uses the documented `getNode(parentId)` view to collapse the sidebar only under a strip. Strict admission passes prospective strip options as `parent` while `getNode(parentId).container` still describes the old grid. The policy can retain the sidebar's floor and reject a split that fits once the strip is committed. When strictly wrapping a non-root pane, the same lookup can return no parent record at all for the new group.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: prospective parent descriptor and record lookup use different views
- confidence: sure

## Strict split can treat its retained target as a group that disappears
- where: src/drop-departure.ts:45 (projectDeparture)
- scenario: A visible split target B has `autoUnsplit: true`, and its only child is an auto-pruning group containing the source pane. Call `splitInto(source, B, ...)` with an 80px floor, a 200px horizontal slot, and `collapse({ to: 24 })`. The strict check passes B as the departure projection's stopping point. The projection treats B as the arrival destination and predicts that B dissolves and promotes the source. Collapse projection then hides B from the strict check. The actual move puts both panes in a new wrapper and keeps B, now empty, so B collapses to 24px and the admitted split misses its 80px floor.
- evidence: read
- severity: medium
- fix: src/split.ts, src/store/wrap.ts
- size: function
- cause: projection conflates a departure boundary with the arrival destination
- confidence: sure

## Departure projection omits the preferred size transferred to a promoted floating pane
- where: src/drop-departure.ts:73 (projectPromotion)
- scenario: Float a pane at 240×160, split it into a floating wrapper, enable the wrapper's auto-unsplit with `store.setAutoUnsplit`, and drag its sibling away. With the floating strategy hosted, the committed promotion transfers the wrapper's floating size to the survivor's preferred size and rewrites the float size record with that survivor's own prior size. The projected promotion copies the wrapper placement verbatim and keeps the survivor's old hints. A collapse policy reading the returned survivor can therefore choose an extent based on its old expanded size instead of the size it will have after the move.
- evidence: read
- severity: low
- fix: src/split.ts, src/tear.ts
- size: function
- cause: promotion projection omits floating size transfer
- confidence: sure

## Collapse policy sees a departed active tab after the stack order has been projected
- where: src/collapse.ts:200 (projectCollapseNodes)
- scenario: A stack has `activeId: A`, `fallback: 'next'` and children A and an empty tray B. Move A to another root. A collapse policy that holds B at 24px when selected sees A removed from the projected order but still reads `activeId: A`, so it sizes B differently from the committed stack, where the move's fallback writes `activeId: B`.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts, src/store/fallback.ts
- size: function
- cause: projected removal skips stack fallback
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts

<!-- done: 8 findings, files read: 6 -->
