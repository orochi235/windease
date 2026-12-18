## A projected unsplit loses the replacement stack's implicit active tab
- where: src/collapse.ts:206 (projectCollapseNodes)
- scenario: A stack with no explicit activeId shows its first visible tab G, an autoUnsplit group. Move one of G's two children out. Before the move, a collapse policy that reads the stack's projected config sees no activeId. Once G dissolves, transferReplacementSelection writes the survivor's ID as activeId because G was implicitly active. An extent policy keyed to the selected tab therefore answers differently for the projection and the committed tree.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: projection handles only explicit selection
- confidence: sure

## Projected removal leaves a surviving child's pin at its old index
- where: src/collapse.ts:192 (projectCollapseNodes)
- scenario: A pin-enabled strip holds a departing pane followed by an empty container pinned at index 1. After projecting the departure, the collapse policy sees that empty container at index 0 in the parent's childOrder but still reads pinned: 1 from getNode(id). The committed move clamps the pin to 0, so a policy using the held slot can produce a different extent.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: order projected without pin writes
- confidence: sure

## Projected promotion omits the preferred size inherited from a floated group
- where: src/drop-departure.ts:74 (projectPromotion)
- scenario: Tear a tab into a floating ancestor with a size, wrap that floating pane in an autoUnsplit group, then move one of the group's two panes out. When the group carries the float size record, unsplit rewrites the survivor's preferredSize to its prepared floating size and rewrites the inherited record's wrote and prior values. The projection keeps the survivor's original hints and copies the group's old record, so a policy inspecting the projected survivor sees different sizes and restoration data.
- evidence: read
- severity: medium
- fix: src/split.ts, src/tear.ts
- size: function
- cause: promotion projects placement only
- confidence: sure

## Strict split projects a target promotion that the wrap prevents
- where: src/drop-departure.ts:45 (projectDeparture)
- scenario: T is a parented autoUnsplit container with just one child W, an autoPrune wrapper holding the dragged pane. A strict split of that pane onto T passes T as destination to projectDeparture. The projection assumes the pane will land inside T and replace it as the sole child, so the collapse projection drops T's record. The actual wrap moves the pane into a new strip and keeps T through source settlement, then moves T into the strip empty. A collapse policy giving empty T zero extent is skipped by strict preflight, which can refuse a split whose two panes would fit.
- evidence: read
- severity: medium
- fix: src/split.ts, src/store/wrap.ts
- size: function
- cause: reparent projection reused for a wrap
- confidence: sure

## Collapse policies see rolled-back lifecycle state in trial records
- where: src/collapse.ts:240 (resolveCollapseFor)
- scenario: A drag preview trials a split that creates and shows a strip wrapper around an empty tray. The outcome tree can tell that the new strip is visible through stateOf, but a collapse policy that follows the tray to the strip using getNode(parentId) sees the wrapper's live machine after rollback. A policy that collapses the tray only under a visible parent therefore differs between the preview and the committed split.
- evidence: read
- severity: medium
- fix: src/layout-tree.ts, src/store/trial.ts
- size: design
- cause: policy record reader exposes live machines
- confidence: sure

## Drop configuration accepts strict fit without enabling cell drops
- where: src/container-config.ts:42 (DropConfig)
- scenario: A caller sets drop: { fit: 'refuse' } on a grid to require a valid fitting cell, as the field describes. Both React container paths install the strict check only under cell: true or cell: 'displace'. The type accepts fit by itself and the grid continues accepting index drops. Require an enabled cell mode in the type when fit is supplied.
- evidence: read
- severity: low
- size: design
- cause: fit option lacks its cell-mode prerequisite
- confidence: sure

## Projected departure leaves the source stack's configured active tab stale
- where: src/collapse.ts:200 (projectCollapseNodes)
- scenario: A stack has visible tabs A, B and C, with B active and fallback: 'next'. B moves out. The projected child order removes B but the projected config still names B, so a collapse policy reading whether empty C is the active tray sees a different answer. The actual move updates activeId to C.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts, src/store/fallback.ts
- size: function
- cause: projected removal omits stack fallback
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts

<!-- done: 7 findings, files read: 6 -->
