## Withdrawing a shared placement can erase a surviving renderer’s geometry
- where: src/react/focus/usePublishGeometry.ts:261 (usePublishGeometry)
- scenario: Start with the duplicate nested renderers in Container.root-origin.test.tsx, where the first publishes a 100px leaf and the second overwrites it with a 40px leaf. Keep the second renderer mounted and change only its placement to undefined. It deletes the leaf without scheduling the refresh used on unmount. The first renderer subscribes to its own origin, which did not change, so the geometry source remains empty for the leaf until a later refresh or render.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: placement withdrawal skips shared-entry restoration
- confidence: sure

## A one-axis scroll extent can have zero area
- where: src/react/measure.tsx:55 (ScrollExtent)
- scenario: Put a fixed-height, self-measured Zone inside an overflow:auto wrapper, with a vertical strip using overflowMode: 'scroll' and padding. The strategy reports only height overflow and includes the trailing padding. ScrollExtent renders an empty absolutely positioned box with a height and no width, so its shrink-to-fit width is zero. A zero-area border box does not contribute to scrollable overflow, leaving the wrapper to scroll only to the last pane’s edge and losing the trailing padding the strategy reserved. Horizontal overflow has the same problem with an auto height of zero.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: unset cross-axis extent on an empty absolute box
- confidence: likely

## A static scroller can shift the reported position of panes it does not scroll
- where: src/react/focus/usePublishGeometry.ts:211 (usePublishGeometry)
- scenario: In a placed Zone, wrap a nested Panel with its own layout in a normal-flow div with overflow:auto and static positioning. Give that div enough in-flow content to scroll. The Panel’s absolute placement box still uses the positioned Zone as its containing block, so the intermediate div scrolls its in-flow content without moving the Panel. After a 40px scroll the slot and Panel measurements stay put, but the ancestor walk subtracts 40px from the Panel’s children in the geometry registry. Directional navigation should compare the unchanged positions.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: DOM ancestry mistaken for scroll containment
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx

<!-- done: 3 findings, files read: 4 -->
