## Focus succession gives collapse policies the departed tab's selection
- where: src/collapse.ts:176 (projectCollapseNodes)
- scenario: A stack has active tab A, `fallback: 'next'`, and empty container tab B. A collapse policy returns null for the selected tab and a zero extent for other empty tabs. When A leaves, the focus projection in `showing.ts` supplies a parent whose order already omits A. The collapse projection detects no removal and passes `activeId: A` to the policy, which returns a zero extent for B. After the move, fallback has selected B and the same policy returns null.
- evidence: read
- severity: medium
- fix: src/showing.ts
- size: function
- cause: fallback inferred from an already filtered child order
- confidence: sure

## Canceling a drag can erase a host size written between drag steps
- where: src/drag-log.ts:42 (note)
- scenario: A strip seam changes an uncontrolled pane's width from 100 to 120. The host then calls `patchPlacement` to set it to 150 while the pointer is down, and another pointer move changes it to 160 without changing the seam participants. Canceling compares the live 160 to the final drag write and restores 100, discarding the host's 150. The log should use 150 as the rollback value when it starts writing over that host change. The same first-value-only tracking applies to root size hints and strategy state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rollback baseline retained across an intervening write
- confidence: sure

## Canceling a controlled drag can overwrite a newer size from its owner
- where: src/drag-log.ts:150 (undoDrag)
- scenario: A controlled panel starts at 100px and receives a resize proposal of 120px through `onPlacementChange`. The owner renders it at 140px instead, for example to apply its own snap rule. On pointer cancellation the unconditional handed-off branch sends the owner a proposal of 100px even though the current value is neither the original 100px nor the drag's proposed 120px. The newer owner value should survive.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: handed-off writes bypass the changed-value check
- confidence: sure

## Canceling an affordance leaves a config installed over an absent config
- where: src/drag-log.ts:82 (logConfig)
- scenario: A headless or React host registers a custom strategy with an undefined initial config and exposes a draggable affordance whose handler sets its first option with `updateContainerConfig`. The dispatch path sees the change from undefined to a record, but the drag log skips it. Pointer cancellation leaves the new option in effect instead of restoring the undefined config.
- evidence: read
- severity: low
- fix:
- size: function
- cause: config changes tracked only between two records
- confidence: sure

## A rotated SVG frame mismeasures a nested SVG viewport under nonuniform viewBox scaling
- where: src/element-frame.ts:196 (elementFrame.rectOf)
- scenario: A frame is an outer SVG with `preserveAspectRatio="none"` stretching its viewBox twice as much horizontally as vertically, and CSS rotates the SVG by 30 degrees. A nested, unrotated 40 by 20 SVG viewport should occupy 40 by 20 units in the outer frame. The frame uses the SVG screen matrix, but the nested viewport takes the CSS box path, which fits the screen bounding box with screen-axis scale corrections. Those corrections cannot recover the ancestor's unequal user-axis scales after rotation. Applying the outer inverse to that fitted matrix reports an inflated or skewed local extent.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: function
- cause: nested SVG viewport measured with a CSS-only transform
- confidence: likely

## Collapse projection reinitializes a strategy whose saved state is null
- where: src/collapse.ts:267 (replacementRename)
- scenario: A custom parent strategy uses `null` as a stored state meaning no selection, while `initialState` selects the first pane. Its `renameChild` updates the selected pane's config only when state names the outgoing child. When an auto-unsplit replaces the first child, the collapse projection initializes a new selection and gives the policy the renamed config. The committed slot transfer passes the saved null state and leaves selection alone.
- evidence: read
- severity: low
- fix:
- size: line
- cause: null treated as an absent strategy state
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drag-log.ts
src/drop-departure.ts
src/element-frame.ts

<!-- done: 6 findings, files read: 8 -->
