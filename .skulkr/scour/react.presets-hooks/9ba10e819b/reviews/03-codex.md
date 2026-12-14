## Node subscription hooks throw during server rendering
- where: src/react/hooks.ts:47 (useNode), src/react/hooks.ts:62 (useNodeSelector), src/react/hooks.ts:89 (useFocusedNode), src/react/hooks.ts:112 (useActivity)
- scenario: Server-render a Provider and a child that reads a pre-registered node with useNode. React's useSyncExternalStore requires getServerSnapshot during server rendering and throws when it is omitted. The same applies to the other three hooks and therefore to presets that call them. useChildren and useRootNodes already supply a server snapshot.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: missing server snapshot callbacks
- confidence: sure

## An ancestor's geometry update does not propagate through an unchanged nested layout
- where: src/react/focus/usePublishGeometry.ts:57 (usePublishGeometry)
- scenario: Put a laid-out group with focusable panes in a root with an external scroller, then scroll it. The root republishes the group's new origin in the registry. The nested publisher only samples its origin on render and never subscribes to registry changes. When its layout and React inputs remain unchanged, its panes retain the old coordinates, so arrow navigation compares their old positions against siblings' current positions. The initial child-first effect order can likewise publish descendants relative to zero until another render happens.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: nonreactive parent geometry lookup
- confidence: sure

## Geometry cleanup can erase a moved child's new rectangle
- where: src/react/focus/usePublishGeometry.ts:173 (usePublishGeometry)
- scenario: Move a child between two mounted publishers whose layout changes commit separately. If the destination publishes the child before the source cleans up its previous placements, the source blindly deletes the destination's rectangle. The live destination can then lack a navigation rectangle until its next geometry update. Cleanup should remove only rectangles still owned by that effect.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: unconditional deletion of shared registry entries
- confidence: likely

## Presets reserve room for a turned pane but draw it unrotated
- where: src/react/presets.tsx:1116 (AbsoluteWrapper)
- scenario: Give a Panel in a strip Zone hints={{ turn: 30, preferredSize: { w: 120, h: 60 } }}. The strip returns a bounding rect and a turn descriptor. The preset applies the full bounding width and height and never uses rect.turn, so the pane fills the reserved box unrotated. Container draws the same layout result at the original size, centered and rotated.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: turn descriptor ignored
- confidence: sure

## Dropping the Zone config prop clears settings written by gestures
- where: src/react/presets.tsx:563 (Zone)
- scenario: Mount a stack Zone with config={{ headerSize: 32 }}, select a different tab so the store writes activeId, and render the same Zone with config omitted to use its default header size. Zone passes undefined as the next declaration. reconcileContainerConfig uses it as a replacement patch, clearing activeId alongside headerSize. Removing the declared header should preserve the tab selection, as passing config={{}} already does.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: omitted config passed as a replacement value
- confidence: sure

## Mounted presets can select a layout branch for a strategy the store never adopts
- where: src/react/presets.tsx:338 (Panel), src/react/presets.tsx:559 (Zone)
- scenario: Re-render a mounted Zone from strategyId="strip" to strategyId="grid" with both strategies registered and grid config supplied. The preset checks the new prop to decide whether to run a layout, while the container host reads the old strip id from the store. The new grid config is then applied to the strip. Changing a mounted container Panel's strategy has the same split between prop and store.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: strategy id only written by the registration factory
- confidence: sure

## Promoting an already mounted Panel leaves it without a container
- where: src/react/presets.tsx:338 (Panel)
- scenario: Mount a leaf Panel, then give it container={{ strategyId: 'strip' }} and a nested Panel when the user opens its tray. The mounted parent's factory does not run again and its reconcile only attempts a config diff. With unchanged default config the nested Panel reaches registration against a parent without a container and throws. Supplying a changed config can also make the config write throw for the same missing capability.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: container capability only created on initial registration
- confidence: sure

