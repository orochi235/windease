## A nested rehome drops a surviving declarative pane dragged into the group
- where: src/react/useNodeBinding.ts:371 (useNodeBinding)
- scenario: Keep a keyed Panel declared in a stable sibling branch, drag it into an inner Zone with `rehome`, then remove the outer Zone that renders the inner one → the nested cleanup excludes the Panel from the move solely because it has a mounted JSX owner. The cascade deletes it, and its continuing binding neither remounts nor qualifies for declaration-based recovery. It should move to the inner Zone's rehome destination like the surviving imperative children there.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: nested rehome classifies ownership without checking JSX ancestry
- confidence: sure

## An outer unmount discards an inner rehome whose destination survives the unmount
- where: src/react/useNodeBinding.ts:369 (useNodeBinding)
- scenario: An outer Zone has a rehome destination outside itself. Inside it are a declarative inner Zone and an imperative container that is the inner Zone's rehome target. Both containers hold imperative panes. Remove the outer Zone → the imperative target moves to the outer destination, but the inner Zone's panes are destroyed because the inner rehome is validated against the outer Zone and rejected before any moves. The inner Zone's panes should follow their surviving destination.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: design
- cause: nested destination validation ignores the outer rehome plan
- confidence: sure

## A zoomed-out scroll frame can shrink and clip content in a flex scroller
- where: src/react/useContainerLayout.ts:687 (zoomedScrollFrame)
- scenario: Put a Container with an 800px designed viewport at scale 0.5 in a 300px-wide flex row with `overflow: auto` and pass that row as `scrollRef` → the 400px frame is a default shrinkable flex item, and its absolutely positioned content contributes nothing to its automatic minimum size. The frame shrinks to 300px and clips the last 100px, which the scroller cannot reach. The frame should reserve the full rendered scroll extent.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: clipping frame inherits default flex shrink
- confidence: sure

## Percentage box sizes resolve against the zoomed footprint instead of the original layout
- where: src/react/useContainerLayout.ts:681 (zoomedScrollFrame)
- scenario: Give a Container an 800px designed viewport, `style={{ width: '100%', background: 'white' }}`, and a scroll wrapper. At scale 1 its box is 800px wide in an 800px wrapper. Change the view to scale 0.5 → the new frame is 400px wide and becomes the containing block for the inner box's authored 100% width. The background now draws 200px wide while the strategy's 800px layout draws 400px wide. The box and the placements should scale together.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx
- size: design
- cause: clipping frame also becomes the percentage sizing reference
- confidence: sure

## A refusal callback that unmounts its component can start an orphan gesture
- where: src/react/useGesture.ts:30 (useGesture)
- scenario: A host's `refuse` callback synchronously closes its component with React's `flushSync` and returns null → cleanup finds an idle gesture and has nothing to cancel. The wrapper then returns null to `begin`, which starts the gesture after unmount. A caller holding the gesture can still offer a target and release it, invoking the removed component's commit callback. Starting should be refused when the callback unmounts the component.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mount status is checked only before the consumer callback
- confidence: sure

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/strategies.tsx
src/react/styles.css
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts

<!-- done: 5 findings, files read: 8 -->
