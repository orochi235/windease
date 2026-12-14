## Placed grandchildren retain a stale origin when only their parent’s position changes
- where: src/react/focus/usePublishGeometry.ts:54 (usePublishGeometry)
- scenario: Scroll an ancestor of a root horizontally while a nested placed zone retains the same viewport and child placements. The root’s scroll listener measures the new root position and schedules a render. The nested zone reads its previous origin during that render, before the root’s effect republishes it. The nested zone has no registry subscription, so its descendants keep their old coordinates until another render.
- evidence: read
- severity: medium
- size: function
- cause: non-reactive registry lookup
- confidence: sure

## The node, selector, focus and activity hooks throw during server rendering
- where: src/react/hooks.ts:47 (useNode, useNodeSelector, useFocusedNode, useActivity)
- scenario: Server-render a read-only component under a Provider with a prepopulated store and call useNode(id). React throws for the missing getServerSnapshot argument. The same applies to the selector, focused-node and activity hooks, whereas useChildren and useRootNodes can render from the same store.
- evidence: read
- severity: medium
- size: function
- cause: missing server snapshots
- confidence: sure

## Preset panes reserve the rotated footprint but draw unrotated
- where: src/react/presets.tsx:1116 (AbsoluteWrapper)
- scenario: Give a Panel in a strip Zone preferred dimensions of 120 by 60 and hints.turn of 90 degrees. The strategy reserves a 60 by 120 box and returns the original dimensions and angle in rect.turn. The preset draws its content in an unrotated 60 by 120 box. The same node rendered by Container is drawn at 120 by 60, centered and rotated.
- evidence: read
- severity: medium
- size: function
- cause: ignored rect.turn
- confidence: sure

## A flow root publishes its children as though the root started at document zero
- where: src/react/presets.tsx:906 (PresetShell)
- scenario: Put a plain flow Zone below a 300px header and a placed Zone beside it inside one GeometryProvider. The plain Zone only calls useFlowGeometry, which subtracts the root’s DOM position when its own registry entry is absent. Its first pane is reported near y=0 while the placed Zone reports document coordinates near y=300. Cross-root arrow navigation compares incompatible coordinates.
- evidence: read
- severity: medium
- size: function
- cause: plain roots never publish their own origin
- confidence: sure

## A withheld nested zone can still publish focusable children
- where: src/react/focus/usePublishGeometry.ts:146 (usePublishGeometry)
- scenario: Put two fixed-viewport Zones with focusable Panels inside a stack and switch away from one. The stack removes the off-tab zone’s rect and PresetShell conceals its whole DOM subtree. The nested zone still runs its strategy at the fixed viewport and publishes positive-sized child rects, defaulting to origin zero when its own rect is absent. navigableLeaves walks that visible-in-store subtree and offers panels in the concealed tab as navigation destinations.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts, src/react/presets.tsx
- size: function
- cause: publication ignores inherited withholding
- confidence: sure

## Nested zones can miss a deferred pin when their parent unlocks
- where: src/react/presets.tsx:589 (Zone)
- scenario: Change a nested Zone’s pinned prop while its plain flow parent has lock.arrange, then unlock that parent with store.setLock. reconcilePinned intentionally skips the locked write, but Zone subscribes only to its own lock changes. The parent shell re-renders with the same layout context and child elements, so the nested Zone does not reconcile the pin. Panel explicitly listens to both its parent and itself for this sequence.
- evidence: read
- severity: medium
- size: line
- cause: subscribed to the wrong lock for pin reconciliation
- confidence: sure

## Changing a preset’s strategy prop leaves the store running the old strategy
- where: src/react/presets.tsx:561 (Zone)
- scenario: Render a Zone with strategyId="strip", then switch it to "grid" with both strategies registered. The render branch checks the new prop, and reconciliation writes the new config, but the store still holds the initial strategy id, which ContainerHost uses. The same mismatch occurs when changing Panel.container.strategyId.
- evidence: read
- severity: medium
- size: function
- cause: strategy id only written by the initial factory
- confidence: sure

