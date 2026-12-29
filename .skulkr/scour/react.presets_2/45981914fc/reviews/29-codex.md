## A Zone policy update can throw after applying only its first change
- where: src/react/presets/zone/Zone.tsx:151 (Zone)
- scenario: Update an unlocked Zone from allowsPinning=true and autoPrune=false to allowsPinning=false and autoPrune=true while an app listener locks arrange on container.allowsPinningChanged. The first setter commits and delivers its event synchronously, so the lock is active when setAutoPrune runs and throws from React's commit. The declared policy changes should apply together before their events are delivered, or the now-locked change should defer until unlock.
- evidence: read
- severity: medium
- fix: Zone.tsx only
- size: function
- cause: one lock check guards several independently committed setters
- confidence: sure

## A lower control can paint over the incoming split shade
- where: src/react/presets/shell/SplitPreview.tsx:104 (presetPlacedPaint)
- scenario: In a layered strategy, a cross-Zone split preview puts the incoming pane at depth 2.2 in an overlapping area with a control at 2.1 and a drawn pane at 2.4. All three depths round to 2. The control gets CSS layer 2 and the drawn pane layer 3. Because the incoming pane has no DOM here, paneDepth falls back to first - 1 and gives the shade layer 2. The control is rendered after the shade, so it covers the shade where they overlap even though its strategy depth is lower.
- evidence: read
- severity: low
- fix: SplitPreview.tsx only
- size: function
- cause: shade depth allocation ignores control layers
- confidence: sure

## Throttled Zones render declarative panes a second time through renderImperative
- where: src/react/presets/shell/imperative-children.tsx:35 (useImperativeChildren)
- scenario: Mount a Zone with a JSX Panel and a renderImperative callback in a Store configured with lifecycle dwell. After the visible Panel publishes, the filter calls hasJSXOwner with its published record. The publisher wraps the lifecycle in a frozen view, but the owner predicate compares it by reference with the truth machine. The JSX Panel therefore also goes through renderImperative, producing a second pane with the same data-node. The same mismatch in useSiblingOrder treats a JSX-only Zone as user-reorderable even when its declared order will undo the move.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: line
- cause: JSX ownership compares published and live machine references
- confidence: sure

## A CSS-hidden pane can still receive a split or stack drop in a placed Zone
- where: src/react/presets/zone/ZoneShell.tsx:193 (ZoneShell)
- scenario: In a placed Zone with split or stack drops enabled, keep a declarative Panel in the Zone but set its style to display: none at a responsive breakpoint. Its shell still has data-node and is in the child registry, so readDrawnLayout supplies its full strategy rectangle. The drop hook's visibility filter checks visibility and aria-hidden but misses display: none, then hit-tests the strategy rectangle instead of the empty DOM rectangle. A drop in the blank slot can split or stack the invisible Panel.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: placed hit testing retains CSS-hidden children
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/sibling-order.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 4 findings, files read: 7 -->
