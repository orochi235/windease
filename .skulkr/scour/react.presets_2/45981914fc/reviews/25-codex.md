## A lock applied by a pinning listener makes the same Zone update throw
- where: src/react/presets/zone/Zone.tsx:149 (Zone)
- scenario: A mounted Zone changes allowsPinning from true to false and autoPrune from false to true in one render. A container.allowsPinningChanged listener responds by setting the Zone's arrange lock. setAllowsPinning commits and delivers the event before returning, so the next setter throws LockedError even though the Zone's reconcile path is meant to defer arrange-locked prop changes until unlock.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: one lock check spans several independently committing setters
- confidence: sure

## Flow Zones leave a full-size scroll footprint when zoomed out
- where: src/react/presets/zone/ZoneShell.tsx:91 (ZoneShell)
- scenario: Put a flow Zone with viewport 800 × 400, view scale 0.5, and a scrollRef inside a 500 × 300 block scroller. The Zone draws at 400 × 200, but its unscaled 800 × 400 box still contributes to the scroll range. The documented scrollRef behavior pulls in the margins to fit the drawn box. The Zone takes the flow view for its transform but only enables the footprint adjustment for a placed layout.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: scroll footprint adjustment excludes flow mode
- confidence: sure

## A fitted Zone keeps taking up space when its inline style hides it
- where: src/react/presets/zone/ZoneShell.tsx:219 (ZoneShell)
- scenario: In a flex row, toggle a fitted Zone's style.display between flex and none to conditionally show a pane while keeping it mounted. The display declaration hides the inner Zone, while the fitted frame stays in the row and reserves its width. The corresponding unfitted Zone releases its slot when hidden with the same style.
- evidence: read
- severity: low
- fix: src/react/presets/shell/PresetShell.tsx
- size: line
- cause: CSS visibility is applied only to the box inside the fitted frame
- confidence: sure

## A custom sibling sort misses changes to the store-order input it receives
- where: src/react/presets/sibling-order.ts:85 (useSiblingOrder)
- scenario: A Zone uses a stable custom sort that receives currentChildIds and places a toolbox after whichever pane is currently first in store order. Initially the order is A, toolbox, B. An external order update moves B to the front, producing B, A, toolbox. The next render leaves that order in place even though rerunning the callback on its documented currentChildIds input would produce B, toolbox, A. The observation keys and pin map are identical before and after the store reorder.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sort cache ignores the order of current child IDs
- confidence: sure

## Zone accepts a fit mode with no viewport and silently ignores it
- where: src/react/presets/zone/Zone.tsx:40 (ZoneProps)
- scenario: A caller adds fit="contain" to a Zone with strategyId="grid" whose viewport comes from measuring its own element. The props type accepts this, but Zone strips the fit prop before rendering the shell, so no fitting occurs and any existing view still applies. Fit needs a designed viewport, so this prop combination should fail at the type boundary.
- evidence: read
- severity: low
- fix:
- size: design
- cause: fit and its required viewport are independent optional props
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/sibling-order.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 5 findings, files read: 7 -->