## Promoting a mounted Panel with its container prop throws
- where: src/react/presets.tsx:338 (Panel)
- scenario: Toggle an existing leaf Panel to container={{ strategyId: 'strip', config: { axis: 'x' } }}. Its factory never runs again and reconciliation tries to update config on a node without the container capability, so updateContainerConfig throws. If the promotion adds nested Panels in the same render, their registration can fail before reconciliation.
- evidence: read
- severity: medium
- size: design
- cause: optional promotion prop only creates a capability on initial registration
- confidence: sure

## The measurement box breaks child harvesting in a content-sized flow container
- where: src/react/presets.tsx:1011 (PresetShell)
- scenario: Give a nested flow Zone content sizing inside a placed parent. Its flow Panels are rendered directly under MeasuredContent’s div. childRectsForContainer only recognizes a pane whose immediate parent carries the owning data-node-container value. The measurement div has no such attribute, so focus geometry and drop insertion both see an empty row.
- evidence: read
- severity: medium
- fix: src/react/presets.tsx, src/react/measure.tsx
- size: function
- cause: measurement wrapper loses container ownership marker
- confidence: sure

## Toggling content sizing remounts pane content
- where: src/react/presets.tsx:1011 (PresetShell)
- scenario: Start with a fixed-size Panel containing an uncontrolled input, type in it, then set hints.sizing to { h: 'content' }. The shell replaces its content with a MeasuredContent component at the same position, so React unmounts the input and mounts a new one with its initial value. Embedded iframes and other stateful children likewise reload.
- evidence: read
- severity: medium
- fix: src/react/presets.tsx, src/react/measure.tsx
- size: function
- cause: conditional insertion of the measurement ancestor
- confidence: sure

## A fitted nested Zone disappears from its parent’s drop hit-test
- where: src/react/presets.tsx:1027 (PresetShell)
- scenario: Give a nested Zone a designed viewport and fit. The Zone stamps data-node on its inner shell, but the shell’s immediate parent is the fit frame, which lacks the parent Zone’s data-node-container value. The parent’s DOM harvest omits the fitted child, so a drop next to it or a split onto it is resolved without that pane.
- evidence: read
- severity: medium
- size: function
- cause: fit frame breaks the ownership marker chain
- confidence: sure

## A draggable promoted Panel loses its children from flow hit-testing
- where: src/react/presets.tsx:456 (PanelWithLayout)
- scenario: Use a promoted Panel with hints.render set to 'flow', draggable and acceptsDrops. The Panel wraps its in-flow children in a DragHandle div that lacks the owning data-node-container value. Its own flow geometry and drop hit-test both harvest zero child rects even though the children are visible.
- evidence: read
- severity: medium
- fix: src/react/presets.tsx, src/react/dnd/DragHandle.tsx
- size: function
- cause: drag wrapper loses container ownership marker
- confidence: sure

## A promoted flow Panel still hit-tests as a strategy-laid-out container
- where: src/react/presets.tsx:450 (PanelWithLayout)
- scenario: Use a promoted Panel with hints.render set to 'flow', a registered strip strategy configured with axis 'y', and a CSS row of children. The host skips strategy layout, but dropBag still reports hostsLayout and PresetShell supplies the strip axis. Drops between the horizontal children use vertical midpoints instead of the actual flow axis. A plain flow Zone with the same config also supplies the stale strategy axis because PresetShell forwards it even when isFlow is true.
- evidence: read
- severity: medium
- size: function
- cause: drop mode inferred from presence of a layout hook
- confidence: sure

## Layout previews leave an imperative drag source visible
- where: src/react/presets.tsx:696 (ZoneWithLayout)
- scenario: Render store-only children with renderImperative in a reorderable Zone and drag one within the same zone with the default drag overlay. Its preview rect is fed to AbsoluteWrapper, but the imperative render path never passes previewSource, so the real pane remains opaque in the destination slot alongside the overlay. JSX-owned panes are made transparent during the same preview.
- evidence: read
- severity: medium
- size: line
- cause: preview-source flag omitted from imperative wrapper
- confidence: sure