## Nested Zones do not retry a skipped pin when their parent unlocks
- where: src/react/presets.tsx:589 (Zone)
- scenario: Mount a plain arrange-locked Zone containing a nested Zone with pinned={0}. The pin correctly skips. Imperatively unlock the parent while the JSX stays unchanged. The nested Zone subscribes to its own lock, and its other subscriptions do not observe the parent's bare unlock, so the pin stays unapplied until an unrelated render. Panel explicitly subscribes to its parent's lock and retries in this sequence.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: missing parent lock subscription
- confidence: sure

## Enabling content measurement remounts the pane's content
- where: src/react/presets.tsx:1012 (PresetShell)
- scenario: Toggle a mounted pane from a fixed width to hints.sizing.w="content" while its child holds a draft in React state. Inserting MeasuredContent changes the child subtree's ancestry and React mounts it again, losing the draft. Nested presets with explicit IDs can also try to register while the old subtree still owns their IDs.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: conditional measurement wrapper changes reconciliation ancestry
- confidence: sure

## Changing a pane's store title leaves its accessible name stale
- where: src/react/presets.tsx:1010 (PresetShell)
- scenario: In a plain Zone, change the title of an unfocused Panel through store.setMeta after the Panel has mounted. The shell reads accessibleName during render, but subscribes to its own lifecycle state and children, neither of which changed. The DOM keeps the previous aria-label until a separate render, even though meta.title is the documented accessible name.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: accessible name read without a matching subscription
- confidence: sure

## A plain root Zone publishes navigation positions relative to its own origin
- where: src/react/presets.tsx:906 (PresetShell)
- scenario: Put two CSS-flow root Zones side by side under one GeometryProvider, with one pane at the same local offset in each. The plain Zone path calls only useFlowGeometry, which subtracts the root's DOM origin when the registry has no root rectangle. Both pane positions then coincide in the registry even though the second pane is visibly to the right, so directional navigation cannot see that separation.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: plain root never publishes its own document origin
- confidence: sure

## Imperative children rendered by a Zone do not report their natural size
- where: src/react/presets.tsx:704 (ZoneWithLayout)
- scenario: Register a child with hints.sizing.w="content" in a Zone running a strip and render it through renderImperative. The resulting AbsoluteWrapper contains the renderer output directly, with no MeasuredContent or observeNatural registration. The strategy keeps using its fallback width even after the content is displayed, unlike a declarative Panel or a store child rendered by Container.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: imperative rendering bypasses the measurement wrapper
- confidence: sure

## Clicking a preset window without moving focus does not raise it
- where: src/react/presets.tsx:996 (PresetShell)
- scenario: Use a desktop Zone with config={{ raise: 'click' }}, without a FocusProvider, and click an exposed part of a Panel behind a sibling. The preset installs reorder-source handlers but no click-to-raise handler. The pane stays behind its sibling, although the documented click mode raises even without a focus change and Container handles that case.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: preset shell omits the click raise path
- confidence: sure

## Lock prop documentation promises that true locks hiding
- where: src/react/presets.tsx:140 (CommonBindingProps)
- scenario: Set lock={true} on a preset expecting its documented promise to lock every axis the node supports. The store deliberately leaves hide unlocked unless it is named explicitly, so a user can still hide the node with an eligible seam gesture. The prop documentation should state the existing hide exception.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: prop documentation omits the hide exception
- confidence: sure

## Toggling fit remounts a Zone's descendants
- where: src/react/presets.tsx:1027 (PresetShell)
- scenario: Switch a mounted Zone with a fixed viewport and stateful child panes from fit omitted to fit="contain". The rendered subtree gets a new ancestor div and React remounts its contents, discarding pane state. An explicit-ID child preset can throw on the render because the old child still owns its ID until cleanup.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: conditional fit frame changes reconciliation ancestry
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/presets.tsx

<!-- done: 15 findings, files read: 5 -->
