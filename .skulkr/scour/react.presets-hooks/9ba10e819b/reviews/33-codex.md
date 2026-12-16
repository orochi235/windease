## A measured flow grid puts all its content inside the first grid cell
- where: src/react/measure.tsx:63 (MeasuredContent)
- scenario: Put a content-height Zone inside a placed strip and arrange the Zone's children with `display: grid; grid-template-columns: repeat(2, minmax(0, 1fr))` → the shell makes the measurement div its only grid item and auto-places it in the first column. The measurement div then applies the same two-column template inside that single column, so the visible children use half the intended grid width and wrapped text can report the wrong height.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx
- size: design
- cause: the shell and its measurement child both establish the grid
- confidence: sure

## A flex column can measure the assigned pane height as its natural height
- where: src/react/measure.tsx:21 (MeasuredContent)
- scenario: Give a flow Panel `display: flex; flex-direction: column` and `hints.sizing.h: 'content'` inside a vertical strip. Give the panel 240px through `placement.size.h` while its content only needs 80px, then clear that placement size → the measurement div grows to fill the 240px flex column, so the strip reads 240px as the content height and keeps the pane there after the override is cleared. It should return to its intrinsic height.
- evidence: read
- severity: medium
- fix: src/react/measure.tsx
- size: function
- cause: flex growth feeds the assigned height back into the measurement
- confidence: sure

## An explicit scroller outside a shadow root shifts geometry twice
- where: src/react/focus/usePublishGeometry.ts:271 (usePublishGeometry)
- scenario: Give a fixed-viewport Container a scrollRef for a surrounding overflow element and mount the Container in the shadow root of a host inside that element. Scroll it down 40px at scale 1 → the shell's measured top already moves up 40px, but the scroller's DOM contains check returns false across the shadow boundary. Publication subtracts the reported 40px again, placing children 40px above their visible positions even after the keyboard handler refreshes geometry.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: DOM containment used for composed-tree ancestry
- confidence: sure

## Placement slots in descendant shadow roots miss native scroll offsets
- where: src/react/focus/usePublishGeometry.ts:53 (scrolledSlots)
- scenario: In a declarative placed Zone, portal a child Panel into an open shadow root inside the Zone and put the Panel's placement box in a positioned overflow element in that shadow root. Scroll that element down 40px without making it the Zone's scrollRef → the child moves on screen, but the slot walk never crosses the shadow host to read the scroll offset. The root also only listens at shadow boundaries on its own ancestor chain, so this scroll cannot trigger its refresh. Even an explicit refresh on the next arrow key still publishes the unscrolled position.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: light-DOM slot traversal and ancestor-only shadow listeners
- confidence: likely

## A CSS-hidden duplicate container can displace the visible view's geometry
- where: src/react/focus/usePublishGeometry.ts:234 (usePublishGeometry)
- scenario: Mount two Container views of one root under the same GeometryProvider and hide the second via a responsive CSS class using `display: none`. The second view still has a DOM ref and a visible store node, so its zero border box can overwrite the visible root's rect. It then owns publication for the children and can report phantom placements or remove the visible view's child geometry. The visible view's next refresh preserves the hidden view's ownership because its own measured rect has not changed.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: root ownership accepts a shell without a rendered box
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/placement-hosts.ts

<!-- done: 5 findings, files read: 5 -->
