## A lock applied during release cannot stop the move
- where: src/store/move/transit.ts:23 (releaseForMove)
- scenario: An application listens for a pane entering releasing and calls setLock on the destination with { accept: true }, for example when an exclusive editing mode begins. The store still commits the release and claim into that locked destination. The post-release check only verifies the destination's capability and lifecycle in both move paths. It should recheck admission before changing either parent link and settle the released machines on refusal.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: function
- cause: post-release check omits lock guards
- confidence: sure

## A pin listener can silently cancel a reorder's arrival patch
- where: src/store/move/reorder.ts:97 (applyReorder)
- scenario: A grid pane is pinned at index 0. Call reorderInParent with index 1 and arrivalPlacement { cell: { col: 2, row: 0 } }. A node.pinnedChanged listener updates the parent's order with setChildOrder to synchronize another sibling while leaving the pane at index 1. The replacement order array fails sameOrder, so the requested arrival cell is never written even though the pane reached its requested index. The explicit patch should survive a sibling reorder.
- evidence: read
- severity: low
- fix:
- size: function
- cause: arrival patch tied to order-array identity
- confidence: sure

## Container and pin selectors can disagree with the tree a subscriber sees
- where: src/store/reads.ts:44 (getContainerView, getPinnedIndex)
- scenario: Use the staggered registration in src/store.throttle.test.ts's "projects pinned slots against the children published in each wave" case. During the first wave, getChildren(root) and getNode(root) expose only the pinned child, and its published pin is 0. getContainerView(root) already exposes both children and getPinnedIndex reports 1. A subscriber assembling its display from these selectors can render a slot for an unpublished node or index past the end of the published children. The selector API needs an explicit way to read these values from the same published snapshot, while mutation and projection callers still need truth.
- evidence: read
- severity: medium
- fix: src/store/store.ts, docs/concepts.md
- size: design
- cause: selectors unconditionally read truth
- confidence: sure

## The arrival placement type admits a reserved pin that every move rejects
- where: src/store/options.ts:24 (MoveOptions.arrivalPlacement)
- scenario: A host builds a grid-drop patch with { cell: { col: 1, row: 0 }, pinned: 0 } to place and pin a pane on arrival. The patch type accepts both keys, but moveNode, moveNodes and reorderInParent all reject it as pinned-reserved. The option should reject a known pinned key at compile time and direct hosts to setPinned, like the constructor's placement option.
- evidence: read
- severity: low
- fix:
- size: design
- cause: arrival patch type omits the reserved-key restriction
- confidence: sure

## A failed release can leave the pane claiming in its original parent
- where: src/store/move/transit.ts:26 (releaseForMove)
- scenario: A host bridges the public transit machine to its own handoff. On releasing it synchronously sends beginClaim through the live machine. A release observer also destroys the destination through its lifecycle machine, so the existing post-release target check throws. The pane keeps its original parent, but abort cleanup only settles machines still in releasing and leaves this pane stuck in claiming until another explicit transition. Both public machine sends are available during observer callbacks.
- evidence: read
- severity: low
- fix:
- size: line
- cause: abort cleanup only settles releasing transits
- confidence: sure

## Files read

src/store/move/reorder.ts
src/store/move/settle.ts
src/store/move/transit.ts
src/store/options.ts
src/store/patches.ts
src/store/pins.ts
src/store/reads.ts

<!-- done: 5 findings, files read: 7 -->