## Scroll offsets are subtracted twice from a root inside its scrollRef
- where: src/react/focus/usePublishGeometry.ts:157 (usePublishGeometry)
- scenario: Put a root Zone inside an overflow wrapper and pass that wrapper as scrollRef, as in the preset scroll example. After scrolling down 80px, the root’s measured bounding rect already moves up 80px. The child publisher subtracts the observed scrollTop again, putting every child another 80px above its actual position when compared with panes in other roots. Sticky panes also inherit that extra offset.
- evidence: read
- severity: medium
- size: function
- cause: combining an already scrolled DOM origin with the same scroll offset
- confidence: sure

## Switching a Zone between flow and placed rendering can throw a duplicate owner error
- where: src/react/presets.tsx:593 (Zone)
- scenario: Toggle hints.render from 'placed' to 'flow' on a mounted Zone with a registered strategy and a child Panel with a stable explicit id. React renders the new PresetShell subtree before the deleted ZoneWithLayout subtree’s passive cleanup. The newly mounted child tries to register the same id while the old child still owns it, so useNodeBinding throws. Children without explicit ids still lose their subtree state.
- evidence: read
- severity: medium
- size: design
- cause: layout mode switches the descendant component tree
- confidence: sure

## Imperative panes can become the keyboard entry without having a tab stop
- where: src/react/presets.tsx:1127 (AbsoluteWrapper)
- scenario: Register a visible, focus-capable child imperatively and render plain content for it through Zone.renderImperative. FocusProvider sees the published rect and can select it as the entry pane, which leaves declarative siblings at tabIndex -1. The imperative wrapper carries data-node but no tabIndex, so tabbing cannot enter the layout through that pane and the adapter cannot focus its wrapper.
- evidence: read
- severity: medium
- size: function
- cause: imperative chrome omits roving focus attributes
- confidence: sure

## Removing the Zone config prop also clears gesture-owned keys
- where: src/react/presets.tsx:563 (Zone)
- scenario: A stack Zone initially declares only config={{ headerSize: 24 }}. A tab click writes activeId to the store. The caller then drops the config prop to restore the default header size. Passing undefined through reconcileContainerConfig replaces the whole config, erasing activeId and selecting the fallback tab. Panel normalizes omitted config to an empty declaration, which lets the diff delete only the previously declared keys.
- evidence: read
- severity: medium
- size: line
- cause: omitted Zone config is passed as a replacement value
- confidence: sure

## A focusable store-only child can consume the keyboard entry with no rendered element
- where: src/react/presets.tsx:642 (ZoneWithLayout)
- scenario: Register a focusable child imperatively before a JSX Panel and leave renderImperative unset, a documented option that keeps the store-only child’s layout slot. Zone publishes both placements. FocusProvider may select the unrendered first child as the entry, giving the actual Panel tabIndex -1 and leaving no way to Tab into the zone.
- evidence: read
- severity: medium
- size: function
- cause: publishes placement geometry for children without chrome
- confidence: sure

## A root Zone accepts a placement prop that throws even for an empty bag
- where: src/react/presets.tsx:770 (makeReconciler)
- scenario: A shared Zone wrapper forwards placement={{}} when no placement overrides are configured and renders the Zone at the root. This typechecks; the preset registers the root and then calls patchPlacement, which throws CapabilityMissingError because a root has no membership. The prop shape admits a bag in a position where no placement can be applied.
- evidence: read
- severity: low
- size: design
- cause: placement prop does not express the membership requirement
- confidence: sure

## A Zone silently drops its title prop unless its kind changes
- where: src/react/presets.tsx:962 (PresetShell)
- scenario: Give a default Zone a title such as “Projects”. ZoneProps accepts the title and both Zone render paths forward it, but PresetShell only creates a header for kind="group" or kind="panel". The same title becomes visible if the caller changes the kind to group.
- evidence: read
- severity: low
- size: design
- cause: title prop shared with a shell variant that drops it
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/presets.tsx

<!-- done: 21 findings, files read: 5 -->
