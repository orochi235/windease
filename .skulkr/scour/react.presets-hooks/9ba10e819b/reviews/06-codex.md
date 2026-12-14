## Unclipped fitted zones still clip at the inner shell
- where: src/react/presets.tsx:657 (ZoneShell)
- scenario: Render a fitted Zone with unclipped and a pane that extends beyond the designed viewport. The frame switches to overflow: visible, but the inner .windease-zone still has overflow: hidden from the shipped stylesheet and clips the pane at the designed viewport.
- evidence: read
- severity: medium
- size: line
- cause: unclipped is applied only to the outer frame
- confidence: sure

## Promoted flow panels still install content measurement boxes
- where: src/react/presets.tsx:416 (PanelShell)
- scenario: Give a promoted Panel a registered strategy and hints.render of 'flow', and give one of its children hints.sizing.w of 'content'. The browser arranges the children, but the child still gets an active max-content wrapper and ResizeObserver. This changes its CSS sizing and measures for a strategy that never runs. A Zone with the same flow declaration does not install the measurement binding.
- evidence: read
- severity: medium
- size: line
- cause: measurement binding ignores layout mode
- confidence: sure

## Removing the container prop leaves a Panel registered as a container
- where: src/react/presets.tsx:363 (Panel)
- scenario: Promote a Panel with container={{ strategyId: 'grid' }}, then remove the prop and its nested children. The preset stops hosting layout, but the store still accepts new children under the Panel, and an acceptsDrops shell can still receive a drop there. A Panel mounted as a leaf with the same current props has no container capability.
- evidence: read
- severity: medium
- fix: src/store.ts
- size: design
- cause: one-way container capability reconciliation
- confidence: sure

## A nested overflow origin is subtracted from geometry without adding its margin
- where: src/react/focus/usePublishGeometry.ts:175 (usePublishGeometry)
- scenario: In a placed child container with an external scrollRef, move a desktop window 40px left of its viewport. The adapter adds a 40px left margin to the container and scrolls the wrapper 40px, keeping the container origin still. The geometry publisher starts from the parent's assigned slot and subtracts the 40px scroll without counting the margin, so keyboard navigation sees every child 40px left of its displayed position.
- evidence: read
- severity: medium
- size: function
- cause: composed origin omits the overflow margin
- confidence: likely

## Mounted presets miss imperative strategy changes across the registry boundary
- where: src/react/presets.tsx:585 (Zone), src/react/presets.tsx:378 (Panel)
- scenario: Mount a Zone with a strategy absent from the enclosing registry, then call store.setStrategy with a registered strategy. The owning Zone reads the strategy directly and does not subscribe to it. Its descendants can re-render while the Zone keeps passing placesChildren=false, so the new strategy never runs until an unrelated render reaches the Zone. A Panel with a declared container has the same problem.
- evidence: read
- severity: medium
- size: function
- cause: layout eligibility uses an unsubscribed store read
- confidence: sure

## A promoted panel remounts its nested presets when layout changes to flow
- where: src/react/presets.tsx:410 (PanelShell), src/react/presets.tsx:1075 (PresetShell)
- scenario: Keep a promoted Panel and its explicitly identified child Panel mounted, and switch the parent Panel's hints.render to 'flow'. Its scope drops the placement box because it lacks preserveChildBoxes. React then mounts the child under a different wrapper while the old instance still owns the id, triggering the duplicate JSX owner error. Stateful children also lose their state if they have no preset id to collide on.
- evidence: read
- severity: high
- size: line
- cause: promoted panels omit the wrapper preservation used by zones
- confidence: sure

## Imperative panes omit the pending-bury warning
- where: src/react/presets.tsx:699 (ZoneShell)
- scenario: Render an imperative pane with renderImperative in a strip using resizeMode 'neighbor' and overshoot 'destroy'. Drag a seam far enough to arm the pane for destruction. The seam arms, but the pane's wrapper has no data-bury-armed attribute, so it misses the pane warning shown for JSX panes and for the same store-owned pane in Container.
- evidence: read
- severity: low
- size: line
- cause: imperative wrapper omits the armed pane marker
- confidence: sure

## A width-measurement box can shrink to the currently assigned width
- where: src/react/measure.tsx:39 (MeasuredContent)
- scenario: Use a Panel with hints.sizing.w of 'content', horizontal flex chrome via style={{ flexDirection: 'row' }}, and a label containing several words. If the fallback pane width is between the label's longest word and its full line width, the max-content measurement box is a shrinkable flex item. The observer reports the constrained, wrapping width, so the layout can settle at its fallback instead of growing to the label's natural width.
- evidence: read
- severity: medium
- fix: src/react/styles.css
- size: line
- cause: max-content measurement box retains flex shrink
- confidence: likely

## Descendant navigation ignores a container's rotation
- where: src/react/focus/usePublishGeometry.ts:166 (usePublishGeometry)
- scenario: Put a nested strip container with two side-by-side focusable children in a strip that honors the nested container's hints.turn of 90 degrees. The preset rotates the whole child box, so its children appear one above the other. The geometry publisher applies only independent x and y scales to their local positions, leaving them side by side for directional navigation.
- evidence: read
- severity: medium
- fix: src/view-dom.ts
- size: design
- cause: scale-only projection of transformed descendants
- confidence: sure

## Changing a zone's viewport from implicit to explicit remounts its panes
- where: src/react/presets.tsx:747 (ZoneShell)
- scenario: Mount a registered Zone that measures its size from CSS, with a child Panel using an explicit id. Set an explicit viewport on that same Zone. Even without fit, a display: contents frame is inserted above the shell. React mounts a fresh descendant while the old JSX owner still holds the id, so the update can throw a duplicate-owner error. Ordinary stateful child content also remounts.
- evidence: read
- severity: high
- size: function
- cause: frame presence depends on the viewport prop
- confidence: sure

## Imperative pane DOM order changes when focus raises a pane
- where: src/react/presets.tsx:689 (ZoneShell)
- scenario: Render overlapping imperative desktop panes with config.raise set to 'focus'. Press a focusable control in a pane below another one. Focus raises it before pointer release, and rendering from the new childOrder moves a keyed pane DOM node during the press. The equivalent Container path keeps DOM slots stable under raise because such a move can cancel a click or drop pointer capture.
- evidence: read
- severity: medium
- size: function
- cause: render order follows stacking order during pointer interaction
- confidence: likely

## A nested Zone registers before its declared placement exists
- where: src/react/presets.tsx:556 (Zone)
- scenario: Mount a nested Zone with placement={{ size: { w: 240 } }} under a strip. A node.registered listener that snapshots the newly registered node sees an empty placement because the Zone factory leaves the prop out and the preset writes it in a later reconcile. The same listener sees the initial size at registration for a Panel with the same placement prop.
- evidence: read
- severity: low
- size: line
- cause: factory omits the initial placement
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/presets.tsx
<!-- done: 12 findings, files read: 5 -->
