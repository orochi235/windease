## Removing the last tab on an assigned page can skip stack fallback
- where: src/store/move/settle.ts:220 (departureSelection)
- scenario: Use pageStrategy(stackStrategy) with child order B, A, C, B and C on page 0, A alone on page 1, page 1 selected, and inner fallback 'next' with no activeId. Move A away. Before the move A is the active tab. The calculation clamps the survivor list to page 0 and mixes B and C into the pre-move membership test. It treats B as the former active tab and skips fallback, so the layout shows B instead of selecting C, A's next surviving sibling.
- evidence: read
- severity: medium
- fix: src/focus/arrangement.ts, src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: function
- cause: post-departure page membership used to identify the pre-departure active tab
- confidence: sure

## Moving a child out of a CSS flow container still runs the old strategy
- where: src/store/participants.ts:104 (departFrom)
- scenario: Mount a ContainerHost for a custom strategy whose depart hook returns new state, set its container state, then switch the container to hints.render 'flow' and move a child out. The registered participant still answers depart and the hook replaces the stored state. A flow container is documented to run no strategy, and an arrival in that same mode already skips the strategy hook.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts, src/container-host/strategy-calls.ts
- size: line
- cause: departure dispatch omits the render-mode gate
- confidence: sure

## An auto-prune cascade can strand a container emptied after a departure hook reparents its child
- where: src/store/move/settle.ts:35 (settle)
- scenario: Put empty autoPrune group Q and autoPrune group G under a root. G contains only autoPrune group P, which contains one pane. Give G stored strategy state and an attached depart hook that moves G into Q when P leaves. Moving the pane away prunes P, the hook moves G into Q, and the outer settle then prunes empty G. That leaves Q empty, but settle only visits the ancestry captured before the hook, so Q survives.
- evidence: read
- severity: medium
- size: function
- cause: fixed pre-coalescence traversal omits a new ancestor
- confidence: sure

## Replacement trials can reuse a floating slot captured at an old pointer position
- where: src/store/replace-slot.ts:210 (captureRow)
- scenario: Attach a ContainerHost to a strategy that draws an implicit floating pane at a position derived from layout's pointer and writes coordinates when its slot is transferred. Preview a structural drop onto that pane, then update the host pointer while keeping the same drop plan, viewport, state and measurements. The captured row forwards the pointer to layout but records no dependency on it. The trial cache can reuse the former replacement position while the committed operation captures the new one.
- evidence: read
- severity: low
- size: function
- cause: untracked pointer input in captured layout context
- confidence: likely

## A slot replacement omits the hidden outgoing child from renameChild
- where: src/store/replace-slot.ts:277 (captureRow)
- scenario: Hide a pane and split it in place under a custom strategy. The strategy's renameChild hook looks up the outgoing pane in items to transfer state keyed by that pane's placement. The hook contract says items contains the outgoing child in its slot, but captureRow forwards only the visible layout items. The lookup succeeds for the visible version of the same split and fails for the hidden version, leaving the wrapper without the transferred state.
- evidence: read
- severity: low
- size: function
- cause: visible layout row reused as replacement hook input
- confidence: sure

## Files read

src/store/move/settle.ts
src/store/move/transit.ts
src/store/options.ts
src/store/participants.ts
src/store/patches.ts
src/store/pins.ts
src/store/reads.ts
src/store/replace-slot.ts

<!-- done: 5 findings, files read: 8 -->
