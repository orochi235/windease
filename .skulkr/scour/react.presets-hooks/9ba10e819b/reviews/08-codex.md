## A root stops observing size changes after its box is replaced
- where: src/react/focus/usePublishGeometry.ts:126 (usePublishGeometry)
- scenario: A root Zone starts with a CSS-measured viewport, then adds a fixed viewport prop. PresetShell inserts a frame, replacing the element behind the same ref. The commit measures the new element once, but the ResizeObserver still observes the detached element. A later CSS-only resize of the replacement can leave the published origin and scale stale.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: observer lifetime follows the ref object instead of the element
- confidence: sure

## A shared ancestor scroller shifts nested focus geometry twice
- where: src/react/focus/usePublishGeometry.ts:174 (usePublishGeometry)
- scenario: A root Zone and its nested Zone use the same enclosing overflow wrapper as scrollRef, for example so either drop target can edge-scroll that wrapper. Scroll it 80px with identity views. The root measures a box already shifted by 80px and publishes the nested zone's shifted origin, then the nested publisher subtracts the same scroll again from its descendants. Their focus positions should follow the one actual scroll.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the scroll-already-in-origin check only applies at roots
- confidence: sure


## Adding a viewport or fit to a mounted Zone can throw on its existing children
- where: src/react/presets.tsx:1062 (PresetShell)
- scenario: Mount an auto-measured Zone with an explicitly named Panel, then rerender the same Zone with a designed viewport and fit. Inserting the frame remounts its subtree. The new Panel tries to register before the old Panel's passive cleanup and encounters the same committed ID under a different owner token. The existing panel and its React state should survive.
- evidence: read
- severity: high
- fix:
- size: function
- cause: conditional frame changes DOM ancestry across renders
- confidence: sure

## A Panel changing its child arrangement from placed to flow remounts its children
- where: src/react/presets.tsx:420 (PanelShell)
- scenario: Keep a Panel's container strategy and named nested child, then set the parent Panel's hints.render to flow. Its child scope switches mode and lacks the preserveChildBoxes flag used by ZoneShell. PresetShell removes the child's wrapper, remounting the child's content and potentially colliding with any still-registered named descendant. Changing layout mode should preserve mounted chrome.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: PanelShell omits the wrapper preservation flag
- confidence: sure

## A fitted Zone still clips overflowing panes with unclipped enabled
- where: src/react/presets.tsx:752 (ZoneShell)
- scenario: With the shipped stylesheet, render a fitted Zone with unclipped and a strategy that places part of a pane outside its designed box. The frame becomes overflow: visible, but the inner windease-zone still clips the pane with overflow: hidden. The overflow should be visible as it is with the same prop on Container.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the prop relaxes only the outer of two clipping boxes
- confidence: sure

## A declarative content-sized pane cannot get its first size in a packing Zone
- where: src/react/presets.tsx:1152 (AbsoluteWrapper)
- scenario: Put a Panel containing an intrinsically sized card in a shelf Zone and declare content sizing on both axes with no preferredSize. The first shelf pass withholds the item for lack of a size. The measurement box now lives under display: none, which cannot yield the positive intrinsic size required for the next shelf pass. The card should be measured and receive a slot.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: visibility requires placement while placement requires a visible measurement
- confidence: sure

## A numeric pin can fail before its sibling has registered
- where: src/react/presets.tsx:795 (makeReconciler)
- scenario: Mount a Zone containing a Panel declared first with pinned={1}, followed by a second Panel. The first Panel's mounting reconcile calls setPinned while childOrder has one entry and throws PinIndexError. Index 1 exists in the completed two-child declaration and should be available to the pin.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: function
- cause: mounting applies sibling-relative pins before sibling registration completes
- confidence: sure

## A root Zone silently accepts a pinned key in its generic placement prop
- where: src/react/presets.tsx:791 (makeReconciler)
- scenario: Pass placement={{ pinned: 0 }} to a root Zone. The membership guard bypasses reconcilePlacement, including its reserved-key check. The generic placement prop should throw and name the dedicated pinned prop, as documented for both presets.
- evidence: read
- severity: low
- fix:
- size: line
- cause: reserved-key validation sits behind the membership check
- confidence: sure

## Imperative children lack the pane warning for a seam armed to bury them
- where: src/react/presets.tsx:1172 (AbsoluteWrapper)
- scenario: Render a store-created pane with Zone renderImperative in a strip configured to hide or destroy on seam overshoot. Drag the seam past the arming point. The seam can commit the hide or destroy, but the imperative pane's data-node chrome never receives data-bury-armed, so its warning is absent. A JSX-declared pane in the same layout receives the warning.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the imperative wrapper never consumes the arm context
- confidence: sure

## Removing a Panel's flow hint leaves its children in flow
- where: src/react/presets.tsx:339 (Panel)
- scenario: Start a container Panel with hints={{ render: 'flow' }} and then remove hints while keeping the strategy and children. The shared hints reconcile is a merge patch and Panel never clears the former render declaration. ContainerHost continues returning flow instead of resuming the declared strategy. Zone explicitly clears the same removed declaration.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Panel omits removal handling for the layout-mode hint
- confidence: sure

## Hiding a fitted root Zone leaves its frame occupying space
- where: src/react/presets.tsx:1062 (PresetShell)
- scenario: Render a fitted root Zone as the first item of a vertical layout, then set hidden. The inner box is hidden but the surrounding fit frame retains its width and explicit height and still pushes the next item down. The hidden root should no longer occupy its slot, as when it is rendered without fit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: concealment is applied inside the element that participates in flow
- confidence: sure

## Focus geometry drops the border offset of a container's children
- where: src/react/focus/usePublishGeometry.ts:175 (usePublishGeometry)
- scenario: Give a root Zone a 12px left border and a fixed viewport, and place a child at layout x=0. The root rect starts at the border's exterior, but its absolutely positioned child starts inside the border. The registry puts the child 12px left of its actual position, which can change a directional choice across nearby zones.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: border-box origin used for padding-box positioning
- confidence: sure

## A cross-zone preview can erase the source pane's focus rect after cancellation
- where: src/react/focus/usePublishGeometry.ts:180 (usePublishGeometry)
- scenario: Drag an imperative pane from one laid-out Zone onto a second Zone with renderImperative and live insert preview, then cancel without moving it. The target publishes the synthetic incoming placement under the real pane's ID, overwriting the origin published by the source. Removing the target preview deletes that entry. The source layout can still have the same placements throughout, so its effect does not restore the rect and the visible pane is skipped by keyboard navigation until a later layout change.
- evidence: read
- severity: medium
- fix: src/react/presets.tsx, src/react/Container.tsx
- size: function
- cause: synthetic and real placements share a geometry key
- confidence: likely

## Replacing a Zone's frame can strand its drop target on a detached element
- where: src/react/presets.tsx:905 (PresetShell)
- scenario: Mount an empty accepting destination Zone with an auto-measured viewport and a draggable pane in a separate source Zone. Give the destination a fixed viewport without changing its strategy or drop options. The frame replaces the destination's box, but useDropIntentTarget retains the registration for the old element because its ref and other dependencies are unchanged. Dragging over the new box can no longer hit the destination.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: drop registration tracks the ref object instead of the current box
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/presets.tsx

<!-- done: 14 findings, files read: 5 -->
