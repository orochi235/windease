## Strict split checks expose a different parent to collapse policies than the committed layout
- where: src/collapse.ts:212 (resolveCollapseFor)
- scenario: Set a collapse policy that collapses an empty pane to 24 px when its parent record has a sibling with a particular ID, such as the new pane in a split. Call `split` with a new strip wrapper, that sibling ID, and a strict 80 px minimum. The check gives the empty pane membership in the wrapper and passes a strategy/config descriptor, but `getNode(parentId)` still returns undefined because the wrapper has yet to be registered. The policy leaves the pane open, so the split can pass validation and then lay it out at 24 px under the committed wrapper. The policy needs the proposed parent record and child order during validation.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: prospective membership without a prospective parent record
- confidence: sure

## An auto-unsplit preview keeps the survivor's old preferred size when the floating group supplies a new one
- where: src/drop-departure.ts:73 (projectPromotion)
- scenario: Float a wrapper at 240 × 160 using `floatNode` so it carries a float size record, enable auto-unsplit, and give its two children smaller preferred sizes. Drag one child into another container. The departure preview uses the surviving child's original hints while projecting the wrapper's placement onto it. The actual unsplit recognizes the wrapper's float size record and writes the wrapper's preferred size to the survivor, so the floated pane can jump to a different size on drop.
- evidence: read
- severity: medium
- fix: src/split.ts, src/tear.ts
- size: function
- cause: promotion projection omits floating replacement sizing
- confidence: sure

## Collapse policies see a removed tab as active during an auto-unsplit projection
- where: src/collapse.ts:186 (projectCollapseNodes)
- scenario: An active tab in a stack is an auto-unsplit group whose two children are a pane being dragged out and an empty tool tray that will survive. A collapse policy leaves the active tray expanded and collapses inactive trays by comparing its ID with the parent's configured `activeId`. During the prospective drop the projected parent's child order already contains the tray, but its `activeId` still names the group, so the policy reports the tray collapsed. The committed unsplit transfers `activeId` to the tray and the same policy reports it expanded. An admission policy that uses the prospective collapse extent can therefore make the wrong decision.
- evidence: read
- severity: medium
- fix: src/drop-departure.ts, src/split.ts
- size: function
- cause: projected order omits selection transfer
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts

<!-- done: 3 findings, files read: 6 -->
