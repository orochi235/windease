## An unsized re-float can leave strategy-owned dimensions on the docked tab
- where: src/tear/float.ts:215 (evaluateFloatPlacement)
- scenario: Float a tab with an explicit input size using the custom size-key hook exercised in src/tear.test.ts, then reposition it in the same parent with floatNode and only an at point. The second call writes the hook's placement.size beside the old float record. Docking now treats that size as a later consumer edit and keeps it, so the tab retains the hook's float dimensions instead of getting its pre-float placement size back.
- evidence: read
- severity: medium
- fix: src/tear/metadata.ts
- size: function
- cause: unsized re-float leaves a hook-owned size beside a record that marks sizes as consumer-owned
- confidence: sure

## A measured non-floating host can be ignored when wrapping a pane
- where: src/tear/hosts.ts:158 (floatContext)
- scenario: Attach a measured ContainerHost whose registry resolves a strategy ID to desktop, then attach a second measured host for the same parent whose registry resolves that ID to a non-floating layout. Wrap a child from the second host with stackNodes or splitNode. floatContext skips the second host and uses desktop, so wrapper preparation can clear the child's x and y even though the current layout never owned them.
- evidence: read
- severity: low
- fix: src/tear/hosts.ts
- size: function
- cause: host selection filters for float capability before choosing the active host
- confidence: sure

## A tear can take its dimensions from a different view of the stack
- where: src/tear/hosts.ts:62 (drawnPlacements)
- scenario: Render the same stack in two views with 280px and 640px viewports, each with its own DragProvider, and mount the 640px view last. Tear a tab in the 280px view without tearSize. The global host lookup supplies the 640px body's dimensions before tearSizeReader checks the dragging view's registered frame, so the floating tab jumps to the other view's size.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/tear.ts, src/dnd/DragEngine/types.ts
- size: design
- cause: drawn placements are selected by store and parent ID without the drag source's host identity
- confidence: sure

## Attaching an unmeasured host hides a usable headless float viewport
- where: src/tear/hosts.ts:140 (floatViewport)
- scenario: Render a custom floating container with runStrategyForContainer, then attach a ContainerHost with the same registry before it receives its first measurement. Float a tab without an explicit container extent. The host's viewport is null and focusLayoutInputs suppresses the existing headless inputs while a host is attached. On the first float there is no lastFloat fallback, so a hook that needs the viewport falls back despite the known extent.
- evidence: read
- severity: low
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: the headless fallback is read through an accessor that suppresses it whenever a host exists
- confidence: sure

## A sized re-float saves the previous hook's temporary size as the tab's own
- where: src/tear/float.ts:214 (evaluateFloatPlacement)
- scenario: Use the custom hook that writes placement.size from src/tear.test.ts. First float a tab without input.size, then call floatNode again for the same parent with input.size, then dock it. The second float saves the first hook's temporary placement.size as priorPlacementSize because same-parent floats exclude all old float keys. Docking restores the temporary dimensions into the stack even when the tab originally had no fixed placement size.
- evidence: read
- severity: low
- fix: src/tear/metadata.ts
- size: function
- cause: same-parent re-floats do not distinguish the incumbent hook's keys when recording the original size
- confidence: sure

## Files read

src/tear/departure.ts
src/tear/dock.ts
src/tear/float.ts
src/tear/hosts.ts
src/tear/metadata.ts
src/tear/types.ts
src/tear/wrap.ts

<!-- done: 5 findings, files read: 7 -->
